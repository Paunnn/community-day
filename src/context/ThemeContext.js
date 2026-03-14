import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { darkColors, lightColors } from '../themes';
import { useAuth } from './AuthContext';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const { user } = useAuth();
  const [isDark, setIsDark] = useState(true);
  const userId = user?.id || 'guest';

  useEffect(() => {
    AsyncStorage.getItem(`theme_${userId}`).then(val => {
      if (val !== null) setIsDark(val === 'dark');
      else setIsDark(true);
    });
  }, [userId]);

  async function toggleTheme() {
    const next = !isDark;
    setIsDark(next);
    await AsyncStorage.setItem(`theme_${userId}`, next ? 'dark' : 'light');
  }

  const TC = isDark ? darkColors : lightColors;

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme, TC }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
