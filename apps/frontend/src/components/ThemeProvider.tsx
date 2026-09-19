"use client";

import React, { createContext, useContext, useEffect } from "react";

interface ThemeContextType {
  theme: string;
  setTheme: (theme: string) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "light",
  setTheme: () => {},
});

export function ThemeProvider({
  children,
}: {
  children: React.ReactNode;
  defaultTheme?: string;
  attribute?: string;
  enableSystem?: boolean;
  [key: string]: any;
}) {
  useEffect(() => {
    // Enforce light mode across the entire platform
    try {
      localStorage.removeItem("riwaq_theme");
    } catch {
      // Ignore localStorage access errors in restricted environments
    }
    const root = document.documentElement;
    root.classList.remove("dark");
  }, []);

  const setTheme = () => {
    // Locked to light mode
    const root = document.documentElement;
    root.classList.remove("dark");
  };

  return (
    <ThemeContext.Provider value={{ theme: "light", setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
