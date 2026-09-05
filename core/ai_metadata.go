package core

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"path"
	"regexp"
	"strings"
	"time"

	. "github.com/Masterminds/squirrel"
	"github.com/navidrome/navidrome/conf"
	"github.com/navidrome/navidrome/log"
	"github.com/navidrome/navidrome/model"
	"github.com/navidrome/navidrome/utils/str"
)

// AIMetaSuggestion is the AI-repaired metadata for a song. Empty fields mean
// "no change suggested". It mirrors the approach used in the myMp3 project:
// the local Ollama model infers title/artist/album from the file name plus
// whatever tags survived the download.
type AIMetaSuggestion struct {
	Title       string  `json:"title"`
	Artist      string  `json:"artist"`
	Album       string  `json:"album"`
	AlbumArtist string  `json:"albumArtist"`
	Genre       string  `json:"genre"`
	Confidence  float64 `json:"confidence"`
}

// AIMetadataRepair suggests and applies AI-repaired song metadata using the
// local Ollama endpoint configured under [MetadataRepair].
type AIMetadataRepair struct {
	ds model.DataStore
}

func NewAIMetadataRepair(ds model.DataStore) *AIMetadataRepair {
	return &AIMetadataRepair{ds: ds}
}

// Available reports whether the local Ollama repair endpoint is configured.
func (s *AIMetadataRepair) Available() bool {
	cfg := conf.Server.MetadataRepair
	return cfg.OllamaURL != "" && cfg.OllamaModel != ""
}

var jsonBlockRegex = regexp.MustCompile(`(?s)\{.*\}`)

