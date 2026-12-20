'use client';

// Profile preferences (theme, locale, voice, tour step).
import { useCommand, type Invalidation } from '@/lib/api/hooks';

import type { CommandName } from '@/lib/api/registry';

export const profileInvalidations = {
  'profile.update': ['me'],
} as const satisfies Partial<Record<CommandName, Invalidation>>;

export const useProfileUpdate = () =>
  useCommand('profile.update', profileInvalidations['profile.update']);
