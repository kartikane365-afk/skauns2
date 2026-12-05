import { createContext, useContext, useState, type ReactNode } from 'react';

export type HeroNavTheme = 'dark' | 'light';

interface NavThemeContextValue {
  heroTheme: HeroNavTheme;
  setHeroTheme: (theme: HeroNavTheme) => void;
}

const NavThemeContext = createContext<NavThemeContextValue>({
  heroTheme: 'light',
  setHeroTheme: () => {},
});

export function NavThemeProvider({ children }: { children: ReactNode }) {
  const [heroTheme, setHeroTheme] = useState<HeroNavTheme>('light');
  return (
    <NavThemeContext.Provider value={{ heroTheme, setHeroTheme }}>
      {children}
    </NavThemeContext.Provider>
  );
}

export function useNavTheme() {
  return useContext(NavThemeContext);
}
