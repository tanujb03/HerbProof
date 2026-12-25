'use client';

// Records (screens 25–27). Notifications `/app/notifications`: rows with a dot coloured by kind,
// title 13/500, the record code, and the age; unread rows on the investigation tint; "Mark all read";
// opening a row marks it read. Copilot log `/app/copilot`: the per-task steps arrive with the Copilot
// (P81); until then an empty state that says confirmation tokens are never shown. Audit
// `/app/audit` (ORG_ADMIN): filters Actor · Command · Via (APP / COPILOT / SYSTEM) · date range;
// table Time · Actor · Command · Entity · Via; a row expands to its before/after JSON. Rows appear
// at once (records are evidence, not show). Export CSV of the rows loaded, then a drawn tick (MI-15).
import { ChevronDown, ChevronRight, Download } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Fragment, useState } from 'react';

import { FormField } from '@/components/domain/FormField';
import { DrawTick } from '@/components/motion/DrawTick';
import { PageHeader } from '@/components/shell/PageHeader';
import { EmptyState } from '@/components/states/EmptyState';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { TableSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useMembers } from '@/features/org/hooks';
import { useApiInfinite } from '@/lib/api/hooks';
import { formatAge, formatStamp } from '@/lib/format/date';
import { useRouter } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { MANIFEST } from '@herbproof/shared';

import { impactCsv } from '../lineage/recallPath';

import { DOT, codeOf, familyOf, linkOf } from './format';
import { useNotificationCommand } from './hooks';

import type { Queries } from '@/lib/api/registry';
import type { AuditEventDTO } from '@herbproof/shared';

type NotificationDTO = Queries['notification.list']['output']['items'][number];

// ── Notifications ──

