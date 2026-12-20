// A tiny typed event emitter (no dependency) for the api / command buses.
export function createEmitter<Events extends Record<string, unknown>>() {
  const listeners = new Map<keyof Events, Set<(payload: never) => void>>();
  return {
    on<K extends keyof Events>(event: K, fn: (payload: Events[K]) => void): () => void {
      let set = listeners.get(event);
      if (!set) {
        set = new Set();
        listeners.set(event, set);
      }
      set.add(fn);
      return () => {
        set.delete(fn);
      };
    },
    emit<K extends keyof Events>(event: K, payload: Events[K]): void {
      for (const fn of [...(listeners.get(event) ?? [])]) (fn as (p: Events[K]) => void)(payload);
    },
  };
}
