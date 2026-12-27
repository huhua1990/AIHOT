import type { SceneRuntime } from "./context.ts";

function normalizeHost(hostHeader: string): string {
  const trimmed = hostHeader.trim().toLowerCase();
  if (!trimmed) return "";
  // Strip IPv6 brackets or :port suffix
  if (trimmed.startsWith("[")) {
    const end = trimmed.indexOf("]");
    return end >= 0 ? trimmed.slice(0, end + 1) : trimmed;
  }
  const colonIdx = trimmed.indexOf(":");
  return colonIdx >= 0 ? trimmed.slice(0, colonIdx) : trimmed;
}

/** In-memory registry mapping sceneId and HTTP Host domains to live SceneRuntime snapshots. */
export class SceneRegistry {
  private readonly scenes = new Map<string, SceneRuntime>();
  private readonly domains = new Map<string, string>();

  register(runtime: SceneRuntime): void {
    const prev = this.scenes.get(runtime.sceneId);
    if (prev) {
      const prevDomain = normalizeHost(prev.domain);
      if (prevDomain && this.domains.get(prevDomain) === runtime.sceneId) {
        this.domains.delete(prevDomain);
      }
    }
    this.scenes.set(runtime.sceneId, runtime);
    const domain = normalizeHost(runtime.domain);
    if (domain) {
      this.domains.set(domain, runtime.sceneId);
    }
  }

  unregister(sceneId: string): boolean {
    const prev = this.scenes.get(sceneId);
    if (!prev) return false;
    const prevDomain = normalizeHost(prev.domain);
    if (prevDomain && this.domains.get(prevDomain) === sceneId) {
      this.domains.delete(prevDomain);
    }
    return this.scenes.delete(sceneId);
  }

  get(sceneId: string): SceneRuntime | undefined {
    return this.scenes.get(sceneId);
  }

  resolveByHost(hostHeader: string | undefined): SceneRuntime | undefined {
    if (!hostHeader) return undefined;
    const host = normalizeHost(hostHeader);
    if (!host) return undefined;
    const sceneId = this.domains.get(host);
    return sceneId ? this.scenes.get(sceneId) : undefined;
  }

  list(): SceneRuntime[] {
    return [...this.scenes.values()];
  }

  listActiveWorkers(): SceneRuntime[] {
    return [...this.scenes.values()].filter((s) => s.workerEnabled);
  }

  get size(): number {
    return this.scenes.size;
  }
}

export const sceneRegistry = new SceneRegistry();
