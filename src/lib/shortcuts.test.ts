/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { SHORTCUTS } from './shortcuts';

const readmeModules = import.meta.glob('../../README.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const readme = Object.values(readmeModules)[0] ?? '';

describe('SHORTCUTS', () => {
  it('lists every shortcut in the README table', () => {
    const rows = readme.split('\n').filter((line) => line.trim().startsWith('|'));
    for (const def of SHORTCUTS) {
      const found = rows.some((row) => row.includes(`\`${def.keys}\``));
      expect(found, `README is missing shortcut ${def.keys}`).toBe(true);
    }
  });

  it('has unique keys', () => {
    const keys = SHORTCUTS.map((s) => s.keys);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
