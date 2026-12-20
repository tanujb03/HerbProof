'use client';

// Offline (screen 31 motion notes): a banner while the browser is offline; "Back online." briefly after.
import { useTranslations } from 'next-intl';
import { useEffect, useState, useSyncExternalStore } from 'react';

const subscribe = (cb: () => void) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
};

export function OfflineBanner() {
  const t = useTranslations('states.offline');
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  const [wasOffline, setWasOffline] = useState(false);
  const [showBack, setShowBack] = useState(false);

  if (!online && !wasOffline) setWasOffline(true);
  if (online && wasOffline && !showBack) {
    setWasOffline(false);
    setShowBack(true);
  }
  useEffect(() => {
    if (!showBack) return;
    const id = setTimeout(() => {
      setShowBack(false);
    }, 2500);
    return () => {
      clearTimeout(id);
    };
  }, [showBack]);

  if (online && !showBack) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        online
          ? 'border-b border-ok-border bg-ok-bg px-[24px] py-[6px] text-text-xs text-ok-fg'
          : 'border-b border-warn-border bg-warn-bg px-[24px] py-[6px] text-text-xs text-warn-fg'
      }
    >
      {online ? t('back') : t('title')}
    </div>
  );
}
