'use client';

// Draft autosave (screen 08): 800 ms after the last change. The first save calls lot.createDraft
// (once material + form + quantity exist) and replaces the URL with /app/lots/<id>/edit; later saves
// call lot.updateDraft with the row version. One save at a time; a change during a save queues one
// more. `flush()` saves now and resolves with the saved lot (submit, save-and-close).
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { v7 as uuidv7 } from 'uuid';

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

  // One Idempotency-Key per payload: a retry of the same save reuses it, a new payload gets a new one.
  const attempt = useRef<{ sig: string; key: string } | null>(null);
  const keyFor = (sig: string) => {
    if (attempt.current?.sig !== sig) attempt.current = { sig, key: uuidv7() };
    return attempt.current.key;
  };

  const saveNow = useCallback(async (): Promise<SavedLot | null> => {
    // Several callers can wait on one save (debounce + Submit): re-check after every wait, so only
    // one request is ever in flight and a second create can't happen.
    while (inFlight.current) await inFlight.current;
    const v = latest.current;
    const snapshot = JSON.stringify(v);
    if (snapshot === lastSaved.current && lot.current) return lot.current;
    if (!lot.current && !canCreate(v)) return null;
    const current = lot.current;
    const key = keyFor(`${current?.id ?? 'new'}|${String(current?.rowVersion ?? 0)}|${snapshot}`);
    // Assigned right below; the finally block runs after it is set.
    let run: Promise<SavedLot | null> | null = null;
    run = (async () => {
      setState('saving');
      setError(null);
      try {
        const { data, receipt } = current
          ? await apiCommand('lot.updateDraft', toUpdateInput(v, current.id, current.rowVersion), {
              idempotencyKey: key,
            })
          : await apiCommand('lot.createDraft', toCreateInput(v), { idempotencyKey: key });
        commandBus.emit({ name: current ? 'lot.updateDraft' : 'lot.createDraft', receipt });
        const saved: SavedLot = { id: data.id, rowVersion: data.rowVersion, dto: data };
        lot.current = saved;
        attempt.current = null;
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
        if (inFlight.current === run) inFlight.current = null;
      }
    })();
    inFlight.current = run;
    return run;
    // keyFor only touches a ref.
  }, [qc, onCreated]);

  /** Resolves once no save is running (discard waits for a create that is still in flight). */
  const settle = useCallback(async (): Promise<SavedLot | null> => {
    while (inFlight.current) await inFlight.current;
    return lot.current;
  }, []);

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

  return { state, savedAt, error, lot: savedLot, flush: saveNow, settle };
}
