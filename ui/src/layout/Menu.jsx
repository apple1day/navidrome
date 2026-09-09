import React from 'react'
import { useSelector } from 'react-redux'
import { Divider, makeStyles, Typography } from '@material-ui/core'
import clsx from 'clsx'
import { useTranslate, MenuItemLink, getResources } from 'react-admin'
import FavoriteBorderIcon from '@material-ui/icons/FavoriteBorder'
import LibraryAddOutlinedIcon from '@material-ui/icons/LibraryAddOutlined'
import AlbumOutlinedIcon from '@material-ui/icons/AlbumOutlined'
import QueueMusicOutlinedIcon from '@material-ui/icons/QueueMusicOutlined'
import MusicNoteOutlinedIcon from '@material-ui/icons/MusicNoteOutlined'
import MicNoneOutlinedIcon from '@material-ui/icons/MicNoneOutlined'
import LibraryMusicIcon from '@material-ui/icons/LibraryMusic'
import { humanize, pluralize } from 'inflection'
import LibrarySelector from '../common/LibrarySelector'
import config from '../config'

const useStyles = makeStyles(
  (theme) => ({
    root: {
      marginTop: theme.spacing(1),
      marginBottom: theme.spacing(1),
      transition: theme.transitions.create('width', {
        easing: theme.transitions.easing.sharp,
        duration: theme.transitions.duration.leavingScreen,
      }),
      paddingBottom: (props) => (props.addPadding ? '80px' : '20px'),
    },
    open: {
      width: 216,
    },
    closed: {
      width: 55,
    },
    brand: {
      display: 'flex',
      alignItems: 'center',
      gap: theme.spacing(1.25),
      margin: theme.spacing(1.5, 2, 2),
      color: theme.palette.text.primary,
      fontSize: 17,
      fontWeight: 700,
      letterSpacing: '-0.02em',
    },
    brandIcon: {
      color: theme.palette.primary.main,
      fontSize: 25,
    },
    sectionLabel: {
      display: 'block',
      margin: theme.spacing(2.25, 2, 0.75),
      color: theme.palette.text.secondary,
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: '0.1em',
      textTransform: 'uppercase',
    },
    menuItem: {
      minHeight: 42,
      margin: theme.spacing(0.25, 1),
      paddingLeft: theme.spacing(1.5),
      borderRadius: 8,
      color: theme.palette.text.secondary,
      transition: theme.transitions.create(['background-color', 'color'], {
        duration: theme.transitions.duration.shorter,
      }),
      '& .MuiListItemIcon-root': {
        minWidth: 40,
        color: 'inherit',
      },
      '&:hover': {
        color: theme.palette.text.primary,
        backgroundColor: theme.palette.action.hover,
      },
    },
    active: {
      color: `${theme.palette.primary.main} !important`,
      fontWeight: 700,
      backgroundColor: `${theme.palette.action.selected} !important`,
      '&::before': {
        position: 'absolute',
        left: 0,
        width: 3,
        height: 22,
        borderRadius: '0 4px 4px 0',
        backgroundColor: theme.palette.primary.main,
        content: '""',
      },
    },
    divider: {
      margin: theme.spacing(1.5, 2),
    },
  }),
  { name: 'NDSimplifiedMenu' },
)

const translatedResourceName = (resource, translate) =>
  translate(`resources.${resource.name}.name`, {
    smart_count: 2,
    _:
      resource.options && resource.options.label
        ? translate(resource.options.label, {
            smart_count: 2,
            _: resource.options.label,
          })
        : humanize(pluralize(resource.name)),
  })

const Menu = ({ dense = false }) => {
  const open = useSelector((state) => state.admin.ui.sidebarOpen)
  const translate = useTranslate()
  const queue = useSelector((state) => state.player?.queue)
  const classes = useStyles({ addPadding: queue.length > 0 })
  const resources = useSelector(getResources)

  const resource = (name) => resources.find((item) => item.name === name)

  const renderResourceLink = (name, to, icon) => {
    const item = resource(name)
    if (!item || !item.hasList) return null
    return (
      <MenuItemLink
        key={name}
        to={to || `/${name}`}
        activeClassName={classes.active}
        className={classes.menuItem}
        primaryText={translatedResourceName(item, translate)}
        leftIcon={icon || item.icon}
        sidebarIsOpen={open}
        dense={dense}
      />
    )
  }

  const renderAlbumShortcut = (type, icon) => {
    const item = resource('album')
    if (!item) return null
    return (
      <MenuItemLink
        key={type}
        to={`/album/${type}`}
        activeClassName={classes.active}
        className={classes.menuItem}
        primaryText={translate(`resources.album.lists.${type}`)}
        leftIcon={icon}
        sidebarIsOpen={open}
        dense={dense}
        exact
      />
    )
  }

  return (
    <div
      className={clsx(classes.root, {
        [classes.open]: open,
        [classes.closed]: !open,
      })}
    >
      {open && (
        <div className={classes.brand}>
          <LibraryMusicIcon className={classes.brandIcon} />
          <span>Cassette Music</span>
        </div>
      )}
      {open && <LibrarySelector />}

      {open && (
        <Typography className={classes.sectionLabel}>
          {translate('menu.library')}
        </Typography>
      )}
      {renderResourceLink('song', '/song', <MusicNoteOutlinedIcon />)}
      {renderResourceLink('artist', '/artist', <MicNoneOutlinedIcon />)}
      {renderResourceLink('album', '/album/all', <AlbumOutlinedIcon />)}

      <Divider className={classes.divider} />
      {open && (
        <Typography className={classes.sectionLabel}>
          {translate('menu.collection', { _: 'Collection' })}
        </Typography>
      )}
      {renderResourceLink('playlist', '/playlist', <QueueMusicOutlinedIcon />)}
      {config.enableFavourites &&
        renderAlbumShortcut('starred', <FavoriteBorderIcon />)}
      {renderAlbumShortcut('recentlyAdded', <LibraryAddOutlinedIcon />)}
    </div>
  )
}

export default Menu
