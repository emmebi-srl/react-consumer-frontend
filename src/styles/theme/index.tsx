import React, { PropsWithChildren } from 'react';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { createAppTheme } from './createAppTheme';

const ThemeConfig: React.FC<PropsWithChildren> = ({ children }) => {
  const theme = createAppTheme();
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
};

export default ThemeConfig;
