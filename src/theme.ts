import { createTheme, responsiveFontSizes } from '@mui/material/styles';

// Detect color scheme from Telegram WebApp or system preference
function getColorScheme(): 'light' | 'dark' {
  if (typeof window !== 'undefined' && (window as any).Telegram?.WebApp) {
    return (window as any).Telegram.WebApp.colorScheme || 'light';
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

const baseColorScheme = getColorScheme();

let theme = createTheme({
  palette: {
    mode: baseColorScheme,
    primary: {
      main: '#1a237e',
      light: '#283593',
      dark: '#0d1452',
    },
    secondary: {
      main: '#ff6f00',
      light: '#ffa040',
      dark: '#c43e00',
    },
    success: {
      main: '#4caf50',
    },
    warning: {
      main: '#ff9800',
    },
    error: {
      main: '#f44336',
    },
  },
  typography: {
    fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    h1: {
      fontSize: 'clamp(1.5rem, 4vw, 2.5rem)',
      fontWeight: 800,
    },
    h2: {
      fontSize: 'clamp(1.25rem, 3vw, 2rem)',
      fontWeight: 700,
    },
    h3: {
      fontSize: 'clamp(1.1rem, 2.5vw, 1.5rem)',
      fontWeight: 600,
    },
    h4: {
      fontSize: 'clamp(1rem, 2vw, 1.25rem)',
      fontWeight: 600,
    },
    body1: {
      fontSize: 'clamp(0.95rem, 1.5vw, 1.1rem)',
    },
    body2: {
      fontSize: 'clamp(0.85rem, 1.2vw, 1rem)',
    },
    button: {
      fontSize: 'clamp(0.9rem, 1.3vw, 1rem)',
      fontWeight: 600,
      textTransform: 'none',
    },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          padding: '12px 24px',
          borderRadius: 10,
          fontWeight: 600,
        },
        sizeLarge: {
          padding: '16px 32px',
          fontSize: '1.1rem',
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 14,
          boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiInputBase-root': {
            fontSize: '1rem',
            padding: '10px 14px',
          },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontSize: '0.95rem',
          fontWeight: 600,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          fontSize: 'clamp(0.85rem, 1.5vw, 1rem)',
          fontWeight: 600,
          textTransform: 'none',
          minWidth: 120,
          padding: '12px 16px',
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 10,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          fontSize: '0.85rem',
        },
      },
    },
  },
});

theme = responsiveFontSizes(theme);

export default theme;
