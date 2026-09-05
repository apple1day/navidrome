package nativeapi

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// stubLRCLIB returns a synthetic LRCLIB /api/search payload for the given track.
func stubLRCLIB(payload string) (*httptest.Server, func()) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(payload))
	}))
	prev := lrclibSearchURL
	lrclibSearchURL = srv.URL
	return srv, func() { lrclibSearchURL = prev }
}

func TestFetchLyricsFromLRCLIB_Synced(t *testing.T) {
	srv, restore := stubLRCLIB(`[
		{"trackName":"后来","artistName":"刘若英","instrumental":false,
		 "syncedLyrics":"[00:05.00]後來 我總算學會了如何去愛\n[00:24.00]有些人 一旦錯過就不再",
		 "plainLyrics":"後來 我總算學會了如何去愛"},
		{"trackName":"off","artistName":"x","instrumental":true,"syncedLyrics":"[00:01]xxx"}
	]`)
	defer srv.Close()
	defer restore()

	list, err := fetchLyricsFromLRCLIB(context.Background(), "后来", "刘若英")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(list) != 1 {
		t.Fatalf("expected 1 lyric, got %d", len(list))
	}
	if !list[0].Synced {
		t.Errorf("expected synced lyric, got unsynced")
	}
	if len(list[0].Line) != 2 {
		t.Errorf("expected 2 lines, got %d", len(list[0].Line))
	}
}

func TestFetchLyricsFromLRCLIB_PlainFallback(t *testing.T) {
	srv, restore := stubLRCLIB(`[
		{"trackName":"后来","artistName":"刘若英","instrumental":false,
		 "syncedLyrics":"","plainLyrics":"第一行\n第二行"}
	]`)
	defer srv.Close()
	defer restore()

	list, err := fetchLyricsFromLRCLIB(context.Background(), "后来", "刘若英")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(list) != 1 {
		t.Fatalf("expected 1 lyric, got %d", len(list))
	}
	if len(list[0].Line) != 2 {
		t.Errorf("expected 2 lines from plain fallback, got %d", len(list[0].Line))
	}
}

func TestFetchLyricsFromLRCLIB_NotFound(t *testing.T) {
	srv, restore := stubLRCLIB(`[]`)
	defer srv.Close()
	defer restore()

	list, err := fetchLyricsFromLRCLIB(context.Background(), "不存在", "无人")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(list) != 0 {
		t.Fatalf("expected empty list, got %d", len(list))
	}
}

func TestFetchLyricsFromLRCLIB_Non200(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Error(w, "bad", http.StatusBadGateway)
	}))
	defer srv.Close()
	prev := lrclibSearchURL
	lrclibSearchURL = srv.URL
	defer func() { lrclibSearchURL = prev }()

	_, err := fetchLyricsFromLRCLIB(context.Background(), "x", "y")
	if err == nil {
		t.Fatal("expected error on non-200 response")
	}
	if !strings.Contains(err.Error(), "status 502") {
		t.Errorf("unexpected error message: %v", err)
	}
}
