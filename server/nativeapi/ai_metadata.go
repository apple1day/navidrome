package nativeapi

import (
	"encoding/json"
	"net/http"

	"github.com/navidrome/navidrome/core"
	"github.com/navidrome/navidrome/log"
)

// aiSongMetadata handles POST /api/song/ai_metadata.
// Body: {"id": "<songId>", "apply": false}
// When apply is false (default), it only returns the AI suggestion. When true,
// the suggestion is applied to the DB and the updated song is returned.
func (api *Router) aiSongMetadata(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	var body struct {
		ID    string `json:"id"`
		Apply bool   `json:"apply"`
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

	repair := core.NewAIMetadataRepair(api.ds)
	sug, err := repair.Suggest(ctx, mf)
	if err != nil {
		log.Error(ctx, "AI metadata suggestion failed", "id", body.ID, err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	resp := map[string]any{"suggestion": sug, "applied": false}
	if body.Apply {
		updated, err := repair.Apply(ctx, mf, sug)
		if err != nil {
			log.Error(ctx, "AI metadata apply failed", "id", body.ID, err)
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		resp["applied"] = true
		resp["song"] = updated
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(resp)
}
