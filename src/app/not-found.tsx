import Link from 'next/link';

export default function NotFound() {
  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeContent: 'center',
        justifyItems: 'center',
        gap: 16,
        padding: 24,
        textAlign: 'center',
      }}
    >
      <p className="eyebrow">404</p>
      <h1 className="display" style={{ fontSize: '2.75rem' }}>
        This page took the day off
      </h1>
      <p className="muted">The link may be old, or the page has moved.</p>
      <Link href="/" className="btn btn-primary">
        Back to Today
      </Link>
    </main>
  );
}
