/**
 * Free OpenRouter models Daylo is allowed to use, in fallback order.
 * Shared by the settings UI and the `/api/assistant` route so the two can never drift apart.
 */
export const FREE_MODELS = [
  { id: 'minimax/minimax-m3.1-flash:free', label: 'MiniMax M3.1 Flash · fastest' },
  { id: 'nvidia/nemotron-3.5-lightning:free', label: 'Nemotron 3.5 Lightning' },
  { id: 'google/gemma-4-26b-a4b-it:free', label: 'Gemma 4 26B' },
  { id: 'google/gemma-4-31b-it:free', label: 'Gemma 4 31B' },
  { id: 'nvidia/nemotron-3.5-super-vl:free', label: 'Nemotron 3.5 Super VL' },
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', label: 'Nemotron 3 Ultra · reasoning' },
] as const;

export type FreeModelId = (typeof FREE_MODELS)[number]['id'];

export const DEFAULT_MODEL: FreeModelId = FREE_MODELS[0].id;

const FREE_MODEL_IDS = new Set<string>(FREE_MODELS.map((model) => model.id));

export function isFreeModel(id: unknown): id is FreeModelId {
  return typeof id === 'string' && FREE_MODEL_IDS.has(id);
}

export function modelLabel(id: string): string {
  return FREE_MODELS.find((model) => model.id === id)?.label ?? id;
}
