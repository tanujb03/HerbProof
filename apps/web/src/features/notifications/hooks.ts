'use client';

// Notifications (SDD §12.11).
import { useApiQuery, useCommand, type Invalidation } from '@/lib/api/hooks';

import type { CommandName, Queries } from '@/lib/api/registry';

export const notificationInvalidations = {
  'notification.markRead': ['notification.list'],
  'notification.markAllRead': ['notification.list'],
} as const satisfies Partial<Record<CommandName, Invalidation>>;

export const useNotifications = (input: Queries['notification.list']['input']) =>
  useApiQuery('notification.list', input);
export const useMyWork = () => useApiQuery('mywork.queue', {});
export const useNotificationCommand = <N extends keyof typeof notificationInvalidations>(name: N) =>
  useCommand(name, notificationInvalidations[name]);
