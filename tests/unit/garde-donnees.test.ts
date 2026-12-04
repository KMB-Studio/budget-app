import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  analyserChemin,
  analyserContenu,
  estFichierTexte,
  ibanValide,
  luhnValide,
} from '../../scripts/lib/garde-donnees.mjs';

// Les « vrais-faux » exemples sont assemblés morceau par morceau : ce fichier de test
// ne doit pas lui-même ressembler à une donnée personnelle (le contrôle le lirait).
const IBAN_EXEMPLE = ['FR76', '3000', '6000', '0112', '3456', '7890', '189'].join('');
const CARTE_EXEMPLE = ['4111', '1111', '1111', '1111'].join('');

describe('contrôle des données personnelles : noms de fichiers', () => {
  it('refuse les exports et sauvegardes', () => {
    for (const nom of ['releve.csv', 'budget.xlsx', 'budget-reel-2026-12-04.kombien', 'banque.ofx', 'releve.pdf', 'base.sqlite']) {
      expect(analyserChemin(nom).length, nom).toBeGreaterThan(0);
    }
  });

  it('refuse les photos, sauf les icônes de l\'application', () => {
    expect(analyserChemin('tests/fixtures/ticket.jpg').length).toBeGreaterThan(0);
    expect(analyserChemin('docs/ticket.heic').length).toBeGreaterThan(0);
    expect(analyserChemin('docs/capture.png').length).toBeGreaterThan(0);
    expect(analyserChemin('src/logo.svg').length).toBeGreaterThan(0);
    expect(analyserChemin('public/icons/icon-192.png')).toEqual([]);
    expect(analyserChemin('public/icons/icon.svg')).toEqual([]);
  });

  it('refuse les fichiers de secrets', () => {
    expect(analyserChemin('.env').length).toBeGreaterThan(0);
    expect(analyserChemin('.env.production').length).toBeGreaterThan(0);
    expect(analyserChemin('cle.pem').length).toBeGreaterThan(0);
  });

  it('accepte le code et la documentation', () => {
    for (const nom of ['src/app.tsx', 'README.md', 'package.json', 'docs/decisions.md', 'tests/fixtures/espace-synthetique.json']) {
      expect(analyserChemin(nom), nom).toEqual([]);
    }
  });
});

describe('contrôle des données personnelles : contenu', () => {
  it('reconnaît un IBAN valide mais pas un nombre quelconque', () => {
    expect(ibanValide(IBAN_EXEMPLE)).toBe(true);
    expect(ibanValide('FR7630006000011234567890188')).toBe(false); // clé de contrôle fausse
    expect(analyserContenu('notes.md', `mon compte : ${IBAN_EXEMPLE}`).join()).toContain('IBAN');
    expect(analyserContenu('notes.md', 'version FR12 de la page')).toEqual([]);
  });

  it('reconnaît un numéro de carte valide', () => {
    expect(luhnValide(CARTE_EXEMPLE)).toBe(true);
    expect(luhnValide('1234567890123456')).toBe(false);
    expect(luhnValide('0000000000000000')).toBe(false);
    expect(analyserContenu('notes.md', `carte ${CARTE_EXEMPLE}`).join()).toContain('carte bancaire');
    expect(analyserContenu('notes.md', 'horodatage 1733342400000')).toEqual([]);
  });

  it('reconnaît les secrets', () => {
    expect(analyserContenu('a.ts', `const t = "ghp_${'a'.repeat(36)}"`).join()).toContain('jeton GitHub');
    expect(analyserContenu('a.ts', ['-----BEGIN', 'PRIVATE KEY-----'].join(' RSA '))).not.toEqual([]);
    expect(analyserContenu('a.ts', `AKIA${'A'.repeat(16)}`).join()).toContain('AWS');
  });

  it('refuse les adresses e-mail réelles, accepte les exemples', () => {
    const reelle = ['prenom.nom', 'gmail.com'].join('@');
    expect(analyserContenu('notes.md', `écrire à ${reelle}`).join()).toContain('e-mail');
    expect(analyserContenu('notes.md', `écrire à ${['test', 'example.com'].join('@')}`)).toEqual([]);
    expect(analyserContenu('notes.md', ['noreply', 'anthropic.com'].join('@'))).toEqual([]);
  });

  it('exige que les jeux d\'essai se déclarent synthétiques', () => {
    expect(analyserContenu('tests/fixtures/a.json', '{"synthetique": true}')).toEqual([]);
    expect(analyserContenu('tests/fixtures/a.json', '{"lignes": []}').join()).toContain('synthetique');
    expect(analyserContenu('tests/fixtures/a.json', '{"synthetique": false}').join()).toContain('synthetique');
    expect(analyserContenu('tests/fixtures/a.json', 'pas du json').join()).toContain('illisible');
  });

  it('lit les fichiers texte seulement', () => {
    expect(estFichierTexte('src/app.tsx')).toBe(true);
    expect(estFichierTexte('.gitignore')).toBe(true);
    expect(estFichierTexte('public/icons/icon-192.png')).toBe(false);
  });

  it('ne se déclenche pas sur le dépôt actuel (aucune donnée personnelle dans nos propres fichiers)', () => {
    const fichiers = ['README.md', 'COPYRIGHT.md', 'docs/decisions.md', 'package.json'];
    for (const f of fichiers) {
      let contenu = '';
      try {
        contenu = readFileSync(new URL(`../../${f}`, import.meta.url), 'utf-8');
      } catch {
        continue;
      }
      expect(analyserContenu(f, contenu), f).toEqual([]);
    }
  });
});
