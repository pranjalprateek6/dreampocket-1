import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GOAL_TONES } from '../../shared/constants';

/*
 * Measures the colour tokens against WCAG 2.2.
 *   Text            4.5:1   Success Criterion 1.4.3
 *   Controls, bars  3:1     Success Criterion 1.4.11
 */
const css = readFileSync('src/styles/tokens.css', 'utf8');

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) throw new Error(`${selector} is not in tokens.css`);
  const block = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map(([, name, hex]) => [name, hex]));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const SURFACES = ['ground', 'surface', 'raised'];
/** [foreground, the backgrounds it is used on] */
const TEXT: [string, string[]][] = [
  ['ink', [...SURFACES, 'button', 'button-hover']],
  ['muted', SURFACES],
  ['accent-ink', SURFACES],
  ['warn', SURFACES],
  ['danger', SURFACES],
  ['on-accent', ['accent', 'accent-hover']],
  ['on-danger', ['danger-solid']],
];
/** The accent fill is not here: on white it is told apart by its label, which the pairs above cover. */
const SHAPES: [string, string[]][] = [
  ['field-line', ['ground', 'surface']],
  ['accent-bar', SURFACES],
  ['accent-ink', SURFACES],
];
const pairs = (list: [string, string[]][]) => list.flatMap(([fg, bgs]) => bgs.map((bg): [string, string] => [fg, bg]));

describe.each([['dark', ":root,\n[data-theme='dark']"], ['light', "[data-theme='light']"]])('%s theme', (_theme, selector) => {
  const t = tokens(selector);
  it.each(pairs(TEXT))('%s text is readable on %s', (fg, bg) => {
    expect(contrast(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(4.5);
  });
  it.each(pairs(SHAPES))('%s stands out from %s', (fg, bg) => {
    expect(contrast(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(3);
  });
});

describe.each([...GOAL_TONES, 'ink'])('%s field', (tone) => {
  const t = tokens(`[data-tone='${tone}']`);
  it.each(pairs([['tone-ink', ['tone', 'tone-tint']], ['tone-muted', ['tone', 'tone-tint']]]))('%s text is readable on %s', (fg, bg) => {
    expect(contrast(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(4.5);
  });
});

it('the measuring stick itself is right', () => {
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
  expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
});
