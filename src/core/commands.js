/**
 * Single Command Dispatcher: both player UI and AI agents act through commands.
 * Guarantees fair rules, uniform validation, replay logging, and headless testing.
 */

export function createCommandRegistry() {
  const handlers = new Map();

  return {
    register(type, handler) {
      handlers.set(type, handler);
    },
    has(type) {
      return handlers.has(type);
    },
    listTypes() {
      return [...handlers.keys()];
    },
    dispatch(state, command, ctx) {
      const handler = handlers.get(command.type);
      if (!handler) {
        return { ok: false, error: `Unknown command: ${command.type}` };
      }
      const res = handler(state, command, ctx) || { ok: true };
      if (res.ok && state.commandLog && command.record !== false) {
        state.commandLog.push({
          day: state.day,
          type: command.type,
          actor: command.actor,
          payload: command
        });
        if (state.commandLog.length > 500) {
          state.commandLog.shift();
        }
      }
      return res;
    }
  };
}
