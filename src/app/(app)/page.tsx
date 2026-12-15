import { Suspense } from 'react';
import { TodayView } from '@/features/today/TodayView';

export default function TodayPage() {
  return (
    <Suspense>
      <TodayView />
    </Suspense>
  );
}
