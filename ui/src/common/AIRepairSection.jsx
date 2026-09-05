import React, { useState } from 'react'
import { useDispatch } from 'react-redux'
import {
  Button,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Typography,
} from '@material-ui/core'
import {
  useNotify,
  usePermissions,
  useRefresh,
  useTranslate,
} from 'react-admin'
import httpClient from '../dataProvider/httpClient'
import { closeExtendedInfoDialog } from '../actions'

const FIELDS = ['title', 'artist', 'album', 'albumArtist', 'genre']

const AIRepairSection = ({ record }) => {
  const translate = useTranslate()
  const notify = useNotify()
  const refresh = useRefresh()
  const dispatch = useDispatch()
  const { permissions } = usePermissions()
  const isAdmin = permissions === 'admin'

  const [loading, setLoading] = useState(false)
  const [applying, setApplying] = useState(false)
  const [suggestion, setSuggestion] = useState(null)

  if (!isAdmin || !record?.id) {
    return null
  }

  const requestRepair = (apply) => {
    const setter = apply ? setApplying : setLoading
    setter(true)
    httpClient('/api/song/ai_metadata', {
      method: 'POST',
      body: JSON.stringify({ id: record.id, apply }),
    })
      .then(({ json }) => {
        if (apply) {
          notify(translate('resources.song.aiRepair.applied'), 'info')
          dispatch(closeExtendedInfoDialog())
          refresh()
        } else {
          setSuggestion(json.suggestion)
        }
      })
      .catch((e) => {
        notify(
          e?.message || translate('resources.song.aiRepair.failed'),
          'warning',
        )
      })
      .finally(() => setter(false))
  }

  const changedFields =
    suggestion &&
    FIELDS.filter(
      (f) => suggestion[f] && suggestion[f] !== record[f],
    )

  return (
    <div style={{ marginTop: 16 }}>
      <Button
        variant="outlined"
        color="primary"
        disabled={loading || applying}
        onClick={() => requestRepair(false)}
      >
        {loading && <CircularProgress size={16} style={{ marginRight: 8 }} />}
        {translate('resources.song.aiRepair.button')}
      </Button>
      {suggestion && (
        <div style={{ marginTop: 12 }}>
          <Typography variant="body2">
            {translate('resources.song.aiRepair.confidence', {
              confidence: Math.round((suggestion.confidence ?? 0) * 100),
            })}
          </Typography>
          {changedFields.length === 0 ? (
            <Typography variant="body2" style={{ marginTop: 8 }}>
              {translate('resources.song.aiRepair.noChanges')}
            </Typography>
          ) : (
            <>
              <Table size="small" style={{ marginTop: 8 }}>
                <TableBody>
                  {changedFields.map((f) => (
                    <TableRow key={f}>
                      <TableCell style={{ width: '17.5%', border: 'none' }}>
                        {translate(`resources.song.fields.${f}`, {
                          _: f,
                        })}
                        :
                      </TableCell>
                      <TableCell style={{ border: 'none' }}>
                        {record[f]}
                        {' → '}
                        <strong>{suggestion[f]}</strong>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Button
                variant="contained"
                color="primary"
                disabled={applying}
                style={{ marginTop: 8 }}
                onClick={() => requestRepair(true)}
              >
                {applying && (
                  <CircularProgress size={16} style={{ marginRight: 8 }} />
                )}
                {translate('resources.song.aiRepair.apply')}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export default AIRepairSection
