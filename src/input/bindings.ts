/** Default key bindings (also used to render the on-screen legend). */
export interface Binding {
  keys: string;
  action: string;
}

export const DEFAULT_BINDINGS: Binding[] = [
  { keys: '[  ]', action: 'Range scale down / up' },
  { keys: ',  .', action: 'Azimuth width down / up' },
  { keys: 'B', action: 'Cycle elevation bars' },
  { keys: 'PgUp / PgDn', action: 'Antenna elevation tilt' },
  { keys: 'Arrows', action: 'Slew TDC cursor' },
  { keys: 'Space', action: 'Pause / resume' },
  { keys: '1 2 3 4', action: 'Time x1 / x2 / x4 / x8' },
];
