package nativeapi

import (
	"encoding/json"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sync"

	"github.com/navidrome/navidrome/consts"
	"github.com/navidrome/navidrome/core/storage/local"
	"github.com/navidrome/navidrome/model/metadata"
	"github.com/navidrome/navidrome/tests"
	. "github.com/onsi/ginkgo/v2"
	. "github.com/onsi/gomega"
)

// newLocalStorage fatals if the default extractor is not registered, so register a
// no-op one before the first call to storage.For.
var registerExtractor = sync.OnceFunc(func() {
	local.RegisterExtractor(consts.DefaultScannerExtractor, func(fs.FS, string) local.Extractor {
		return &browseNoopExtractor{}
	})
})

type browseNoopExtractor struct{}

func (e *browseNoopExtractor) Parse(_ ...string) (map[string]metadata.Info, error) {
	return nil, nil
}
func (e *browseNoopExtractor) Version() string { return "noop" }

var _ = Describe("browseDirectories", func() {
	var tmp string

	BeforeEach(func() {
		tests.SkipOnWindows("uses unix style temp paths")
		registerExtractor()

		var err error
		tmp, err = os.MkdirTemp("", "nd-browse")
		Expect(err).ToNot(HaveOccurred())
		Expect(os.MkdirAll(filepath.Join(tmp, "Music", "Album"), 0755)).To(Succeed())
		Expect(os.MkdirAll(filepath.Join(tmp, ".hidden"), 0755)).To(Succeed())
		Expect(os.WriteFile(filepath.Join(tmp, "song.mp3"), []byte("x"), 0600)).To(Succeed())
	})

	AfterEach(func() {
		_ = os.RemoveAll(tmp)
	})

	It("lists only sub-directories, skipping files and hidden entries", func() {
		entries, err := listSubDirectories(tmp, false)
		Expect(err).ToNot(HaveOccurred())
		var names []string
		for _, e := range entries {
			names = append(names, e.Name)
		}
		Expect(names).To(Equal([]string{"Music"}))
	})

	It("returns the current path, its parent and the entries", func() {
		target := filepath.Join(tmp, "Music")
		r := httptest.NewRequest("GET", "/browse?path="+target, nil)
		w := httptest.NewRecorder()
		api := &Router{}
		api.browseDirectories(w, r)

		Expect(w.Code).To(Equal(http.StatusOK))
		var resp browseResponse
		Expect(json.Unmarshal(w.Body.Bytes(), &resp)).To(Succeed())
		Expect(resp.Path).To(Equal(target))
		Expect(resp.Parent).To(Equal(tmp))
		Expect(resp.Entries).To(HaveLen(1))
		Expect(resp.Entries[0].Name).To(Equal("Album"))
		Expect(resp.Entries[0].Path).To(Equal(filepath.Join(target, "Album")))
	})

	It("rejects relative paths", func() {
		r := httptest.NewRequest("GET", "/browse?path=relative/dir", nil)
		w := httptest.NewRecorder()
		api := &Router{}
		api.browseDirectories(w, r)

		Expect(w.Code).To(Equal(http.StatusBadRequest))
	})

	Describe("parentDir", func() {
		It("returns an empty string when already at the root", func() {
			Expect(parentDir("/", false)).To(BeEmpty())
		})
		It("returns the parent directory otherwise", func() {
			Expect(parentDir("/Users/even/music", false)).To(Equal("/Users/even"))
		})
	})
})
