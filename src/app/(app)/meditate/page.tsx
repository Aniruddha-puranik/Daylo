import type { Metadata } from 'next';
import { MeditateView } from '@/features/meditate/MeditateView';

export const metadata: Metadata = { title: 'Meditate' };

export default function MeditatePage() {
  return <MeditateView />;
}
