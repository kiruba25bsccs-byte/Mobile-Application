/**
 * LectureLens Design System & Reusable Theme Tokens (Prompt 1)
 * Designed for high readability, strong contrast, and accessibility.
 */
export const lightColors = {
  primary: '#1D4ED8',
  primaryDark: '#1E3A8A',
  primaryLight: '#DBEAFE',
  secondary: '#0D9488',
  secondaryLight: '#CCFBF1',
  background: '#F4F7FB',
  card: '#FFFFFF',
  surface: '#EEF2F8',
  text: '#0F172A',
  mutedText: '#475569',
  subtleText: '#64748B',
  border: '#CBD5E1',
  success: '#15803D',
  successLight: '#DCFCE7',
  warning: '#C2410C',
  warningLight: '#FFEDD5',
  error: '#B91C1C',
  errorLight: '#FEE2E2',
  white: '#FFFFFF',
  black: '#000000',
  highlightBg: '#FEF9C3',
  highlightBorder: '#EAB308',
};

export const darkColors = {
  ...lightColors,
  primary: '#60A5FA',
  primaryDark: '#3B82F6',
  primaryLight: '#1E3A5F',
  secondary: '#2DD4BF',
  secondaryLight: '#134E4A',
  background: '#0F172A',
  card: '#1E293B',
  surface: '#263348',
  text: '#F8FAFC',
  mutedText: '#CBD5E1',
  subtleText: '#94A3B8',
  border: '#334155',
  success: '#4ADE80',
  successLight: '#14532D',
  warning: '#FB923C',
  warningLight: '#7C2D12',
  error: '#F87171',
  errorLight: '#7F1D1D',
  highlightBg: '#422006',
  highlightBorder: '#FACC15',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
};

export const typography = {
  sizes: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 22,
    xxl: 26,
    hero: 32,
  },
  weights: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
};

export const shadows = {
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  floating: {
    shadowColor: '#1D4ED8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
};

export function createTheme(isDark = false, fontScale = 1) {
  const scaledSizes = Object.fromEntries(
    Object.entries(typography.sizes).map(([k, v]) => [k, Math.round(v * fontScale)])
  );
  return {
    isDark,
    colors: isDark ? darkColors : lightColors,
    spacing,
    radius,
    typography: {
      ...typography,
      sizes: scaledSizes,
    },
    shadows,
  };
}

export const defaultTheme = createTheme(false, 1);
export default defaultTheme;
