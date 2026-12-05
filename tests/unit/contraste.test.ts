import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Accessibilité : les couleurs du texte doivent rester lisibles (norme WCAG, niveau AA : rapport 4,5 minimum).

const css = readFileSync(new URL('../../src/ui/styles.css', import.meta.url), 'utf-8');

function variables(bloc: string): Record<string, string> {
  const resultat: Record<string, string> = {};
  for (const trouve of bloc.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    resultat[trouve[1]!] = trouve[2]!;
  }
  return resultat;
}

function bloc(debut: string): string {
  const i = css.indexOf(debut);
  expect(i, `bloc CSS introuvable : ${debut}`).toBeGreaterThanOrEqual(0);
  return css.slice(i, css.indexOf('}', i));
}

function luminance(hex: string): number {
  const canaux = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = canaux.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rapport(a: string, b: string): number {
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (clair + 0.05) / (sombre + 0.05);
}

const PAIRES: Array<[string, string]> = [
  ['texte', 'fond'],
  ['texte', 'surface'],
  ['texte-doux', 'fond'],
  ['texte-doux', 'surface'],
  ['accent', 'surface'],
  ['accent', 'fond'],
  ['sur-accent', 'accent'],
  ['info-texte', 'info-fond'],
  ['attention-texte', 'attention-fond'],
  ['danger-texte', 'danger-fond'],
  ['succes-texte', 'succes-fond'],
  ['demo-texte', 'demo-fond'],
  ['fond', 'danger-texte'],
];

const THEMES: Array<[string, string]> = [
  ['clair', ':root {'],
  ['sombre (choisi)', ":root[data-theme='sombre'] {"],
  ['sombre (automatique)', ":root:not([data-theme='clair']):not([data-theme='sombre']) {"],
];

describe('contrastes des couleurs (WCAG AA)', () => {
  for (const [nom, debut] of THEMES) {
    it(`thème ${nom} : tous les textes sont assez contrastés`, () => {
      const v = variables(bloc(debut));
      for (const [a, b] of PAIRES) {
        expect(v[a], `variable --${a} absente`).toBeDefined();
        expect(v[b], `variable --${b} absente`).toBeDefined();
        const valeur = rapport(v[a]!, v[b]!);
        expect(valeur, `--${a} sur --${b} : ${valeur.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it('le thème sombre automatique est identique au thème sombre choisi', () => {
    expect(variables(bloc(THEMES[2]![1]))).toEqual(variables(bloc(THEMES[1]![1])));
  });
});

// Palette du cahier des charges (§14) : les couleurs de référence doivent être respectées exactement.
describe('palette du cahier des charges (§14)', () => {
  it('mode sombre : fond #151820, cartes #242832, accent vert citron #C4F75B, texte blanc, secondaire #C4C8D0', () => {
    for (const debut of [THEMES[1]![1], THEMES[2]![1]]) {
      const v = variables(bloc(debut));
      expect(v['fond']).toBe('#151820');
      expect(v['surface']).toBe('#242832');
      expect(v['accent']).toBe('#c4f75b');
      expect(v['texte']).toBe('#ffffff');
      expect(v['texte-doux']).toBe('#c4c8d0');
    }
  });

  it('mode clair : fond #F5F7F9, cartes blanches, vert foncé #277548, texte sombre', () => {
    const v = variables(bloc(THEMES[0]![1]));
    expect(v['fond']).toBe('#f5f7f9');
    expect(v['surface']).toBe('#ffffff');
    expect(v['accent']).toBe('#277548');
    expect(rapport(v['texte']!, v['fond']!)).toBeGreaterThan(10);
  });
});
