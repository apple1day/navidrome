package nativeapi

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strings"

	"github.com/navidrome/navidrome/log"
	"github.com/navidrome/navidrome/model"
)

// lrclibTrack is one candidate from the LRCLIB search API. Only the fields we
// consume are declared; unknown JSON fields are ignored.
type lrclibTrack struct {
	ID            int64  `json:"id"`
	TrackName     string `json:"trackName"`
	ArtistName    string `json:"artistName"`
	AlbumName     string `json:"albumName"`
	Duration      int    `json:"duration"`
	Instrumental  bool   `json:"instrumental"`
	PlainLyrics   string `json:"plainLyrics"`
	SyncedLyrics  string `json:"syncedLyrics"`
}

// lrclibSearchURL builds the LRCLIB search endpoint. It is a var so tests can
// point it at a local stub without touching the network.
var lrclibSearchURL = "https://lrclib.net/api/search"

// fetchSongLyrics handles POST /api/song/fetch_lyrics.
//
// Body: {"id": "<songId>"}
//
// It looks up the song's title (+ artist) on LRCLIB, parses the best LRC match
// into a LyricList and writes it to media_file.lyrics so the embedded-lyrics
// path (and the player / info dialogs) can read it locally from then on. The
// scan does not overwrite this column, so the fetched lyrics persist.
func (api *Router) fetchSongLyrics(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	var body struct {
		ID string `json:"id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.ID == "" {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}

	mf, err := api.ds.MediaFile(ctx).GetWithParticipants(body.ID)
	if err != nil {
		http.Error(w, "song not found", http.StatusNotFound)
		return
	}
	if strings.TrimSpace(mf.Title) == "" {
		http.Error(w, "song has no title", http.StatusBadRequest)
		return
	}

	list, err := fetchLyricsFromLRCLIB(ctx, mf.Title, mf.Artist)
	if err != nil {
		log.Error(ctx, "fetch lyrics failed", "id", body.ID, "title", mf.Title, "artist", mf.Artist, err)
		http.Error(w, err.Error(), http.StatusBadGateway)
		return
	}
	if len(list) == 0 {
		http.Error(w, "no lyrics found for this song", http.StatusNotFound)
		return
	}

	// Persist as the media_file.lyrics JSON column so the standard lyrics path
	// (and any later request) reads it back without re-fetching.
	lyricsJSON, err := json.Marshal(list)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	mf.Lyrics = string(lyricsJSON)
	if err := api.ds.MediaFile(ctx).Put(mf); err != nil {
		log.Error(ctx, "saving lyrics failed", "id", body.ID, err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	log.Info(ctx, "Fetched and saved lyrics", "id", body.ID, "title", mf.Title, "artist", mf.Artist)

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"applied": true,
		"song":    mf,
		"lyrics":  list,
	})
}

// fetchLyricsFromLRCLIB searches LRCLIB for the given title/artist and returns
// the first usable lyrics list (prefers synced/LRC, falls back to plain text).
// A nil (empty) result with no error means "no lyrics found".
func fetchLyricsFromLRCLIB(ctx context.Context, title, artist string) (model.LyricList, error) {
	q := url.Values{}
	q.Set("track_name", title)
	if strings.TrimSpace(artist) != "" {
		q.Set("artist_name", artist)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, lrclibSearchURL+"?"+q.Encode(), nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Navidrome/1.0 (AI lyric fetcher)")
	req.Header.Set("Accept", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("calling LRCLIB: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("LRCLIB returned status %d", resp.StatusCode)
	}

	var tracks []lrclibTrack
	if err := json.NewDecoder(resp.Body).Decode(&tracks); err != nil {
		return nil, fmt.Errorf("decoding LRCLIB response: %w", err)
	}

	// Pass 1: a usable synced (LRC) lyric wins.
	for _, t := range tracks {
		if t.Instrumental || strings.TrimSpace(t.SyncedLyrics) == "" {
			continue
		}
		list, err := model.ParseLyrics(ctx, ".lrc", "", []byte(t.SyncedLyrics))
		if err != nil || len(list) == 0 {
			continue
		}
		return list, nil
	}

	// Pass 2: fall back to plain text lyrics if nothing synced is available.
	for _, t := range tracks {
		if t.Instrumental || strings.TrimSpace(t.PlainLyrics) == "" {
			continue
		}
		list, err := model.ParseLyrics(ctx, "txt", "", []byte(t.PlainLyrics))
		if err != nil || len(list) == 0 {
			continue
		}
		return list, nil
	}

	return nil, nil
}
