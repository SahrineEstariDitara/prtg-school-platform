/**
 * Design tokens kontras tinggi untuk operasional lapangan PRTG School Platform.
 * Selaras dengan palet Web Dashboard PRTG Sekolah (Deep Navy #161A52 + Ice Lavender #E6ECF6).
 * Seluruh status memakai kombinasi warna + teks + ikon (FR-008, tidak pernah warna saja).
 */

export const colors = {
  // Surfaces & text (selaras web dashboard --bg-atas/#f1f0ff -> --bg-bawah/#c5d9e6)
  bg: '#E6ECF6',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F4FB',
  border: '#E2E7F3',
  borderStrong: '#C7D0E4',
  textPrimary: '#141A2B',
  textSecondary: '#4A5572',
  textMuted: '#6E7791',
  textInverse: '#FFFFFF',

  // Brand / Deep Navy (selaras web --navy & --navy-2)
  navy: '#161A52',
  navyDeep: '#0F1238',
  navyNav: '#0C0F2E',
  navyMutedText: '#B8C0EE',
  primary: '#161A52',
  primaryDark: '#0F1238',
  primarySoft: '#EAF1FF',
  accentBlue: '#1D5FD6',
  accentGreen: '#2ED573',
  accentRed: '#FF4757',

  // Semantic statuses (selaras web dashboard + kontras tinggi)
  onlineBg: '#E6F9ED',
  onlineText: '#1B5E20',
  onlineBorder: '#B7E4C4',
  onlineDot: '#1FA83A',

  offlineBg: '#FDE8EA',
  offlineText: '#B71C1C',
  offlineBorder: '#F8B4BC',
  offlineDot: '#D92D2D',

  warningBg: '#FDF3D7',
  warningText: '#9A5B13',
  warningBorder: '#F5D276',
  warningDot: '#F5C542',

  unknownBg: '#EEF1F8',
  unknownText: '#3A435E',
  unknownBorder: '#CFD6E6',

  infoBg: '#EAF1FF',
  infoText: '#1D3A8A',
  infoBorder: '#A9CDF5',
  infoDot: '#1D5FD6',

  purpleBg: '#F3EEFF',
  purpleText: '#5B21B6',
  purpleBorder: '#D8C7FE',
  purpleDot: '#8B5CF6',

  danger: '#C62828',
  success: '#17823B',
  amber: '#C07A1E',
} as const;

export const shadows = {
  card: {
    shadowColor: '#161A52',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

export const typography = {
  h1: { fontSize: 22, fontWeight: '700' as const, lineHeight: 28 },
  h2: { fontSize: 18, fontWeight: '700' as const, lineHeight: 24 },
  h3: { fontSize: 15, fontWeight: '700' as const, lineHeight: 20 },
  body: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20 },
  bodyBold: { fontSize: 14, fontWeight: '600' as const, lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '400' as const, lineHeight: 16 },
  captionBold: { fontSize: 12, fontWeight: '600' as const, lineHeight: 16 },
  badge: { fontSize: 11, fontWeight: '700' as const, lineHeight: 14 },
} as const;
