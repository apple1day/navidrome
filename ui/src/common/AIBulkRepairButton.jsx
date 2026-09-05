import React, { useRef, useState } from 'react'
import {
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  LinearProgress,
  Typography,
} from '@material-ui/core'
import {
  useDataProvider,
  useNotify,
  useTranslate,
  useRefresh,
  usePermissions,
} from 'react-admin'
import TuneIcon from '@material-ui/icons/Tune'
import PropTypes from 'prop-types'
import httpClient from '../dataProvider/httpClient'

// AIBulkRepairButton runs AI metadata repair over every song matching the
// current list filters. It reuses the single-song POST /api/song/ai_metadata
// endpoint (apply=true) per track and shows a live progress dialog, so the
// user can watch x/N complete and cancel at any point.
export const AIBulkRepairButton = ({ filters }) => {
  const translate = useTranslate()
  const dataProvider = useDataProvider()
  const notify = useNotify()
  const refresh = useRefresh()
  const { permissions } = usePermissions()
  const isAdmin = permissions === 'admin'

  const [open, setOpen] = useState(false)
  const [running, setRunning] = useState(false)
  const [total, setTotal] = useState(0)
  const [done, setDone] = useState(0)
  const [failed, setFailed] = useState(0)
  const [progress, setProgress] = useState(0)
  const cancelRef = useRef(false)

  if (!isAdmin) {
    return null
  }

  const repairAll = () => {
    setOpen(true)
    setRunning(true)
    setDone(0)
    setFailed(0)
    setProgress(0)
    cancelRef.current = false

    dataProvider
      .getList('song', {
        pagination: { page: 1, perPage: 10000 },
        sort: { field: 'title', order: 'ASC' },
        filter: { ...filters, missing: false },
      })
      .then(async (res) => {
        const ids = res.data.map((s) => s.id)
        setTotal(ids.length)

        for (const id of ids) {
          if (cancelRef.current) {
            break
          }
          try {
            await httpClient('/api/song/ai_metadata', {
              method: 'POST',
              body: JSON.stringify({ id, apply: true }),
            })
          } catch {
            setFailed((f) => f + 1)
          }
          setDone((d) => d + 1)
          setProgress(Math.min(100, ((done + 1) / Math.max(1, ids.length)) * 100))
        }
        setRunning(false)
        refresh()
        notify(translate('resources.song.aiRepair.batchDone'), 'info')
      })
      .catch((e) => {
        setRunning(false)
        notify(
          e?.message || translate('resources.song.aiRepair.batchFailed'),
          'warning',
        )
      })
  }

  const handleClose = () => {
    if (running) {
      cancelRef.current = true
      setRunning(false)
    } else {
      setOpen(false)
    }
  }

  const failureCount = failed

  return (
    <>
      <Button
        onClick={repairAll}
        label={translate('resources.song.aiRepair.batchButton')}
      >
        <TuneIcon />
      </Button>
      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>{translate('resources.song.aiRepair.batchTitle')}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" style={{ marginBottom: 8 }}>
            {translate('resources.song.aiRepair.batchProgress', { done, total })}
          </Typography>
          <LinearProgress variant="determinate" value={progress} />
          {failureCount > 0 && (
            <Typography
              variant="body2"
              color="textSecondary"
              style={{ marginTop: 10 }}
            >
              {translate('resources.song.aiRepair.batchFailedCount', {
                failed: failureCount,
              })}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          {running && (
            <Typography variant="caption" style={{ marginRight: 'auto', paddingLeft: 8 }}>
              {translate('resources.song.aiRepair.batchHint')}
            </Typography>
          )}
          <Button onClick={handleClose} color="primary">
            {running
              ? translate('resources.song.aiRepair.batchCancel')
              : translate('ra.action.close')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

AIBulkRepairButton.propTypes = {
  filters: PropTypes.object,
}
AIBulkRepairButton.defaultProps = {
  filters: {},
}

export default AIBulkRepairButton
