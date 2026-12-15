import type { Metadata } from 'next';
import { ConnectReturn } from '@/features/settings/ConnectReturn';

export const metadata: Metadata = { title: 'Connecting OpenRouter', robots: { index: false } };

export default function ConnectPage() {
  return <ConnectReturn />;
}
