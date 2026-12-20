// API health events (P54): `apiCold` when the API is asleep (Render free tier) and `apiWarm` on the
// next good response. The shell's waking state (P56) listens.
import { createEmitter } from '@/lib/emitter';

export const apiEvents = createEmitter<{
  apiCold: { status: number | null };
  apiWarm: undefined;
}>();
