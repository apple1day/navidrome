const accent = '#ec4141'

const stylesheet = `
.react-jinke-music-player-main.dark-theme svg,
.react-jinke-music-player-main.dark-theme .audio-item.playing,
.react-jinke-music-player-main.dark-theme .audio-item.playing svg,
.react-jinke-music-player-main.dark-theme .audio-item.playing .player-singer {
  color: ${accent} !important;
}

.react-jinke-music-player-main .music-player-panel .panel-content .rc-slider-handle,
.react-jinke-music-player-main .music-player-panel .panel-content .rc-slider-track,
.react-jinke-music-player-main.dark-theme .rc-switch-checked {
  background-color: ${accent} !important;
  border-color: ${accent} !important;
}

.react-jinke-music-player-main.dark-theme .music-player-controller,
.react-jinke-music-player-main.dark-theme .music-player-panel,
.react-jinke-music-player-main.dark-theme .audio-lists-panel {
  background-color: #171719 !important;
  border-color: rgba(255, 255, 255, 0.08) !important;
}

.react-jinke-music-player-main.dark-theme .audio-lists-panel .audio-item {
  background-color: #1d1d20 !important;
}

.react-jinke-music-player-main.dark-theme .audio-lists-panel .audio-item:nth-child(odd) {
  background-color: #202023 !important;
}

.react-jinke-music-player-main.dark-theme ::-webkit-scrollbar-thumb {
  background-color: rgba(236, 65, 65, 0.65);
}
`

export default stylesheet
