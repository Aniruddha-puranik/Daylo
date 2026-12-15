import type { Metadata } from 'next';
import { ReviewView } from '@/features/review/ReviewView';

export const metadata: Metadata = { title: 'Weekly review' };

export default function ReviewPage() {
  return <ReviewView />;
}
