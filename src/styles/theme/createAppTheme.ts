import { createTheme } from '@mui/material';
import ComponentsOverride from './overrides';
import palette from './palette';

/**
 * Base size 12 (MUI default 14) keeps the screens dense, but scales the small variants down too: caption and
 * overline would be about 10px, body2 12px. They get readable sizes of their own.
 */
export const createAppTheme = () => {
  const theme = createTheme({
    palette,
    typography: {
      fontSize: 12,
      body2: { fontSize: '0.8125rem' },
      caption: { fontSize: '0.75rem' },
      overline: { fontSize: '0.75rem' },
    },
  });
  theme.components = ComponentsOverride(theme);
  return theme;
};
