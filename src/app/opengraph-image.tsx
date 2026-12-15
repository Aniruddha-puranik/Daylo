import { ImageResponse } from 'next/og';
import { SITE } from '@/lib/site';
import { BrandMark } from './brand-image';

export const alt = SITE.title;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 80,
        background: '#f6f4ee',
        color: '#18211b',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        <BrandMark size={96} radius={26} />
        <div style={{ fontSize: 56, letterSpacing: -1 }}>Daylo</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ fontSize: 88, letterSpacing: -2, lineHeight: 1 }}>A calm planner for your day.</div>
        <div style={{ fontSize: 34, color: '#4a544d' }}>
          Tasks, focus, meditation and habits. Private on your device.
        </div>
      </div>
    </div>,
    size,
  );
}
