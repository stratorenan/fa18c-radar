/**
 * Art-direction tokens for the radar attack format (research.md §11).
 * Strict three-color semantic system on a phosphor-green CRT:
 *   green  = raw/undesignated returns and the display frame
 *   amber  = system / designated data (DT, carets, DLZ staple, readouts)
 *   red    = hostile L&S and threat/launch warnings
 */

export const theme = {
  bg: '#05100a',
  bezel: '#0c2016',
  frame: '#3f8f57',
  green: '#5fae5f',
  greenBright: '#9fe6a0',
  greenDim: '#2f6f3a',
  amber: '#e8a13a',
  amberBright: '#ffd27f',
  red: '#e2483a',
  redBright: '#ff7d6f',
  neutral: '#9fb9c9',
  text: '#9fe6a0',
  textDim: '#4f8f5f',
  font: "12px 'Courier New', ui-monospace, monospace",
  fontSmall: "10px 'Courier New', ui-monospace, monospace",
  fontLarge: "16px 'Courier New', ui-monospace, monospace",
  lineThin: 1,
  lineMed: 1.5,
  lineThick: 2.5,
  glow: 6,
} as const;

export type Theme = typeof theme;
