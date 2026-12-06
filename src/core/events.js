/**
 * Lightweight event bus for engine -> UI notifications and decoupled logging.
 */

export function createEventBus() {
  const listeners = new Map();

  return {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
      return () => listeners.get(event)?.delete(fn);
    },
    emit(event, payload) {
      const set = listeners.get(event);
      if (set) {
        for (const fn of set) fn(payload);
      }
      const any = listeners.get('*');
      if (any) {
        for (const fn of any) fn(event, payload);
      }
    },
    clear() {
      listeners.clear();
    }
  };
}
