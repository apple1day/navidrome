import React, { useState } from 'react'
import { Button, CircularProgress } from '@material-ui/core'
import LibraryMusicIcon from '@material-ui/icons/LibraryMusic'
import {
  useNotify,
  usePermissions,
  useRefresh,
  useTranslate,
} from 'react-admin'
import httpClient from '../dataProvider/httpClient'

// LyricsFetchButton fetches lyrics for a song from LRCLIB and persists them to
// media_file.lyrics. It is shown only to admins, next to the AI repair section
// inside the song info dialog (see SongInfo.jsx).
const LyricsFetchButton = ({ record }) => {
  const translate = useTranslate()
  const notify = useNotify()
  const refresh = useRefresh()
  const { permissions } = usePermissions()
  const isAdmin = permissions === 'admin'
  const [loading, setLoading] = useState(false)

  if (!isAdmin || !record?.id) {
    return null
  }

  const fetchLyrics = () => {
    setLoading(true)
    httpClient('/api/song/fetch_lyrics', {
      method: 'POST',
      body: JSON.stringify({ id: record.id }),
    })
      .then(() => {
        notify(translate('resources.song.lyrics.fetched'), 'info')
        refresh()
      })
      .catch((e) => {
        const status = e?.status
        let msg = e?.message || translate('resources.song.lyrics.failed')
        if (status === 404) {
          msg = translate('resources.song.lyrics.notFound')
        }
        notify(msg, 'warning')
      })
      .finally(() => setLoading(false))
  }

  return (
    <div style={{ marginTop: 12 }}>
      <Button
        variant="outlined"
        color="primary"
        startIcon={!loading && <LibraryMusicIcon />}
        disabled={loading}
        onClick={fetchLyrics}
      >
        {loading && <CircularProgress size={16} style={{ marginRight: 8 }} />}
        {translate('resources.song.lyrics.fetchButton')}
      </Button>
    </div>
  )
}

export default LyricsFetchButton
