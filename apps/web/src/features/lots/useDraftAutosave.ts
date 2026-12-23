'use client';

// Draft autosave (screen 08): 800 ms after the last change. The first save calls lot.createDraft
// (once material + form + quantity exist) and replaces the URL with /app/lots/<id>/edit; later saves
// call lot.updateDraft with the row version. One save at a time; a change during a save queues one
// more. `flush()` saves now and resolves with the saved lot (submit, save-and-close).
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import { apiCommand, type ApiError } from '@/lib/api/client';
import { commandBus } from '@/lib/commandBus';

import { canCreate, toCreateInput, toUpdateInput, type DraftValues } from './draft';

import type { SaveState } from '@/components/motion/SaveReadout';
import type { LotDTO } from '@herbproof/shared';

export const AUTOSAVE_MS = 800;

export interface SavedLot {
  id: string;
  rowVersion: number;
  dto: LotDTO;
}

export function useDraftAutosave(
  values: DraftValues,
  initial: SavedLot | null,
  onCreated: (lot: SavedLot) => void,
) {
  const qc = useQueryClient();
  // A loaded draft starts as saved, at its last update.
  const [state, setState] = useState<SaveState>(initial ? 'saved' : 'idle');
  const [savedAt, setSavedAt] = useState<string | null>(initial?.dto.updatedAt ?? null);
  const [error, setError] = useState<ApiError | null>(null);
  const lot = useRef<SavedLot | null>(initial);
  const latest = useRef(values);
  const lastSaved = useRef<string>(JSON.stringify(values));
  const inFlight = useRef<Promise<SavedLot | null> | null>(null);
  const [savedLot, setSavedLot] = useState<SavedLot | null>(initial);

  useEffect(() => {
    latest.current = values;
  }, [values]);

  const saveNow = useCallback(async (): Promise<SavedLot | null> => {
    if (inFlight.current) await inFlight.current;
    const v = latest.current;
    const snapshot = JSON.stringify(v);
    if (snapshot === lastSaved.current && lot.current) return lot.current;
    if (!lot.current && !canCreate(v)) return null;
    const run = (async () => {
      setState('saving');
      setError(null);
      try {
        const current = lot.current;
        const { data, receipt } = current
          ? await apiCommand('lot.updateDraft', toUpdateInput(v, current.id, current.rowVersion), {
              idempotencyKey: crypto.randomUUID(),
            })
          : await apiCommand('lot.createDraft', toCreateInput(v), {
              idempotencyKey: crypto.randomUUID(),
            });
        commandBus.emit({ name: current ? 'lot.updateDraft' : 'lot.createDraft', receipt });
        const saved: SavedLot = { id: data.id, rowVersion: data.rowVersion, dto: data };
        lot.current = saved;
        setSavedLot(saved);
        lastSaved.current = snapshot;
        setSavedAt(data.updatedAt);
        setState('saved');
        void qc.invalidateQueries({ queryKey: ['lot.list'] });
        if (!current) onCreated(saved);
        return saved;
      } catch (e) {
        setError(e as ApiError);
        setState('error');
        return null;
      } finally {
        inFlight.current = null;
      }
    })();
    inFlight.current = run;
    return run;
  }, [qc, onCreated]);

  // Debounced autosave on every change.
  useEffect(() => {
    if (JSON.stringify(values) === lastSaved.current) return;
    const id = setTimeout(() => {
      void saveNow();
    }, AUTOSAVE_MS);
    return () => {
      clearTimeout(id);
    };
  }, [values, saveNow]);

  return { state, savedAt, error, lot: savedLot, flush: saveNow };
}
