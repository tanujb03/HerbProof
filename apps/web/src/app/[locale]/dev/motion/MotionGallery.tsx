'use client';

// Dev-only gallery (P56b): one live demo per catalogue entry (DS §5.3), with fixture copy (not product
// copy). The page renders it twice, in a light and a dark column, inside one <MotionPreference>.
import { Search } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import { DispositionAllocator } from '@/components/domain/DispositionAllocator';
import { MassBalanceBar, type BalanceLine } from '@/components/domain/MassBalanceBar';
import { SpecimenChip } from '@/components/domain/SpecimenChip';
import { StatusBadge } from '@/components/domain/StatusBadge';
import {
  Achievement,
  ActivationRing,
  CATALOGUE,
  DrawPath,
  DrawTick,
  Dwell,
  ErrorMessage,
  FocusIn,
  GhostCursor,
  LeaderLine,
  LinkWipe,
  Magnetic,
  MagneticLabel,
  MagnifierLens,
  NumberRoll,
  PreviewCrossfade,
  Pulse,
  RingFlash,
  RouteTransition,
  SaveReadout,
  Scramble,
  ShakeOnError,
  SkeletonSwap,
  pathDrawDoneMs,
  revealTheme,
  rowHoverClass,
  setSoundEnabled,
  showAchievement,
  soundClick,
  useResinWipe,
  useSoundEnabled,
  type SaveState,
  SignatureStroke,
  VerdictStamp,
} from '@/components/motion';
import { PageHeader } from '@/components/shell/PageHeader';
import { Button } from '@/components/ui/button';
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { applyTheme } from '@/lib/theme/useTheme';

function Demo({
  id,
  children,
  onReplay,
}: {
  id: string;
  children: ReactNode;
  onReplay?: () => void;
}) {
  const e = CATALOGUE.find((c) => c.id === id);
  if (!e) throw new Error(`unknown catalogue id ${id}`);
  return (
    <section
      id={`mi-${id.slice(3)}`}
      data-mi={id}
      className="flex min-h-[168px] flex-col gap-[12px] rounded-md border border-border bg-bg-card p-[16px] shadow-1"
    >
      <header className="flex items-start justify-between gap-[8px]">
        <div className="min-w-0">
          <p className="font-mono text-text-2xs uppercase tracking-[0.08em] text-fg-muted">
            {e.id} · {e.surface}
          </p>
          <h3 className="text-text-md font-semibold text-fg">{e.name}</h3>
          <p className="font-mono text-text-2xs text-fg-muted">
            {e.primitive} · reduced: {e.reduced}
          </p>
        </div>
        {onReplay && (
          <Button size="sm" variant="secondary" onClick={onReplay}>
            Replay
          </Button>
        )}
      </header>
      <div className="flex flex-1 flex-wrap items-center gap-[12px]">{children}</div>
    </section>
  );
}

const useReplay = () => {
  const [n, setN] = useState(0);
  return [
    n,
    () => {
      setN((v) => v + 1);
    },
  ] as const;
};

const BALANCED: BalanceLine[] = [
  { g: 78_000n, kind: 'output' },
  { g: 14_000n, kind: 'loss', category: 'MOISTURE' },
  { g: 6_000n, kind: 'loss', category: 'DUST' },
  { g: 2_000n, kind: 'sample' },
];
const UNDER: BalanceLine[] = [
  { g: 70_000n, kind: 'output' },
  { g: 14_000n, kind: 'loss', category: 'MOISTURE' },
  { g: 2_000n, kind: 'sample' },
];

const ROWS = [
  { code: 'COL-2026-000101', material: 'Ashwagandha root', qty: '120.000' },
  { code: 'AGG-2026-000044', material: 'Ashwagandha root', qty: '240.000' },
  { code: 'PWD-2026-000123', material: 'Ashwagandha powder', qty: '179.500' },
];

