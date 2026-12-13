type BrandMarkProps = {
  /** Use the light-on-dark variant (sidebar, dark mode, dark sections). */
  onDark?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
};

const MARK_SIZE = { sm: 26, md: 32, lg: 40 } as const;

/** Daylo symbol plus wordmark. The wordmark is live text so it stays crisp at every size. */
export function BrandMark({ onDark = false, size = 'md', className = '' }: BrandMarkProps) {
  const markSize = MARK_SIZE[size];
  return (
    <span className={`brandmark brandmark-${size} ${onDark ? 'brandmark-on-dark' : ''} ${className}`.trim()}>
      <img
        className="brandmark-symbol"
        src={onDark ? '/daylo-mark-dark.png' : '/daylo-mark-light.png'}
        alt=""
        width={markSize}
        height={markSize}
        decoding="async"
      />
      <span className="brandmark-word">Daylo</span>
    </span>
  );
}
