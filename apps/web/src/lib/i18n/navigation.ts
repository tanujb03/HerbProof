// Locale-aware Link / router (next-intl): `/app/lots/X` stays `/hi/app/lots/X` under Hindi.
import { createNavigation } from 'next-intl/navigation';

import { routing } from './config';

export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