export function NotificationsPage() {
  const t = useTranslations('records.notifications');
  const tTypes = useTranslations('shell.notifications');
  const tShell = useTranslations('shell');
  const tTable = useTranslations('dataTable');
  const router = useRouter();
  const q = useApiInfinite('notification.list', { limit: 25 });
  const rows = q.items;
  const unread = (q.data?.pages[0] as { unread?: number } | undefined)?.unread ?? 0;
  const markAll = useNotificationCommand('notification.markAllRead');
  const markRead = useNotificationCommand('notification.markRead');

  const title = (n: NotificationDTO) => {
    const key = `types.${n.type}`;
    const code = codeOf(n.payload);
    // Types are open-ended (a new kind may arrive before its label).
    const tr = tTypes as unknown as (k: string, v: { code: string }) => string;
    return tTypes.has(key as never) ? tr(key, { code }) : tTypes('types.other', { code });
  };
  const subtitle = (n: NotificationDTO) =>
    [n.payload.reason, n.payload.orgName, n.payload.from]
      .filter((v): v is string => typeof v === 'string')
      .join(' · ');

  return (
    <>
      <PageHeader
        kicker={tShell('nav.groups.records')}
        title={t('title')}
        description={t('description')}
        actions={
          <Button
            variant="secondary"
            disabled={unread === 0}
            loading={markAll.isPending}
            onClick={() => {
              markAll.mutate({}, { onSuccess: () => notify.success(t('marked')) });
            }}
          >
            {t('markAllRead')}
          </Button>
        }
      />
      <QueryBoundary query={q} skeleton={<TableSkeleton rows={8} widths={['70%', '20%']} />}>
        {rows.length === 0 ? (
          <EmptyState sketch="empty-leaf" title={t('empty')} />
        ) : (
          <div className="overflow-hidden rounded-md border border-border bg-bg-card">
            <ul aria-label={t('title')}>
              {rows.map((n) => {
                const link = linkOf(n.payload);
                const sub = subtitle(n);
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      data-read={n.read}
                      onClick={() => {
                        if (!n.read) markRead.mutate({ notificationIds: [n.id] });
                        if (link) router.push(link);
                      }}
                      className={cn(
                        'flex w-full items-start gap-[10px] border-b border-divider px-[16px] py-[12px] text-left hover:bg-bg-hover',
                        !n.read && 'bg-inv-bg',
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'mt-[6px] size-[8px] shrink-0 rounded-pill',
                          DOT[familyOf(n.type)],
                        )}
                      />
                      <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
                        <span className="text-[13px] font-medium leading-[18px] text-fg">
                          {title(n)}
                          {!n.read && <span className="sr-only"> · {t('unread')}</span>}
                        </span>
                        {sub && <span className="truncate text-text-xs text-fg-muted">{sub}</span>}
                      </span>
                      <span className="tnum shrink-0 font-mono text-[11px] text-fg-muted">
                        {formatAge(n.createdAt)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {q.hasNextPage && (
              <Button
                variant="ghost"
                className="w-full rounded-none"
                loading={q.isFetchingNextPage}
                onClick={() => void q.fetchNextPage()}
              >
                {tTable('loadMore')}
              </Button>
            )}
          </div>
        )}
      </QueryBoundary>
    </>
  );
}

// ── Copilot log ──

export function CopilotLogPage() {
  const t = useTranslations('records.copilotLog');
  const tShell = useTranslations('shell');
  return (
    <>
      <PageHeader
        kicker={tShell('nav.groups.records')}
        title={t('title')}
        description={t('description')}
      />
      <EmptyState sketch="empty-leaf" title={t('empty')} body={t('soon')} />
      <p className="mt-[12px] text-center font-mono text-[11px] text-fg-muted">
        {t('tokenHidden')}
      </p>
    </>
  );
}

// ── Audit ──

/** The record's human code when the event carries one (e.g. LOT · PWD-01B), else the id's tail. */
export function entityCode(r: Pick<AuditEventDTO, 'after' | 'before' | 'entityId'>): string {
  for (const v of [r.after, r.before]) {
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      for (const k of ['code', 'lotCode', 'review', 'childLotCode'])
        if (typeof o[k] === 'string') return o[k];
    }
  }
  return r.entityId.slice(-12);
}

const COMMANDS = MANIFEST.commands.map((c) => c.name).sort();
const VIA = ['UI', 'COPILOT', 'SYSTEM'] as const;
const ALL = '__all';

export function AuditPage() {
  const t = useTranslations('records.audit');
  const tShell = useTranslations('shell');
  const tTable = useTranslations('dataTable');
  const members = useMembers();
  const [actorId, setActorId] = useState(ALL);
  const [command, setCommand] = useState('');
  const [via, setVia] = useState<string>(ALL);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  // Sandbox housekeeping (role switches, story checkpoints) is hidden unless asked for (10a).
  const [showSandbox, setShowSandbox] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [exported, setExported] = useState(false);
  const validCommand = COMMANDS.includes(command.trim()) ? command.trim() : undefined;
  const q = useApiInfinite('audit.list', {
    limit: 50,
    ...(actorId !== ALL && { actorId }),
    ...(validCommand && { command: validCommand }),
    ...(via !== ALL && { via: via as (typeof VIA)[number] }),
    ...(from && { from }),
    ...(to && { to }),
    ...(showSandbox && { includeSandbox: true }),
  });
  const rows = q.items as AuditEventDTO[];
  const viaLabel = (v: string) => t(`via.${v as (typeof VIA)[number]}`);

  const exportCsv = () => {
    const csv = impactCsv(
      [
        t('columns.time'),
        t('columns.actor'),
        t('columns.command'),
        t('columns.entity'),
        t('columns.via'),
      ],
      rows.map((r) => [
        r.at,
        r.actor?.name ?? t('system'),
        r.command,
        `${r.entityType} ${r.entityId}`,
        viaLabel(r.via),
      ]),
    );
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'audit.csv';
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    notify.success(t('exported', { n: String(rows.length) }));
  };

  return (
    <>
      <PageHeader
        kicker={tShell('nav.groups.records')}
        title={t('title')}
        description={t('description')}
        actions={
          <Button
            variant="secondary"
            icon={exported ? <DrawTick /> : <Download aria-hidden />}
            disabled={rows.length === 0}
            onClick={exportCsv}
          >
            {t('export')}
          </Button>
        }
      />
      <div className="mb-[16px] grid gap-[12px] rounded-md border border-border bg-bg-card p-[14px] sm:grid-cols-2 xl:grid-cols-[1.2fr_1.4fr_1fr_1fr_1fr_auto] xl:items-end">
        <FormField label={t('filters.actor')}>
          {(a11y) => (
            <Select value={actorId} onValueChange={setActorId}>
              <SelectTrigger {...a11y} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t('filters.anyone')}</SelectItem>
                {(members.data?.items ?? []).map((m) => (
                  <SelectItem key={m.userId} value={m.userId}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
        <FormField label={t('filters.command')}>
          {(a11y) => (
            <>
              <Input
                {...a11y}
                list="audit-commands"
                className="font-mono"
                placeholder={t('filters.commandHint')}
                value={command}
                onChange={(e) => {
                  setCommand(e.target.value);
                }}
              />
              <datalist id="audit-commands">
                {COMMANDS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </>
          )}
        </FormField>
        <FormField label={t('filters.via')}>
          {(a11y) => (
            <Select value={via} onValueChange={setVia}>
              <SelectTrigger {...a11y} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t('filters.all')}</SelectItem>
                {VIA.map((v) => (
                  <SelectItem key={v} value={v}>
                    {viaLabel(v)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
        <FormField label={t('filters.from')}>
          {(a11y) => (
            <Input
              {...a11y}
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
              }}
            />
          )}
        </FormField>
        <FormField label={t('filters.to')}>
          {(a11y) => (
            <Input
              {...a11y}
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
              }}
            />
          )}
        </FormField>
        <Button
          variant="ghost"
          onClick={() => {
            setActorId(ALL);
            setCommand('');
            setVia(ALL);
            setFrom('');
            setTo('');
            setShowSandbox(false);
          }}
        >
          {t('filters.clear')}
        </Button>
        <label className="flex min-h-[36px] cursor-pointer items-center gap-[10px] text-text-sm text-fg sm:col-span-2 xl:col-span-6">
          <Switch checked={showSandbox} onCheckedChange={setShowSandbox} />
          <span>
            {t('filters.showSandbox')}
            <span className="ml-[8px] text-text-xs text-fg-muted">
              {t('filters.showSandboxHint')}
            </span>
          </span>
        </label>
      </div>
      <QueryBoundary
        query={q}
        skeleton={<TableSkeleton rows={10} widths={['160px', '20%', '25%', '30%', '90px']} />}
      >
        {rows.length === 0 ? (
          <EmptyState sketch="empty-leaf" title={t('empty')} />
        ) : (
          <div className="overflow-x-auto rounded-md border border-border bg-bg-card">
            <table className="w-full min-w-[720px] border-collapse text-left text-text-sm">
              <caption className="sr-only">{t('title')}</caption>
              <thead>
                <tr className="h-[36px] bg-bg-subtle font-mono text-text-2xs uppercase tracking-[0.08em] text-fg-muted">
                  <th scope="col" className="w-[28px]" />
                  <th scope="col" className="px-[10px] font-normal">
                    {t('columns.time')}
                  </th>
                  <th scope="col" className="px-[10px] font-normal">
                    {t('columns.actor')}
                  </th>
                  <th scope="col" className="px-[10px] font-normal">
                    {t('columns.command')}
                  </th>
                  <th scope="col" className="px-[10px] font-normal">
                    {t('columns.entity')}
                  </th>
                  <th scope="col" className="px-[10px] font-normal">
                    {t('columns.via')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const expanded = open === r.id;
                  return (
                    <Fragment key={r.id}>
                      <tr className="h-[40px] border-t border-divider">
                        <td className="pl-[6px]">
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-expanded={expanded}
                            aria-label={t('expand', { id: r.id })}
                            onClick={() => {
                              setOpen(expanded ? null : r.id);
                            }}
                          >
                            {expanded ? <ChevronDown aria-hidden /> : <ChevronRight aria-hidden />}
                          </Button>
                        </td>
                        <td className="tnum whitespace-nowrap px-[10px] font-mono text-[12px] text-fg">
                          {formatStamp(r.at)}
                        </td>
                        <td className="px-[10px] text-fg">{r.actor?.name ?? t('system')}</td>
                        <td className="px-[10px] font-mono text-[12px] text-fg">{r.command}</td>
                        <td className="px-[10px] font-mono text-[11px] text-fg-muted">
                          {r.entityType} · {entityCode(r)}
                        </td>
                        <td className="px-[10px] font-mono text-[11px] text-fg-muted">
                          {viaLabel(r.via)}
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="border-t border-divider bg-bg-canvas">
                          <td />
                          <td colSpan={5} className="px-[10px] py-[10px]">
                            <div className="grid gap-[10px] md:grid-cols-2">
                              {(['before', 'after'] as const).map((k) => (
                                <div key={k} className="min-w-0">
                                  <p className="mb-[4px] font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
                                    {t(k)}
                                  </p>
                                  <pre className="max-h-[260px] overflow-auto rounded-sm border border-border bg-bg-card p-[8px] font-mono text-[11px] leading-[16px] text-fg">
                                    {r[k] === null ? '—' : JSON.stringify(r[k], null, 2)}
                                  </pre>
                                </div>
                              ))}
                            </div>
                            {r.requestId && (
                              <p className="mt-[6px] font-mono text-[11px] text-fg-faint">
                                {t('request', { id: r.requestId })}
                              </p>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {q.hasNextPage && (
              <Button
                variant="ghost"
                className="w-full rounded-none"
                loading={q.isFetchingNextPage}
                onClick={() => void q.fetchNextPage()}
              >
                {tTable('loadMore')}
              </Button>
            )}
          </div>
        )}
      </QueryBoundary>
    </>
  );
}
