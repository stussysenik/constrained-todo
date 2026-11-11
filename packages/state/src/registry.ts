import type { AnyStateMachine } from 'xstate';
import { appMachine } from './app';
import { captureMachine } from './capture';
import { insightsMachine } from './insights';
import { onboardingMachine } from './onboarding';
import { taskRowMachine } from './task-row';
import { tasksMachine } from './tasks';
import { transferMachine } from './transfer';
import { undoMachine } from './undo';

/**
 * Every machine in the product, keyed by a stable id. This registry is the
 * single entry point for the docs generator, the catalog drift test and the
 * in-app inspector — three consumers that would otherwise drift apart.
 */
export const MACHINE_REGISTRY = {
  app: appMachine,
  capture: captureMachine,
  taskRow: taskRowMachine,
  undo: undoMachine,
  insights: insightsMachine,
  tasks: tasksMachine,
  onboarding: onboardingMachine,
  transfer: transferMachine,
} satisfies Record<string, AnyStateMachine>;

export type MachineKey = keyof typeof MACHINE_REGISTRY;

export function collectStatePaths(machine: AnyStateMachine): string[] {
  const paths: string[] = [];
  const walk = (states: Record<string, unknown> | undefined, prefix: string) => {
    if (!states) return;
    for (const [name, config] of Object.entries(states)) {
      const path = prefix ? `${prefix}.${name}` : name;
      paths.push(path);
      const nested = (config as { states?: Record<string, unknown> }).states;
      walk(nested, path);
    }
  };
  walk((machine.config as { states?: Record<string, unknown> }).states, '');
  return paths.sort();
}

export function collectEventTypes(machine: AnyStateMachine): string[] {
  const events = new Set<string>();
  const walk = (states: Record<string, unknown> | undefined) => {
    if (!states) return;
    for (const config of Object.values(states)) {
      const node = config as {
        on?: Record<string, unknown>;
        states?: Record<string, unknown>;
      };
      for (const key of Object.keys(node.on ?? {})) events.add(key);
      walk(node.states);
    }
  };
  const root = machine.config as { on?: Record<string, unknown>; states?: Record<string, unknown> };
  for (const key of Object.keys(root.on ?? {})) events.add(key);
  walk(root.states);
  return [...events].sort();
}
