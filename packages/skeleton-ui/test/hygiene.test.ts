// @vitest-environment node
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * UI hygiene (design-token steering rule 1, determinism steering, and
 * accessibility steering rule 2):
 *  - components (everything under src/ except the tokens module) must not
 *    hard-code colors, font sizes, or outline:none;
 *  - no ambient randomness or time in UI logic that affects rendering
 *    determinism (playback timers are allowed: they only advance the
 *    displayed tick of an already-settled, deterministic run).
 */

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...listSourceFiles(full));
    } else if (entry.endsWith('.ts') || entry.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out.sort();
}

describe('ui hygiene', () => {
  const srcDir = fileURLToPath(new URL('../src', import.meta.url));

  it('component code contains no hard-coded colors (tokens only)', () => {
    const files = listSourceFiles(srcDir).filter((f) => !f.endsWith('tokens.ts'));
    expect(files.length).toBeGreaterThan(0);
    const offenders: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      for (const pattern of [/#[0-9a-fA-F]{3,8}\b/, /\brgb\(/i, /\bhsl\(/i]) {
        if (pattern.test(content)) offenders.push(`${file} matches ${pattern}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('component code contains no hard-coded font sizes or radii', () => {
    const files = listSourceFiles(srcDir).filter((f) => !f.endsWith('tokens.ts'));
    const offenders: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      for (const pattern of [/font-?[Ss]ize\s*[:=]/, /border-?[Rr]adius\s*[:=]/]) {
        if (pattern.test(content)) offenders.push(`${file} matches ${pattern}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('never suppresses focus outlines without replacement', () => {
    const files = listSourceFiles(srcDir);
    const offenders: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      if (/outline:\s*none/.test(content) || /outline:\s*'none'/.test(content)) {
        offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('src/ contains no ambient randomness or time', () => {
    const files = listSourceFiles(srcDir);
    const BANNED = [/\bMath\.random\b/, /\bDate\.now\b/, /\bperformance\.now\b/, /\bnew Date\b/];
    const offenders: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      for (const pattern of BANNED) {
        if (pattern.test(content)) offenders.push(`${file} matches ${pattern}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('the tokens module is the only place raw color values appear', () => {
    const tokens = readFileSync(join(srcDir, 'tokens.ts'), 'utf8');
    // the token values themselves are defined here (source of truth)
    expect(tokens).toContain('#0f2a43');
    expect(tokens).toContain('#e8641c');
    expect(tokens).toContain('#0f7d7a');
  });

  it('tokens match .kiro/steering/design-tokens.md exactly', () => {
    const tokens = readFileSync(join(srcDir, 'tokens.ts'), 'utf8');
    const expected: Record<string, string> = {
      bg: '#0f2a43',
      gridLine: '#1d4066',
      surface: '#f5efe2',
      surfaceMuted: '#e7ddc8',
      ink: '#14202b',
      inkMuted: '#4a5a68',
      line: '#14202b',
      ok: '#2e7d4f',
      warn: '#b97a0f',
      fail: '#b3352b',
      accentCascade: '#e8641c',
      accentLifeline: '#0f7d7a',
      focusRing: '#ffb020',
      radius: '10px',
      spaceUnit: '8px',
    };
    for (const [key, value] of Object.entries(expected)) {
      expect(tokens).toContain(`${key}: '${value}'`);
    }
  });
});
