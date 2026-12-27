// Browser- and Node-safe dynamic tenant proxy helper (zero `node:` imports).
// On the server, @aihot/backend/tenant/context registers `globalThis[Symbol.for("aihot.scene.getStore")]`
// backed by AsyncLocalStorage. In the browser, falls back to `globalThis.__AIHOT_SCENE__` if present.

const STORE_KEY = Symbol.for("aihot.scene.getStore");

export function getActiveScene(): Record<string, any> | undefined {
  const getter = (globalThis as Record<symbol, (() => Record<string, any> | undefined) | undefined>)[STORE_KEY];
  if (getter) {
    const ctx = getter();
    if (ctx) return ctx;
  }
  const injected = (globalThis as { __AIHOT_SCENE__?: Record<string, any> }).__AIHOT_SCENE__;
  return injected && typeof injected === "object" ? injected : undefined;
}

export function scopedProxy<T extends object>(
  selector: (ctx: Record<string, any>) => T | undefined,
  fallback: T,
): T {
  const resolve = (): T => {
    const ctx = getActiveScene();
    if (ctx) {
      const picked = selector(ctx);
      if (picked !== undefined && picked !== null) return picked;
    }
    return fallback;
  };

  return new Proxy(fallback, {
    get(_target, prop) {
      const real = resolve();
      const value = Reflect.get(real, prop, real);
      return typeof value === "function" ? value.bind(real) : value;
    },
    has(_target, prop) {
      return prop in resolve();
    },
    ownKeys() {
      return Reflect.ownKeys(resolve());
    },
    getOwnPropertyDescriptor(_target, prop) {
      const desc = Reflect.getOwnPropertyDescriptor(resolve(), prop);
      if (desc && !desc.configurable) {
        return { ...desc, configurable: true };
      }
      return desc;
    },
    getPrototypeOf() {
      return Object.getPrototypeOf(resolve());
    },
  });
}
