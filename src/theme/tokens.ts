/**
 * Design tokens extracted from the mockup (design/Reada.dc.html).
 * Single source of truth for colors, typography, spacing, radii.
 */

export const Colors = {
  // Brand / accent
  accent: '#1f8a5b',
  accentDark: '#14694a',
  accentDeep: '#1f5a44', // imported / fallback cover background
  accentBright: '#4cd08a', // progress bar drawn on covers
  accentTint: '#eafaf2', // pale green circle behind the upload icon

  // Text
  ink: '#1c1c1e', // primary
  inkSoft: '#44444a', // serif body on light surfaces
  gray: '#8a8a8e', // secondary
  grayLight: '#a0a0a4', // tertiary
  grayFaint: '#b0b0b4',
  tabInactive: '#aeaeb4',

  // Surfaces
  white: '#ffffff',
  card: '#f6f6f7', // soft card gray
  field: '#ededef', // search field / inactive chip
  page: '#ececee', // device frame / page background
  dropBg: '#fbfbfc', // drop zone fill
  uploadBorder: '#eef0f1',

  // Lines
  hair: '#e2e2e4',
  hairLight: '#efeff1',
  dashed: '#d4d4d8',

  // Misc
  chipFg: '#48484c',
  signoutText: '#ee1c0b',
  signoutBorder: '#9c2117',
} as const;

/** Cover palette — colors are assigned deterministically from a book id. */
export const CoverPalette: { bg: string; text: string }[] = [
  { bg: '#1d3040', text: '#ede4d3' },
  { bg: '#9c6f72', text: '#fbf4ee' },
  { bg: '#13564f', text: '#f2e9c9' },
  { bg: '#2b2b30', text: '#cfd6d3' },
  { bg: '#5a1f1c', text: '#e9cfc0' },
  { bg: '#384455', text: '#e7ddd0' },
  { bg: '#43314f', text: '#efe3d8' },
  { bg: '#7a3a1d', text: '#f0e2d0' },
  { bg: '#2f4a3a', text: '#e4ddc9' },
];

export type ReaderTheme = 'light' | 'sepia' | 'dark';

export const ReaderThemes: Record<
  ReaderTheme,
  { bg: string; text: string; sub: string; chrome: string; track: string }
> = {
  light: { bg: '#ffffff', text: '#1c1c1e', sub: '#9a9a9e', chrome: 'rgba(255,255,255,0.62)', track: 'rgba(120,120,130,0.16)' },
  sepia: { bg: '#f4ecd8', text: '#3a2f1e', sub: '#a08d6a', chrome: 'rgba(244,236,216,0.6)', track: 'rgba(120,95,50,0.18)' },
  dark: { bg: '#1a1a1c', text: '#d4d4d6', sub: '#76767a', chrome: 'rgba(26,26,28,0.58)', track: 'rgba(200,200,210,0.16)' },
};

/** Font family names — Newsreader is loaded in the root layout. Sans = system. */
export const Fonts = {
  serif: 'Newsreader_400Regular',
  serifMedium: 'Newsreader_500Medium',
  serifSemiBold: 'Newsreader_600SemiBold',
  serifItalic: 'Newsreader_400Regular_Italic',
  serifMediumItalic: 'Newsreader_500Medium_Italic',
} as const;

export const FontSize = {
  screenTitle: 34,
  readerDefault: 19,
  readerMin: 15,
  readerMax: 26,
} as const;

export const Radii = { sm: 8, md: 14, lg: 18, xl: 22, pill: 100 } as const;
export const Screen = { padX: 22 } as const;
