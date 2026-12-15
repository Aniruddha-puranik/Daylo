import { BRAND } from '@/lib/brand';

/** The Daylo mark for generated images (icons, social card). Satori renders this, so styles are inline. */
export function BrandMark({ size, inset = 0, radius }: { size: number; inset?: number; radius: number }) {
  const inner = size - inset * 2;
  return (
    <div
      style={{
        width: size,
        height: size,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: BRAND.ground,
        borderRadius: radius,
      }}
    >
      <svg width={inner} height={inner} viewBox="0 0 32 32">
        <defs>
          <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={BRAND.sunTop} />
            <stop offset="1" stopColor={BRAND.sunBottom} />
          </linearGradient>
        </defs>
        <path d={BRAND.sunPath} fill="url(#sun)" />
        {BRAND.stripes.map((stripe) => (
          <rect key={stripe.y} x="6" y={stripe.y} width="20" height={stripe.height} fill={BRAND.ground} />
        ))}
      </svg>
    </div>
  );
}
