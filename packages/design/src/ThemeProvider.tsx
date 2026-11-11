import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { createTheme, type Appearance, type Theme, type ThemeOptions } from './theme';

const ThemeContext = createContext<Theme>(createTheme());

export interface ThemeProviderProps {
  children: ReactNode;
  /** Force an appearance; omit to follow the system. */
  appearance?: Appearance;
  /** Accent or neutral overrides — the whole re-skin surface. */
  options?: Omit<ThemeOptions, 'appearance'>;
}

export function ThemeProvider({ children, appearance, options }: ThemeProviderProps) {
  const system = useColorScheme();
  const resolved = appearance ?? (system === 'dark' ? 'dark' : 'light');
  const theme = useMemo(() => createTheme({ ...options, appearance: resolved }), [resolved, options]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
