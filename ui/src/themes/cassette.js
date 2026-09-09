import stylesheet from './cassette.css.js'

const accent = '#ec4141'
const background = '#1b1b1e'
const surface = '#232326'
const sidebar = '#151517'
const divider = 'rgba(255, 255, 255, 0.075)'

export default {
  themeName: 'Cassette',
  typography: {
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif',
    h6: {
      fontSize: '1rem',
      fontWeight: 650,
      letterSpacing: '-0.01em',
    },
    body2: {
      fontSize: '0.875rem',
    },
  },
  palette: {
    type: 'dark',
    primary: {
      light: '#ff7272',
      main: accent,
      dark: '#c72f2f',
      contrastText: '#fff',
    },
    secondary: {
      light: '#ff7272',
      main: accent,
      dark: '#c72f2f',
      contrastText: '#fff',
    },
    background: {
      default: background,
      paper: surface,
    },
    text: {
      primary: '#f4f4f5',
      secondary: '#a6a6aa',
    },
    divider,
    action: {
      hover: 'rgba(255, 255, 255, 0.055)',
      selected: 'rgba(236, 65, 65, 0.13)',
    },
  },
  shape: {
    borderRadius: 10,
  },
  overrides: {
    MuiCssBaseline: {
      '@global': {
        '*': {
          scrollbarColor: '#4a4a4f transparent',
        },
        '::selection': {
          backgroundColor: 'rgba(236, 65, 65, 0.35)',
        },
      },
    },
    MuiAppBar: {
      positionFixed: {
        backgroundColor: `${sidebar} !important`,
        color: '#f4f4f5',
        boxShadow: 'none',
        borderBottom: `1px solid ${divider}`,
      },
    },
    MuiDrawer: {
      root: {
        backgroundColor: sidebar,
        borderRight: `1px solid ${divider}`,
      },
      paper: {
        backgroundColor: sidebar,
        borderRight: `1px solid ${divider}`,
      },
    },
    MuiToolbar: {
      root: {
        backgroundColor: 'transparent !important',
      },
    },
    MuiPaper: {
      elevation1: {
        boxShadow: 'none',
      },
      rounded: {
        borderRadius: 10,
      },
    },
    MuiButton: {
      root: {
        borderRadius: 999,
        paddingLeft: 13,
        paddingRight: 13,
        fontWeight: 600,
        textTransform: 'none',
      },
      containedPrimary: {
        backgroundColor: accent,
        '&:hover': {
          backgroundColor: '#d93636',
        },
      },
      textPrimary: {
        color: '#fff',
      },
    },
    MuiIconButton: {
      colorPrimary: {
        color: accent,
      },
    },
    MuiChip: {
      root: {
        height: 26,
        borderRadius: 999,
      },
    },
    MuiTable: {
      root: {
        tableLayout: 'auto',
      },
    },
    MuiTableBody: {
      root: {
        '& > tr:nth-child(even)': {
          backgroundColor: 'rgba(255, 255, 255, 0.018)',
        },
      },
    },
    MuiTableRow: {
      root: {
        transition: 'background-color 120ms ease',
        '&:hover': {
          backgroundColor: 'rgba(255, 255, 255, 0.065) !important',
        },
      },
    },
    MuiTableCell: {
      root: {
        height: 46,
        padding: '8px 12px !important',
        borderBottom: `1px solid ${divider}`,
        color: '#c7c7ca !important',
      },
      head: {
        height: 42,
        color: '#8e8e93 !important',
        fontSize: '0.72rem',
        fontWeight: 650,
        letterSpacing: '0.045em',
        textTransform: 'uppercase',
        backgroundColor: '#202023',
      },
    },
    MuiOutlinedInput: {
      root: {
        backgroundColor: '#26262a',
        borderRadius: 9,
        '& fieldset': {
          borderColor: divider,
        },
        '&:hover fieldset': {
          borderColor: 'rgba(255, 255, 255, 0.18)',
        },
        '&$focused fieldset': {
          borderColor: accent,
          borderWidth: 1,
        },
      },
    },
    MuiMenuItem: {
      root: {
        borderRadius: 8,
        fontSize: '0.875rem',
      },
    },
    RaLayout: {
      root: {
        backgroundColor: background,
      },
      content: {
        padding: '20px 24px 96px !important',
        backgroundColor: background,
      },
    },
    RaList: {
      content: {
        overflow: 'hidden',
        backgroundColor: surface,
        border: `1px solid ${divider}`,
        borderRadius: 12,
      },
    },
    RaListToolbar: {
      toolbar: {
        minHeight: 68,
        padding: '8px 4px !important',
        backgroundColor: background,
      },
    },
    RaSearchInput: {
      input: {
        '& .MuiInputBase-root': {
          minWidth: 280,
          borderRadius: '999px !important',
          backgroundColor: '#26262a !important',
        },
      },
    },
    RaSidebar: {
      fixed: {
        backgroundColor: sidebar,
      },
      drawerPaper: {
        backgroundColor: `${sidebar} !important`,
      },
    },
    RaMenuItemLink: {
      root: {
        color: '#a6a6aa',
        '&[aria-current="page"]': {
          color: `${accent} !important`,
        },
      },
    },
    RaLink: {
      link: {
        color: '#b8b8bc',
        '&:hover': {
          color: accent,
        },
      },
    },
    RaPaginationActions: {
      currentPageButton: {
        color: '#fff',
        backgroundColor: accent,
      },
      button: {
        minWidth: 38,
        margin: '0 2px',
        backgroundColor: '#29292d',
      },
    },
    NDLogin: {
      card: {
        minWidth: 320,
        backgroundColor: '#1d1d20ee',
        border: `1px solid ${divider}`,
      },
      systemNameLink: {
        color: accent,
      },
      button: {
        backgroundColor: accent,
      },
    },
    NDMobileArtistDetails: {
      bgContainer: {
        background: `linear-gradient(to bottom, rgba(42, 42, 46, 0.9), ${background})!important`,
      },
    },
    NDAudioPlayer: {
      audioTitle: {
        color: '#f4f4f5',
      },
      songInfo: {
        color: '#9a9a9f',
      },
    },
  },
  player: {
    theme: 'dark',
    stylesheet,
  },
}
