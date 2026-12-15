import type { Metadata } from 'next';
import { UpcomingView } from '@/features/lists/UpcomingView';

export const metadata: Metadata = { title: 'Upcoming' };

export default function UpcomingPage() {
  return <UpcomingView />;
}
