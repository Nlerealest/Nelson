import { useColorScheme } from 'react-native';

// Brand blue stays dark in both themes so white text on it is always readable.
export const BRAND = '#0e4a7b';
export const ACCENT = '#f2b034';

const light = {
  dark: false,
  bg: '#f3f5f8',
  card: '#ffffff',
  text: '#16202b',
  muted: '#5b6877',
  line: '#dfe5ec',
  primary: BRAND,
  primarySoft: '#e4eef7',
  ok: '#1d7a46',
  okSoft: '#e3f3e9',
  danger: '#c62828',
  dangerSoft: '#fdecea',
  warn: '#a35f00',
  warnSoft: '#fff4e0',
  info: '#2f6db3',
  infoSoft: '#e8f0fb',
};

const dark = {
  dark: true,
  bg: '#0e1319',
  card: '#17202a',
  text: '#e7edf3',
  muted: '#98a6b5',
  line: '#26313d',
  primary: '#6fb0ea',
  primarySoft: '#16283a',
  ok: '#4cc985',
  okSoft: '#183526',
  danger: '#ff7b7b',
  dangerSoft: '#3a1c1c',
  warn: '#f0b04a',
  warnSoft: '#3a2c14',
  info: '#7fb2ee',
  infoSoft: '#1a2633',
};

export function useTheme() {
  return useColorScheme() === 'dark' ? dark : light;
}