export function MotionGallery() {
  const [codeFlip, setCodeFlip] = useState(false);
  const [rollFlip, setRollFlip] = useState(false);
  const [focusKey, replayFocus] = useReplay();
  const [selected, setSelected] = useState<string | null>(ROWS[0]?.code ?? null);
  const [status, setStatus] = useState<'ACTIVE' | 'QUARANTINED'>('ACTIVE');
  const [balanced, setBalanced] = useState(false);
  const [disp, setDisp] = useState({ accept: 0n, quarantine: 0n, reject: 0n });
  const [reason, setReason] = useState('Moisture within limit; release.');
  const [save, setSave] = useState<SaveState>('idle');
  const [tickKey, replayTick] = useReplay();
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [routeKey, replayRoute] = useReplay();
  const [achKey, replayAch] = useReplay();
  const [pathKey, replayPath] = useReplay();
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [clicks, setClicks] = useState(0);
  const cursorArea = useRef<HTMLDivElement>(null);
  const [orb, setOrb] = useState(true);
  const [stampRun, setStampRun] = useState(0);
  const [loading, setLoading] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [leaderKey, replayLeader] = useReplay();
  const sound = useSoundEnabled();
  const wipe = useResinWipe();

  const nextSave = () => {
    setSave((s) =>
      s === 'idle' ? 'saving' : s === 'saving' ? 'saved' : s === 'saved' ? 'error' : 'saving',
    );
  };

  const moveCursor = () => {
    const r = cursorArea.current?.getBoundingClientRect();
    if (!r) return;
    const spots = [
      { x: r.left + 24, y: r.top + 24 },
      { x: r.right - 48, y: r.top + 40 },
      { x: r.left + r.width / 2, y: r.bottom - 32 },
    ];
    setCursor((c) => {
      const i = c ? (spots.findIndex((s) => s.x === c.x && s.y === c.y) + 1) % spots.length : 0;
      return spots[i] ?? null;
    });
  };

  return (
    <div className="grid gap-[12px] md:grid-cols-2">
      <Demo
        id="MI-01"
        onReplay={() => {
          setCodeFlip((v) => !v);
        }}
      >
        <span className="font-mono text-text-md text-fg">
          <Scramble text={codeFlip ? 'PWD-2026-000124' : 'PWD-2026-000123'} />
        </span>
        <span className="rounded-sm border border-border px-[6px] font-mono text-text-2xs uppercase text-fg-muted">
          <Scramble text="HUD · hover me" trigger="hover" />
        </span>
      </Demo>

      <Demo
        id="MI-02"
        onReplay={() => {
          setRollFlip((v) => !v);
        }}
      >
        <span className="font-mono text-text-num-lg text-fg">
          <NumberRoll value={rollFlip ? '182.250' : '179.500'} />
        </span>
        <span className="font-mono text-text-sm text-fg-muted">kg</span>
      </Demo>

      <Demo id="MI-03" onReplay={replayFocus}>
        <div key={focusKey} className="flex flex-col gap-[4px]">
          <FocusIn
            variant="show"
            text="Every lot, every gram, on the record."
            className="font-display text-text-lg text-fg"
          />
          <FocusIn variant="app" text="Lots" className="text-text-xl font-semibold text-fg" />
        </div>
      </Demo>

      <Demo id="MI-04">
        <LinkWipe href="#mi-04" className="text-text-base text-fg">
          View lineage
        </LinkWipe>
      </Demo>

      <Demo id="MI-05">
        <Magnetic>
          <Button variant="accent" size="lg">
            <MagneticLabel>Try the sandbox</MagneticLabel>
          </Button>
        </Magnetic>
      </Demo>

      <Demo id="MI-06">
        <Button variant="accent" arrow>
          Start the tour
        </Button>
      </Demo>

      <Demo id="MI-07">
        <Button>Submit lot</Button>
        <Button variant="secondary">Save draft</Button>
      </Demo>

      <Demo id="MI-08">
        <Input aria-label="Focus me" placeholder="Tab here" className="w-[160px]" />
        <Button variant="ghost">Then here</Button>
      </Demo>

      <Demo id="MI-09">
        <div className="grid w-full grid-cols-[1fr_140px] gap-[12px]">
          <table className="w-full text-left text-text-sm">
            <tbody>
              {ROWS.map((r) => (
                <tr
                  key={r.code}
                  data-selected={selected === r.code}
                  className={`${rowHoverClass} cursor-pointer border-b border-divider`}
                  onClick={() => {
                    setSelected(r.code);
                  }}
                >
                  <td className="py-[8px] pl-[10px] font-mono text-text-xs">{r.code}</td>
                  <td className="tnum py-[8px] text-right font-mono text-text-xs">{r.qty}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="rounded-sm border border-border p-[8px]">
            <PreviewCrossfade id={selected}>
              <p className="font-mono text-text-2xs text-fg-muted">{selected}</p>
              <p className="text-text-xs text-fg">
                {ROWS.find((r) => r.code === selected)?.material}
              </p>
            </PreviewCrossfade>
          </div>
        </div>
      </Demo>

      <Demo id="MI-10">
        <SpecimenChip code="PWD-2026-000123" href="#mi-10" />
        <SpecimenChip code="COL-2026-000101" href="#mi-10" alert="UNDER_INVESTIGATION" />
      </Demo>

      <Demo
        id="MI-11"
        onReplay={() => {
          setStatus((s) => (s === 'ACTIVE' ? 'QUARANTINED' : 'ACTIVE'));
        }}
      >
        <StatusBadge kind="lot" value={status} />
      </Demo>

      <Demo
        id="MI-12"
        onReplay={() => {
          setBalanced((b) => !b);
        }}
      >
        <MassBalanceBar inG={100_000n} outputs={balanced ? BALANCED : UNDER} />
      </Demo>

      <Demo id="MI-13">
        <div className="w-full">
          <p className="mb-[8px] font-mono text-text-2xs text-fg-muted">
            Type 10 in ACCEPT: REMAINING rolls to 0.000 and Decide pulses.
          </p>
          <DispositionAllocator
            underReviewG={10_000n}
            value={disp}
            onChange={setDisp}
            reason={reason}
            onReasonChange={setReason}
            onDecide={() => undefined}
          />
        </div>
      </Demo>

      <Demo id="MI-14" onReplay={nextSave}>
        <SaveReadout
          state={save}
          savingLabel="SAVING…"
          savedLabel="SAVED · 10:42"
          failedLabel="NOT SAVED · RETRY"
          onRetry={() => {
            setSave('saving');
          }}
        />
        <span className="font-mono text-text-2xs text-fg-muted">state: {save}</span>
      </Demo>

      <Demo id="MI-15" onReplay={replayTick}>
        <label className="flex items-center gap-[6px] text-text-sm text-fg">
          Quantity <DrawTick key={tickKey} />
        </label>
      </Demo>

      <Demo
        id="MI-16"
        onReplay={() => {
          setFieldError((e) => (e ? null : 'Enter a quantity above 0.'));
        }}
      >
        <div className="flex flex-col gap-[4px]">
          <ShakeOnError error={fieldError}>
            <Input
              aria-label="Quantity"
              aria-invalid={fieldError ? true : undefined}
              defaultValue="0"
            />
          </ShakeOnError>
          <ErrorMessage>{fieldError}</ErrorMessage>
        </div>
      </Demo>

      <Demo id="MI-17">
        <Tabs defaultValue="lineage" className="w-full">
          <TabsList>
            <TabsTrigger value="lineage">Lineage</TabsTrigger>
            <TabsTrigger value="lab" count={3}>
              Lab results
            </TabsTrigger>
            <TabsTrigger value="events">Events</TabsTrigger>
          </TabsList>
          <TabsContent value="lineage">Two inputs, one output.</TabsContent>
          <TabsContent value="lab">3 parameters reported.</TabsContent>
          <TabsContent value="events">Received · 14 DEC 2026 · 10:42</TabsContent>
        </Tabs>
      </Demo>

      <Demo id="MI-18" onReplay={replayRoute}>
        <RouteTransition key={routeKey}>
          <PageHeader kicker="LOTS · 42" title="Lots" description="Everything you hold." />
        </RouteTransition>
      </Demo>

      <Demo id="MI-19">
        <Button
          variant="secondary"
          onClick={() => {
            void wipe(() => undefined);
          }}
        >
          Run the wipe
        </Button>
      </Demo>

      <Demo id="MI-20">
        <Button
          variant="secondary"
          onClick={() => {
            toast.success('Lot received', { description: 'PWD-2026-000123 · 179.500 kg' });
          }}
        >
          Show a toast
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            toast.error('Transfer refused', { description: 'E_QTY_EXCEEDS_AVAILABLE' });
          }}
        >
          Error toast
        </Button>
      </Demo>

      <Demo id="MI-21" onReplay={replayAch}>
        <Achievement key={achKey} title="First trace" body="Field to capsule in one view." />
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            showAchievement('First trace', 'Field to capsule in one view.');
          }}
        >
          As a toast
        </Button>
      </Demo>

      <Demo id="MI-22">
        <div className="flex items-center gap-[16px]">
          {Array.from({ length: 5 }, (_, i) => (
            <span key={i} className="relative inline-flex size-[8px]">
              <Pulse className="absolute inset-0 rounded-pill bg-saffron" />
            </span>
          ))}
        </div>
      </Demo>

      <Demo id="MI-23" onReplay={replayPath}>
        <div key={pathKey} className="flex items-center gap-[8px]">
          <svg width="220" height="48" aria-hidden className="text-saffron">
            {[
              'M8 24 C 40 24, 40 8, 72 8',
              'M72 8 C 104 8, 104 24, 140 24',
              'M140 24 C 172 24, 172 40, 210 40',
            ].map((d, i) => (
              <DrawPath key={d} d={d} index={i} stroke="currentColor" strokeWidth={2} />
            ))}
          </svg>
          <RingFlash edgeCount={3}>
            <SpecimenChip code="CAP-2026-000007" href={null} alert="RECALLED" />
          </RingFlash>
          <span className="sr-only">Path completes in {pathDrawDoneMs(3)} ms</span>
        </div>
      </Demo>

      <Demo id="MI-24" onReplay={moveCursor}>
        <div
          ref={cursorArea}
          className="relative h-[96px] w-full rounded-sm border border-dashed border-border"
        >
          <span className="absolute bottom-[8px] left-[8px] font-mono text-text-2xs text-fg-muted">
            Replay moves the cursor; it clicks on arrival.
          </span>
        </div>
        <GhostCursor
          to={cursor}
          name="Copilot"
          clickKey={clicks}
          onArrive={() => {
            setClicks((c) => c + 1);
          }}
        />
      </Demo>

      <Demo
        id="MI-25"
        onReplay={() => {
          setOrb((v) => !v);
        }}
      >
        <ActivationRing active={orb}>
          <span className="inline-flex size-[44px] items-center justify-center rounded-pill bg-fg text-bg-canvas">
            AI
          </span>
        </ActivationRing>
        <span className="font-mono text-text-2xs text-fg-muted">{orb ? 'listening' : 'idle'}</span>
      </Demo>

      <Demo
        id="MI-26"
        onReplay={() => {
          setLoading(true);
          setTimeout(() => {
            setLoading(false);
          }, 1200);
        }}
      >
        <SkeletonSwap
          loading={loading}
          className="w-full"
          skeleton={
            <div className="flex flex-col gap-[8px]">
              <Skeleton className="h-[16px] w-3/4" />
              <Skeleton className="h-[16px] w-1/2" />
            </div>
          }
        >
          <div className="flex flex-col gap-[8px] text-text-sm text-fg">
            <span className="h-[16px] leading-[16px]">PWD-2026-000123 · 179.500 kg</span>
            <span className="h-[16px] leading-[16px] text-fg-muted">Prakriti Botanicals</span>
          </div>
        </SkeletonSwap>
      </Demo>

      <Demo id="MI-27">
        <Button
          variant="secondary"
          icon={<Search />}
          onClick={() => {
            setPaletteOpen(true);
          }}
        >
          Open the palette
        </Button>
        <CommandDialog
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          title="Command palette"
          description="Demo"
        >
          <CommandInput placeholder="Type a command" />
          <CommandList>
            <CommandGroup heading="Navigate">
              <CommandItem>My Work</CommandItem>
              <CommandItem>Lots</CommandItem>
              <CommandItem>Transfers</CommandItem>
              <CommandItem>Lab orders</CommandItem>
            </CommandGroup>
          </CommandList>
        </CommandDialog>
      </Demo>

      <Demo id="MI-28" onReplay={replayLeader}>
        <LeaderLine key={leaderKey} label="Moisture 8.2%" />
      </Demo>

      <Demo id="MI-29">
        <div className="synthetic-stripes relative h-[120px] w-full overflow-hidden rounded-sm border border-border">
          <MagnifierLens size={72} />
        </div>
      </Demo>

      <Demo id="MI-30">
        <Button
          size="sm"
          variant={sound ? 'primary' : 'secondary'}
          onClick={() => {
            setSoundEnabled(!sound);
          }}
        >
          Sound {sound ? 'on' : 'off'}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            soundClick('open');
          }}
        >
          Click (open)
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            soundClick('close');
          }}
        >
          Click (close)
        </Button>
      </Demo>

      <Demo id="MI-31">
        <span className="font-mono text-text-2xs text-fg-muted">Stay still for 6 s.</span>
        <Dwell>
          <span className="font-hand text-text-md text-fg">a tiny root sketch grows here</span>
        </Dwell>
      </Demo>

      <Demo id="MI-32">
        <Button
          variant="secondary"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
            revealTheme(
              () => {
                applyTheme(next);
              },
              {
                origin: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
                reduced: e.currentTarget.closest('[data-motion="reduce"]') !== null,
              },
            );
          }}
        >
          Switch the page theme
        </Button>
      </Demo>

      <Demo
        id="MI-33"
        onReplay={() => {
          setStampRun((v) => v + 1);
        }}
      >
        <div key={stampRun} className="flex flex-wrap items-center gap-[16px] text-fg">
          <SignatureStroke play={stampRun > 0} />
          <VerdictStamp verdict="SIGNED" label="Signed" play={stampRun > 0} />
          <VerdictStamp verdict="RELEASED" label="Released" play={stampRun > 0} />
          <VerdictStamp verdict="REJECTED" label="Rejected" play={stampRun > 0} />
          <VerdictStamp verdict="RECALLED" label="Recalled" play={stampRun > 0} />
        </div>
      </Demo>
    </div>
  );
}