// Suggest calls the local Ollama model to repair the song's metadata. It never
// modifies the DB; callers review the suggestion and apply it via Apply.
func (s *AIMetadataRepair) Suggest(ctx context.Context, mf *model.MediaFile) (*AIMetaSuggestion, error) {
	cfg := conf.Server.MetadataRepair
	if !s.Available() {
		return nil, fmt.Errorf("AI metadata repair is not configured (MetadataRepair.OllamaURL/OllamaModel)")
	}

	prompt := buildRepairPrompt(mf)
	// keep_alive keeps the (large) model resident between repairs; a cold load of a
	// 14B model can take longer than the inference itself.
	body, _ := json.Marshal(map[string]any{
		"model":      cfg.OllamaModel,
		"prompt":     prompt,
		"stream":     false,
		"format":     "json",
		"keep_alive": "30m",
		"options":    map[string]any{"temperature": 0.1},
	})
	timeout := cfg.RequestTimeout
	if timeout <= 0 {
		// Guard against an unset config: local LLM inference routinely takes 10s+.
		timeout = 5 * time.Minute
	}
	reqCtx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(reqCtx, http.MethodPost,
		strings.TrimRight(cfg.OllamaURL, "/")+"/api/generate", bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("calling Ollama: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("Ollama returned status %d", resp.StatusCode)
	}
	var result struct {
		Response string `json:"response"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("decoding Ollama response: %w", err)
	}
	sug, err := parseSuggestion(result.Response)
	if err != nil {
		return nil, err
	}
	log.Debug(ctx, "AI metadata suggestion", "id", mf.ID, "suggestion", sug)
	return sug, nil
}

// Apply applies the suggestion to the DB. Track-level fields (title, artist)
// only change the given track. Album-level fields (album, albumArtist, genre)
// are applied to every track of the same album, and the album row is rebuilt,
// so album grouping, sorting and search stay consistent.
func (s *AIMetadataRepair) Apply(ctx context.Context, mf *model.MediaFile, sug *AIMetaSuggestion) (*model.MediaFile, error) {
	cfg := conf.Server.MetadataRepair
	if sug.Confidence < cfg.MinConfidence {
		return nil, fmt.Errorf("AI confidence %.2f is below the configured minimum %.2f", sug.Confidence, cfg.MinConfidence)
	}

	mfRepo := s.ds.MediaFile(ctx)
	target := *mf

	// Track-level fields
	if sug.Title != "" && sug.Title != mf.Title {
		target.Title = sug.Title
		target.OrderTitle = str.SanitizeFieldForSorting(sug.Title)
		target.Tags[model.TagTitle] = []string{sug.Title}
	}
	if sug.Artist != "" && sug.Artist != mf.Artist {
		target.Artist = sug.Artist
		target.OrderArtistName = str.SanitizeFieldForSortingNoArticle(sug.Artist)
		target.Tags[model.TagTrackArtist] = []string{sug.Artist}
	}

	// Album-level fields: apply to all tracks of the album and rebuild the album row
	albumChanged := sug.Album != "" && sug.Album != mf.Album
	albumArtistChanged := sug.AlbumArtist != "" && sug.AlbumArtist != mf.AlbumArtist
	genreChanged := sug.Genre != "" && sug.Genre != mf.Genre
	if albumChanged || albumArtistChanged || genreChanged {
		siblings, err := mfRepo.GetAll(model.QueryOptions{Filters: Eq{"album_id": mf.AlbumID}})
		if err != nil {
			return nil, err
		}
		for i := range siblings {
			tr := siblings[i]
			if albumChanged {
				tr.Album = sug.Album
				tr.OrderAlbumName = str.SanitizeFieldForSortingNoArticle(sug.Album)
				tr.Tags[model.TagAlbum] = []string{sug.Album}
			}
			if albumArtistChanged {
				tr.AlbumArtist = sug.AlbumArtist
				tr.OrderAlbumArtistName = str.SanitizeFieldForSortingNoArticle(sug.AlbumArtist)
				tr.Tags[model.TagAlbumArtist] = []string{sug.AlbumArtist}
			}
			if genreChanged {
				tr.Genre = sug.Genre
				tr.Tags[model.TagGenre] = []string{sug.Genre}
			}
			if err := mfRepo.Put(&tr); err != nil {
				return nil, fmt.Errorf("updating track %s: %w", tr.ID, err)
			}
		}
		al := model.MediaFiles(siblings).ToAlbum()
		if err := s.ds.Album(ctx).Put(&al); err != nil {
			return nil, fmt.Errorf("refreshing album %s: %w", al.ID, err)
		}
	}

	if err := mfRepo.Put(&target); err != nil {
		return nil, fmt.Errorf("updating track %s: %w", target.ID, err)
	}
	return mfRepo.GetWithParticipants(mf.ID)
}

func buildRepairPrompt(mf *model.MediaFile) string {
	var sb strings.Builder
	sb.WriteString("你是音乐元数据修复助手。下面这首歌的标签可能损坏（乱码、无意义占位符如 kuwo、下载器残留信息）。")
	sb.WriteString("请根据文件名和已知信息，推断正确的标题、艺人、专辑、专辑艺人和流派。\n\n")
	sb.WriteString("文件名: " + path.Base(mf.Path) + "\n")
	sb.WriteString("当前标题: " + mf.Title + "\n")
	sb.WriteString("当前艺人: " + mf.Artist + "\n")
	sb.WriteString("当前专辑: " + mf.Album + "\n")
	sb.WriteString("当前专辑艺人: " + mf.AlbumArtist + "\n")
	sb.WriteString("当前流派: " + mf.Genre + "\n")
	if mf.Duration > 0 {
		sb.WriteString(fmt.Sprintf("时长: %.0f 秒\n", mf.Duration))
	}
	sb.WriteString(`
规则:
1. 只修复明显错误的值（乱码、占位符、无意义词）；看起来正常的值必须原样保留。
2. 可以从文件名推断，常见模式如 "歌名-歌手"、"歌手 - 歌名"、"(HQ)" 之类的后缀应去掉。
3. 无法确定的字段保留当前值，绝对不要编造。
4. 流派使用常见中文流派（如 流行、摇滚、民谣、电子、古典、爵士）；如果当前流派是无意义占位符（如 kuwo、utf8、mp3 等下载器残留），必须替换为最可能的中文流派，确实无法判断才保留。
5. confidence 是 0 到 1 之间的小数，表示本次修复的整体可信度。

只输出 JSON，格式:
{"title":"歌曲名","artist":"艺人名","album":"专辑名","albumArtist":"专辑艺人","genre":"流派","confidence":0.0}
`)
	return sb.String()
}

func parseSuggestion(response string) (*AIMetaSuggestion, error) {
	m := jsonBlockRegex.FindString(response)
	if m == "" {
		return nil, fmt.Errorf("no JSON found in AI response")
	}
	var sug AIMetaSuggestion
	if err := json.Unmarshal([]byte(m), &sug); err != nil {
		return nil, fmt.Errorf("parsing AI response: %w", err)
	}
	if sug.Confidence == 0 {
		sug.Confidence = defaultSuggestionConfidence
	}
	return &sug, nil
}

const defaultSuggestionConfidence = 0.5
