// Typed next-intl: keys and locales are checked at compile time against en.json.
import type { Locale } from './lib/i18n/config';
import type en from './messages/en.json';

declare global {
  type Messages = typeof en;
}

declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: Messages;
  }
}
