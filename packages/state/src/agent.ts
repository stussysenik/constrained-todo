import { getAgentCatalog } from './catalog';
import type { MachineKey } from './registry';

/**
 * The AX surface.
 *
 * Agents need two things: the static contract (which states and events exist)
 * and the live state of the running app. The catalog covers the first; this
 * bridge covers the second. Values are projected by the caller so that live
 * ports and callbacks never leak into an agent-readable payload.
 */

export interface AgentMachineRecord {
  readonly state: string;
  readonly depth: number;
  readonly updatedAt: number;
  readonly detail?: Readonly<Record<string, string | number | boolean | null>>;
}

export interface AgentSessionSnapshot {
  readonly schemaVersion: 1;
  readonly capturedAt: string;
  readonly machines: Readonly<Partial<Record<MachineKey, AgentMachineRecord>>>;
}

export type AgentListener = (snapshot: AgentSessionSnapshot) => void;

export function normalizeStateValue(value: unknown): { state: string; depth: number } {
  if (typeof value === 'string') return { state: value, depth: 0 };
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    const first = entries[0];
    if (first) {
      const inner = normalizeStateValue(first[1]);
      return { state: `${first[0]}.${inner.state}`, depth: inner.depth + 1 };
    }
  }
  return { state: 'unknown', depth: 0 };
}

export class AgentBridge {
  private readonly records = new Map<MachineKey, AgentMachineRecord>();
  private readonly listeners = new Set<AgentListener>();

  publish(
    id: MachineKey,
    value: unknown,
    detail?: AgentMachineRecord['detail'],
    now: number = Date.now(),
  ): void {
    const normalized = normalizeStateValue(value);
    this.records.set(id, { ...normalized, updatedAt: now, ...(detail ? { detail } : {}) });
    this.emit();
  }

  clear(id: MachineKey): void {
    this.records.delete(id);
    this.emit();
  }

  /** Full, JSON-safe session state. This is what an agent endpoint returns. */
  getSessionState(now: number = Date.now()): AgentSessionSnapshot {
    return {
      schemaVersion: 1,
      capturedAt: new Date(now).toISOString(),
      machines: Object.fromEntries(this.records),
    };
  }

  /** The static contract plus the live snapshot, ready to hand to an agent. */
  getAgentView(now: number = Date.now()): { catalog: ReturnType<typeof getAgentCatalog>; session: AgentSessionSnapshot } {
    return { catalog: getAgentCatalog(), session: this.getSessionState(now) };
  }

  subscribe(listener: AgentListener): () => void {
    this.listeners.add(listener);
    listener(this.getSessionState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snapshot = this.getSessionState();
    for (const listener of this.listeners) listener(snapshot);
  }
}
