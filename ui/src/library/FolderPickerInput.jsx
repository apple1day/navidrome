import React, { useCallback, useState } from 'react'
import PropTypes from 'prop-types'
import { useInput, useTranslate } from 'react-admin'
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  TextField,
  Typography,
} from '@material-ui/core'
import FolderIcon from '@material-ui/icons/Folder'
import ArrowUpwardIcon from '@material-ui/icons/ArrowUpward'
import httpClient from '../dataProvider/httpClient'

const separatorFor = (p) => (p && p.includes('\\') ? '\\' : '/')

// Turns "/Users/even/music" into clickable segments, so the user can jump back up
// several levels at once. Remote paths (s3://...) have no usable breadcrumbs.
const buildBreadcrumbs = (p) => {
  if (!p || p.includes('://')) return []
  const sep = separatorFor(p)
  const parts = p.split(sep).filter(Boolean)
  const prefix = p.startsWith(sep) ? sep : ''
  let acc = prefix
  return parts.map((part) => {
    acc = acc === '' || acc.endsWith(sep) ? acc + part : acc + sep + part
    return { name: part, path: acc }
  })
}

/**
 * A path input with a "Browse" button that opens a server-side folder picker,
 * so admins can navigate to the music folder instead of pasting an absolute path.
 */
const FolderPickerInput = ({
  source,
  label,
  validate,
  readOnly,
  fullWidth,
  variant,
}) => {
  const translate = useTranslate()
  const { input, meta } = useInput({ source, validate })

  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [currentPath, setCurrentPath] = useState('')
  const [parentPath, setParentPath] = useState('')
  const [entries, setEntries] = useState([])

  const loadDir = useCallback(async (target) => {
    setLoading(true)
    setError(null)
    try {
      const { json } = await httpClient(
        `/api/browse?path=${encodeURIComponent(target)}`,
      )
      setCurrentPath(json.path || '')
      setParentPath(json.parent || '')
      setEntries(json.entries || [])
    } catch (e) {
      setError((e && e.message) || String(e))
      setEntries([])
    } finally {
      setLoading(false)
    }
  }, [])

  const handleOpen = () => {
    setOpen(true)
    loadDir(input.value || '/')
  }

  const handleClose = () => setOpen(false)

  const handleSelect = () => {
    input.onChange(currentPath)
    setOpen(false)
  }

  const errorMessage =
    meta.touched && meta.error ? translate(meta.error, { _: meta.error }) : null

  const breadcrumbs = buildBreadcrumbs(currentPath)

  return (
    <>
      <TextField
        value={input.value || ''}
        onChange={(e) => input.onChange(e.target.value)}
        onBlur={input.onBlur}
        onFocus={input.onFocus}
        label={label}
        fullWidth={fullWidth}
        variant={variant}
        error={!!errorMessage}
        helperText={errorMessage}
        InputProps={{
          readOnly,
          endAdornment: readOnly ? null : (
            <InputAdornment position="end">
              <Button size="small" color="primary" onClick={handleOpen}>
                {translate('resources.library.actions.browse')}
              </Button>
            </InputAdornment>
          ),
        }}
      />

      <Dialog
        open={open}
        onClose={handleClose}
        fullWidth
        maxWidth="sm"
        aria-label={translate('resources.library.messages.browseTitle')}
      >
        <DialogTitle>
          {translate('resources.library.messages.browseTitle')}
        </DialogTitle>
        <DialogContent dividers>
          <Box display="flex" alignItems="center" mb={1}>
            <IconButton
              size="small"
              disabled={!parentPath}
              onClick={() => parentPath && loadDir(parentPath)}
              title={translate('resources.library.messages.browseUp')}
            >
              <ArrowUpwardIcon />
            </IconButton>
            <Box flex={1} ml={1} style={{ minWidth: 0 }}>
              {breadcrumbs.length > 0 ? (
                <Typography variant="body2" noWrap>
                  {breadcrumbs.map((seg, idx) => (
                    <Box
                      key={seg.path}
                      component="span"
                      style={{ cursor: 'pointer' }}
                      onClick={() => loadDir(seg.path)}
                    >
                      <Box
                        component="span"
                        color={
                          idx === breadcrumbs.length - 1
                            ? 'textPrimary'
                            : 'primary'
                        }
                      >
                        {seg.name}
                      </Box>
                      {idx < breadcrumbs.length - 1
                        ? separatorFor(seg.path)
                        : ''}
                    </Box>
                  ))}
                </Typography>
              ) : (
                <Typography variant="body2" noWrap>
                  {currentPath}
                </Typography>
              )}
            </Box>
          </Box>

          {loading ? (
            <Box display="flex" justifyContent="center" p={3}>
              <CircularProgress size={28} />
            </Box>
          ) : error ? (
            <Typography color="error" variant="body2">
              {error}
            </Typography>
          ) : entries.length === 0 ? (
            <Typography variant="body2" color="textSecondary">
              {translate('resources.library.messages.browseEmpty')}
            </Typography>
          ) : (
            <List dense disablePadding>
              {entries.map((entry) => (
                <ListItem
                  button
                  key={entry.path}
                  onClick={() => loadDir(entry.path)}
                >
                  <ListItemIcon style={{ minWidth: 36 }}>
                    <FolderIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText primary={entry.name} />
                </ListItem>
              ))}
            </List>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>{translate('ra.action.cancel')}</Button>
          <Button
            color="primary"
            variant="contained"
            disabled={!currentPath}
            onClick={handleSelect}
          >
            {translate('resources.library.messages.browseSelect')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

FolderPickerInput.propTypes = {
  source: PropTypes.string.isRequired,
  label: PropTypes.string,
  validate: PropTypes.oneOfType([PropTypes.func, PropTypes.array]),
  readOnly: PropTypes.bool,
  fullWidth: PropTypes.bool,
  variant: PropTypes.string,
}

FolderPickerInput.defaultProps = {
  variant: 'outlined',
  fullWidth: true,
  readOnly: false,
}

export default FolderPickerInput
