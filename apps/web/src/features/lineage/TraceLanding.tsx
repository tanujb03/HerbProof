'use client';

// /app/trace without a code (the nav item): enter a lot code, or pick one of your lots under
// investigation or recalled. Each opens /app/trace/[code].
import { Waypoints } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FormField } from '@/components/domain/FormField';
import { SpecimenChip } from '@/components/domain/SpecimenChip';
import { StatusBadge } from '@/components/domain/StatusBadge';
import { PageHeader } from '@/components/shell/PageHeader';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useApiQuery } from '@/lib/api/hooks';
import { useRouter } from '@/lib/i18n/navigation';

const traceHref = (code: string) => `/app/trace/${encodeURIComponent(code)}`;

export function TraceLanding() {
  const t = useTranslations('trace');
  const tShell = useTranslations('shell');
  const router = useRouter();
  const { ready } = useActiveMembership();
  const [code, setCode] = useState('');
  const flagged = useApiQuery(
    'lot.list',
    { alert: 'UNDER_INVESTIGATION', limit: 20 },
    { enabled: ready },
  );
  const recalled = useApiQuery('lot.list', { alert: 'RECALLED', limit: 20 }, { enabled: ready });
  const lots = [...(flagged.data?.items ?? []), ...(recalled.data?.items ?? [])];

  return (
    <>
      <PageHeader
        kicker={tShell('kicker.quality')}
        title={t('title')}
        description={t('landing.description')}
      />
      <div className="grid items-start gap-[16px] lg:grid-cols-2">
        <Card>
          <form
            className="flex items-end gap-[8px]"
            onSubmit={(e) => {
              e.preventDefault();
              const c = code.trim().toUpperCase();
              if (c) router.push(traceHref(c));
            }}
          >
            <FormField className="flex-1" label={t('landing.codeLabel')}>
              {(a11y) => (
                <Input
                  {...a11y}
                  value={code}
                  placeholder="LOT-2026-000123"
                  className="font-mono"
                  onChange={(e) => {
                    setCode(e.target.value);
                  }}
                />
              )}
            </FormField>
            <Button type="submit" icon={<Waypoints aria-hidden />} disabled={code.trim() === ''}>
              {t('landing.go')}
            </Button>
          </form>
        </Card>
        <Card>
          <CardHeader title={t('landing.flagged')} />
          {lots.length === 0 ? (
            <p className="text-text-sm text-fg-muted">{t('landing.empty')}</p>
          ) : (
            <ul className="flex flex-col gap-[8px]">
              {lots.map((l) =>
                l.code ? (
                  <li key={l.id} className="flex items-center justify-between gap-[10px]">
                    <SpecimenChip
                      code={l.code}
                      alert={l.alert === 'NONE' ? null : l.alert}
                      href={traceHref(l.code)}
                    />
                    {l.alert !== 'NONE' && <StatusBadge kind="alert" value={l.alert} />}
                  </li>
                ) : null,
              )}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
