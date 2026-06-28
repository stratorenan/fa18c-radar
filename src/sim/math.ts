/** Geometry for the engagement bubble. Pure, DOM-free. */
import { toRad, toDeg, ftToNm, wrapDeg, wrapDegSigned } from './units';
import type { Vec3 } from './types';

export interface Vec2 {
  x: number;
  y: number;
}

/** Horizontal (ground) range in nm between two points. */
export const horizontalRangeNm = (a: Vec3, b: Vec3): number => Math.hypot(b.x - a.x, b.y - a.y);

/** Slant range in nm including altitude difference. */
export const slantRangeNm = (a: Vec3, b: Vec3): number => {
  const dAlt = ftToNm(b.alt - a.alt);
  return Math.hypot(b.x - a.x, b.y - a.y, dAlt);
};

/** True bearing in degrees (0 = north, clockwise) from a to b on the east/north plane. */
export const bearingDeg = (a: Vec3, b: Vec3): number => {
  const east = b.x - a.x;
  const north = b.y - a.y;
  return wrapDeg(toDeg(Math.atan2(east, north)));
};

/** Horizontal velocity vector (knots, east/north) from heading + speed. */
export const velocityEN = (headingDeg: number, speedKn: number): Vec2 => ({
  x: speedKn * Math.sin(toRad(headingDeg)),
  y: speedKn * Math.cos(toRad(headingDeg)),
});

/** Closure (Vc, knots): rate at which range decreases. Positive = closing. */
export const closureKn = (
  own: Vec3,
  ownHeadingDeg: number,
  ownSpeedKn: number,
  tgt: Vec3,
  tgtHeadingDeg: number,
  tgtSpeedKn: number,
): number => {
  const dx = tgt.x - own.x;
  const dy = tgt.y - own.y;
  const r = Math.hypot(dx, dy);
  if (r < 1e-9) return 0;
  const ux = dx / r;
  const uy = dy / r; // unit LOS own → tgt
  const ov = velocityEN(ownHeadingDeg, ownSpeedKn);
  const tv = velocityEN(tgtHeadingDeg, tgtSpeedKn);
  // d|r|/dt = (vtgt - vown) · u ; closure is the negative of that.
  const rangeRate = (tv.x - ov.x) * ux + (tv.y - ov.y) * uy;
  return -rangeRate;
};

/** Signed relative azimuth (−left/+right, −180..180) of an absolute bearing vs ownship heading. */
export const relativeAzDeg = (ownHeadingDeg: number, absBearingDeg: number): number =>
  wrapDegSigned(absBearingDeg - ownHeadingDeg);

/** Target aspect angle (0..180): 0 = nose-hot toward ownship, 180 = tail/cold. */
export const aspectDeg = (own: Vec3, tgt: Vec3, tgtHeadingDeg: number): number => {
  const bearingTgtToOwn = bearingDeg(tgt, own);
  return Math.abs(wrapDegSigned(bearingTgtToOwn - tgtHeadingDeg));
};

/** Elevation angle (deg, + up) from a to b given the horizontal range. */
export const elevationDeg = (a: Vec3, b: Vec3): number => {
  const horiz = horizontalRangeNm(a, b);
  if (horiz < 1e-9) return b.alt > a.alt ? 90 : b.alt < a.alt ? -90 : 0;
  const dAltNm = ftToNm(b.alt - a.alt);
  return toDeg(Math.atan2(dAltNm, horiz));
};
