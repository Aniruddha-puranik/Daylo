import type { Metadata } from 'next';
import { MeditationView } from '@/features/meditate/MeditationView';
import { findMeditation, MEDITATIONS } from '@/lib/meditation';

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return MEDITATIONS.map((meditation) => ({ id: meditation.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const meditation = findMeditation(id);
  return { title: meditation ? meditation.title : 'Meditate', description: meditation?.blurb };
}

export default async function MeditationPage({ params }: Props) {
  const { id } = await params;
  return <MeditationView id={id} />;
}
