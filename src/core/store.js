/**
 * World state container with subscriber notifications.
 */

export function createStore(initialState = null) {
  let state = initialState;
  const subs = new Set();

  return {
    getState() {
      return state;
    },
    setState(next) {
      state = next;
      this.notify();
    },
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    notify() {
      for (const fn of subs) fn(state);
    }
  };
}
