'use client';

// Follow-the-lot tour host (screen 00b): sandbox users only. `user.tourStep` holds progress — 0–8 is
// the active step, 9 means finished or skipped, null means not started (starts at 0). Next unlocks
// when the step's real command succeeds (command bus). Steps are registered in TOUR_STEPS (P85).
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useProfileUpdate } from '@/features/profile/hooks';
import { commandBus } from '@/lib/commandBus';

import { TourCoachMark } from './TourCoachMark';

import type { CommandName } from '@/lib/api/registry';

export interface TourStep {
  id: string;
  /** CSS selector of the control to highlight, e.g. `[data-tour="lot-submit"]`. */
  anchor: string;
  title: string;
  hint: string;
  /** The command whose success unlocks Next. */
  waitFor: CommandName;
}

/** Filled in P85 (nine steps mirroring Story mode). */
export const TOUR_STEPS: TourStep[] = [];
export const TOUR_DONE = 9;

interface TourApi {
  restart: () => void;
}
const Ctx = createContext<TourApi>({ restart: () => undefined });
export const useTour = () => useContext(Ctx);

export function TourHostView({
  steps,
  stepIndex,
  onPersist,
}: {
  steps: readonly TourStep[];
  stepIndex: number;
  onPersist: (next: number) => void;
}) {
  const step = steps[stepIndex];
  const [doneFor, setDoneFor] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (!step) return;
    return commandBus.on((e) => {
      if (e.name === step.waitFor) setDoneFor(step.id);
    });
  }, [step]);

  useEffect(() => {
    if (!step) return;
    // The anchor may mount after navigation; look for it each frame until found.
    let frame = 0;
    const find = () => {
      const el = document.querySelector<HTMLElement>(step.anchor);
      if (el) setAnchor(el);
      else frame = requestAnimationFrame(find);
    };
    find();
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [step]);

  if (!step || !anchor) return null;
  const last = stepIndex === steps.length - 1;
  return (
    <TourCoachMark
      anchor={anchor}
      step={stepIndex + 1}
      total={steps.length}
      title={step.title}
      hint={step.hint}
      canNext={doneFor === step.id}
      onBack={
        stepIndex > 0
          ? () => {
              onPersist(stepIndex - 1);
            }
          : undefined
      }
      onNext={() => {
        onPersist(last ? TOUR_DONE : stepIndex + 1);
      }}
      onSkip={() => {
        onPersist(TOUR_DONE);
      }}
    />
  );
}

export function TourHost({
  enabled,
  tourStep,
  children,
}: {
  enabled: boolean;
  tourStep: number | null;
  children: ReactNode;
}) {
  const profile = useProfileUpdate();
  const [local, setLocal] = useState<number | null>(null);
  const stepIndex = local ?? tourStep ?? 0;
  const { mutate } = profile;

  const persist = useCallback(
    (next: number) => {
      setLocal(next);
      mutate({ tourStep: next });
    },
    [mutate],
  );
  const api = useMemo(
    () => ({
      restart: () => {
        persist(0);
      },
    }),
    [persist],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      {enabled && stepIndex < TOUR_DONE && (
        <TourHostView steps={TOUR_STEPS} stepIndex={stepIndex} onPersist={persist} />
      )}
    </Ctx.Provider>
  );
}
