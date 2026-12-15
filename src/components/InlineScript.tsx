'use client';

/**
 * A script that runs while the server-rendered HTML is parsed, before first paint (used for the theme).
 * On the client it renders as inert text/plain, which avoids React's "script tag" warning; see the Next.js guide
 * "Preventing flash before hydration".
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
