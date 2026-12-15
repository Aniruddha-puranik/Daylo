import { ImageResponse } from 'next/og';
import { BrandMark } from './brand-image';

const SIZES = [32, 192, 512] as const;

export function generateImageMetadata() {
  return SIZES.map((size) => ({ id: String(size), size: { width: size, height: size }, contentType: 'image/png' }));
}

/** App icons at /icon/32, /icon/192 and /icon/512. Full-bleed squares so they also work as maskable icons. */
export default async function Icon({ id }: { id: Promise<string | number> }) {
  const size = Number(await id);
  return new ImageResponse(<BrandMark size={size} inset={size * 0.14} radius={size <= 32 ? 7 : 0} />, {
    width: size,
    height: size,
  });
}
