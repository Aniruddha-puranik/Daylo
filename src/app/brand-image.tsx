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
        background: '#1f3d2c',
        borderRadius: radius,
      }}
    >
      <svg width={inner} height={inner} viewBox="0 0 32 32" fill="none">
        <path d="M9 20a7 7 0 0 1 14 0" stroke="#fbfaf5" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M7 23.5h18" stroke="#fbfaf5" strokeWidth="2.4" strokeLinecap="round" />
        <path
          d="M16 8.5v2.5M8.6 11.6l1.7 1.7M23.4 11.6l-1.7 1.7"
          stroke="#fbfaf5"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
