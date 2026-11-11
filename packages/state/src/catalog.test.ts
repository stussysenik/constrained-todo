import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MACHINE_CATALOG } from './catalog';
import { collectEventTypes, collectStatePaths, MACHINE_REGISTRY, type MachineKey } from './registry';

const registryKeys = Object.keys(MACHINE_REGISTRY) as MachineKey[];

describe('machine catalog', () => {
  it('documents every registered machine, and no extras', () => {
    expect(MACHINE_CATALOG.map((entry) => entry.id).sort()).toEqual([...registryKeys].sort());
  });

  it.each(registryKeys)('%s: declared states match the implementation', (key) => {
    const machine = MACHINE_REGISTRY[key];
    const doc = MACHINE_CATALOG.find((entry) => entry.id === key);
    expect(doc).toBeDefined();
    const declared = doc?.states ?? [];
    expect([...declared].sort()).toEqual(collectStatePaths(machine));
  });

  it.each(registryKeys)('%s: declared events match the implementation', (key) => {
    const machine = MACHINE_REGISTRY[key];
    const doc = MACHINE_CATALOG.find((entry) => entry.id === key);
    const declared = doc?.events ?? [];
    expect([...declared].sort()).toEqual(collectEventTypes(machine));
  });

  it('generated documentation is current', () => {
    const target = resolve(process.cwd(), 'docs/state-machines.md');
    const markdown = renderDocs();

    if (process.env.UPDATE_DOCS === '1' || !existsSync(target)) {
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, markdown, 'utf8');
    }

    expect(readFileSync(target, 'utf8')).toBe(markdown);
  });
});

function renderDocs(): string {
  const sections = MACHINE_CATALOG.map((doc) => {
    const machine = MACHINE_REGISTRY[doc.id];
    const states = collectStatePaths(machine);
    const events = collectEventTypes(machine);
    return [
      `## ${doc.id} — ${doc.title}`,
      '',
      doc.summary,
      '',
      `**Replaces:** ${doc.replaced}`,
      '',
      `**States:** ${states.map((state) => `\`${state}\``).join(', ')}`,
      '',
      `**Events:** ${events.map((event) => `\`${event}\``).join(', ')}`,
      '',
      '**Guarantees**',
      '',
      ...doc.guarantees.map((guarantee) => `- ${guarantee}`),
      '',
      `Tests: \`packages/state/src/machines.test.ts\` (${doc.id}).`,
      '',
    ].join('\n');
  });

  return [
    '# State machines',
    '',
    '<!-- Generated from the machine catalog by `npm run docs:machines`. Do not edit by hand. -->',
    '',
    'These are the implicit state machines that were hidden in the product, made explicit.',
    'The catalog (`packages/state/src/catalog.ts`) is the contract shared by the UI, the tests',
    'and any agent inspecting the app.',
    '',
    ...sections,
  ].join('\n');
}
