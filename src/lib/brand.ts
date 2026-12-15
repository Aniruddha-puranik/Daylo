/**
 * The Daylo mark: the "D" of Daylo drawn as a rising sun, with two horizon lines cut through it, on deep green.
 * Shared by the in-app logo and the generated icons so they can never drift apart. Coordinates use a 32×32 box.
 */
export const BRAND = {
  ground: '#1f3d2c',
  sunTop: '#ffd88f',
  sunBottom: '#f39a5b',
  /** The D: a straight left edge and a half-circle bowl. */
  sunPath: 'M9.5 7h4.5a9 9 0 0 1 0 18H9.5z',
  /** Horizon gaps through the lower half of the sun, thinning toward the bottom like a sunset reflection. */
  stripes: [
    { y: 18.6, height: 1.5 },
    { y: 21.6, height: 1.2 },
  ],
} as const;
