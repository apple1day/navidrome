package nativeapi

import (
	"encoding/json"
	"io/fs"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"runtime"
	"sort"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/navidrome/navidrome/core/storage"
	"github.com/navidrome/navidrome/log"
	"github.com/navidrome/navidrome/utils/req"
)

// dirEntry describes a sub-directory offered by the folder picker.
type dirEntry struct {
	Name string `json:"name"`
	Path string `json:"path"`
}

// browseResponse is the payload returned by GET /api/browse
type browseResponse struct {
	Path    string     `json:"path"`
	Parent  string     `json:"parent"`
	Entries []dirEntry `json:"entries"`
}

// addBrowseRoute exposes GET /api/browse, used by the UI folder picker when adding
// or editing a library, so admins don't have to copy/paste absolute paths by hand.
func (api *Router) addBrowseRoute(r chi.Router) {
	r.Get("/browse", api.browseDirectories)
}

func (api *Router) browseDirectories(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	dir := req.Params(r).StringOr("path", "")

	// No path given: Windows has no single root, so return the available drives there.
	if dir == "" {
		if runtime.GOOS == "windows" {
			writeBrowseJSON(w, browseResponse{Entries: windowsDrives()})
			return
		}
		dir = string(os.PathSeparator)
	}

	// Paths with a schema (s3://, gcs://...) are remote and use slash separators
	isRemote := strings.Contains(dir, "://")
	if isRemote {
		dir = path.Clean(dir)
	} else {
		if !filepath.IsAbs(dir) {
			http.Error(w, "path must be absolute", http.StatusBadRequest)
			return
		}
		dir = filepath.Clean(dir)
	}

	entries, err := listSubDirectories(dir, isRemote)
	if err != nil {
		log.Warn(ctx, "Error browsing directory", "path", dir, err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	resp := browseResponse{
		Path:    dir,
		Parent:  parentDir(dir, isRemote),
		Entries: entries,
	}
	writeBrowseJSON(w, resp)
}

// listSubDirectories returns the immediate sub-directories of dir, sorted by name.
func listSubDirectories(dir string, isRemote bool) ([]dirEntry, error) {
	stor, err := storage.For(dir)
	if err != nil {
		return nil, err
	}
	fsys, err := stor.FS()
	if err != nil {
		return nil, err
	}
	infos, err := fs.ReadDir(fsys, ".")
	if err != nil {
		return nil, err
	}

	var res []dirEntry
	for _, e := range infos {
		name := e.Name()
		// Skip hidden entries, they are almost never the music folder
		if strings.HasPrefix(name, ".") {
			continue
		}
		full := joinDir(dir, name, isRemote)
		if !e.IsDir() {
			// fs.ReadDir reports symlinked directories as links. Resolve them at the OS
			// level so the picker still offers them (e.g. /Users on some setups).
			if e.Type()&fs.ModeSymlink == 0 || isRemote {
				continue
			}
			fi, statErr := os.Stat(full)
			if statErr != nil || !fi.IsDir() {
				continue
			}
		}
		res = append(res, dirEntry{Name: name, Path: full})
	}

	sort.Slice(res, func(i, j int) bool {
		return strings.ToLower(res[i].Name) < strings.ToLower(res[j].Name)
	})
	return res, nil
}

func joinDir(dir, name string, isRemote bool) string {
	if isRemote {
		return path.Join(dir, name)
	}
	return filepath.Join(dir, name)
}

// parentDir returns the parent of dir, or an empty string when dir is already a root.
func parentDir(dir string, isRemote bool) string {
	var parent string
	if isRemote {
		parent = path.Dir(dir)
	} else {
		parent = filepath.Dir(dir)
	}
	if parent == dir || parent == "." {
		return ""
	}
	return parent
}

func windowsDrives() []dirEntry {
	var res []dirEntry
	for c := 'A'; c <= 'Z'; c++ {
		root := string(c) + ":" + string(os.PathSeparator)
		if _, err := os.Stat(root); err == nil {
			res = append(res, dirEntry{Name: root, Path: root})
		}
	}
	return res
}

func writeBrowseJSON(w http.ResponseWriter, resp browseResponse) {
	response, err := json.Marshal(resp)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	if _, err := w.Write(response); err != nil { //nolint:gosec
		log.Error("Error sending response to client", err)
	}
}
