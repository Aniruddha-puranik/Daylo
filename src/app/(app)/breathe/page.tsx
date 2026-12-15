import type { Metadata } from 'next';
import { BreatheView } from '@/features/breathe/BreatheView';

export const metadata: Metadata = { title: 'Breathe' };

export default function BreathePage() {
  return <BreatheView />;
}
