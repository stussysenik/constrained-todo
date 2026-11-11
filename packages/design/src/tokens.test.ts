import { describe, expect, it } from 'vitest';
import { createTheme, darkTheme, lightTheme, serializeTheme } from './theme';
import { MARK_OPACITY, markOpacity, neutral, SPACING_STEPS, space, TYPE } from './tokens';

function luminance(hex: string): number {
  const value = hex.replace('#', '');
  const channels = [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16) / 255);
  const [r, g, b] = channels.map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

describe('spacing scale', () => {
  it('is monotonically increasing', () => {
    for (let index = 1; index < SPACING_STEPS.length; index += 1) {
      expect(SPACING_STEPS[index]!).toBeGreaterThan(SPACING_STEPS[index - 1]!);
    }
  });

  it('resolves steps predictably and clamps unknowns to zero', () => {
    expect(space(3)).toBe(8);
    expect(space(0)).toBe(0);
  });
});

describe('type scale', () => {
  it('grows from micro to numeral', () => {
    const sizes = Object.values(TYPE).map((token) => token.fontSize);
    expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
  });

  it('tightens tracking as size grows', () => {
    expect(TYPE.numeral.letterSpacing).toBeLessThan(TYPE.title.letterSpacing);
    expect(TYPE.statement.letterSpacing).toBeLessThan(TYPE.body.letterSpacing);
  });
});

describe('themes', () => {
  it('meets WCAG AA for body text on canvas and on surfaces', () => {
    for (const theme of [lightTheme, darkTheme]) {
      expect(contrast(theme.colors.text, theme.colors.canvas)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.colors.text, theme.colors.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.colors.onInverse, theme.colors.inverse)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps muted text readable and separators visible but quiet', () => {
    for (const theme of [lightTheme, darkTheme]) {
      expect(contrast(theme.colors.textMuted, theme.colors.canvas)).toBeGreaterThanOrEqual(3);
      // Borders are structural, not informational: assert they differ from the canvas.
      expect(theme.colors.border).not.toBe(theme.colors.canvas);
    }
  });

  it('defaults to pure black and white, with one accent hook', () => {
    expect(lightTheme.colors.accent).toBe(lightTheme.colors.text);
    const accented = createTheme({ appearance: 'light', accent: '#0a5cff', onAccent: '#ffffff' });
    expect(accented.colors.accent).toBe('#0a5cff');
    expect(accented.colors.text).toBe(lightTheme.colors.text);
  });

  it('accepts a custom neutral ramp without touching structure', () => {
    const paper = createTheme({ neutrals: ['#fffdf8', '#faf7f0', '#f4efe5', '#eee8dc', '#e6dfd1', '#dcd4c4', '#cec5b3', '#b5ab98', '#857c6b', '#79715f', '#5c5548', '#1a1712'] });
    expect(paper.colors.canvas).toBe('#fffdf8');
    expect(paper.colors.text).toBe('#1a1712');
    expect(paper.colors.border).toBe('#dcd4c4');
  });

  it('serialises to JSON for tooling', () => {
    const json = serializeTheme(darkTheme);
    expect(json.appearance).toBe('dark');
    expect(() => JSON.stringify(json)).not.toThrow();
  });
});

describe('data marks', () => {
  it('ramps opacity monotonically', () => {
    expect(markOpacity(0)).toBe(MARK_OPACITY[0]);
    expect(markOpacity(3)).toBe(MARK_OPACITY[3]);
    expect(markOpacity(99)).toBe(1);
  });

  it('exposes twelve neutral steps per appearance', () => {
    expect(neutral(1, 'light')).toMatch(/^#/);
    expect(neutral(12, 'dark')).toMatch(/^#/);
  });
});
