export const SITE = {
  name: 'Daylo',
  title: 'Daylo — a calm planner for your day',
  description:
    'Plan your day, focus on what matters and take a breath. Tasks, focus, meditation and habits, private on your device.',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
} as const;
