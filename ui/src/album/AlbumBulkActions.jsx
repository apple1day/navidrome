import React from 'react'
import { BulkDeleteButton, usePermissions } from 'react-admin'
import { makeStyles } from '@material-ui/core/styles'

const useStyles = makeStyles((theme) => ({
  button: {
    color: theme.palette.type === 'dark' ? 'white' : undefined,
  },
}))

const AlbumBulkActions = (props) => {
  const classes = useStyles()
  const { permissions } = usePermissions()

  if (permissions !== 'admin') {
    return null
  }

  return (
    <BulkDeleteButton
      {...props}
      label={'ra.action.delete'}
      className={classes.button}
    />
  )
}

export default AlbumBulkActions
