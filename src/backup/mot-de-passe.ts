// Indicateur de robustesse du mot de passe d'une sauvegarde.
// Ce n'est qu'une INDICATION (elle ne remplace pas un vrai calcul de robustesse) : elle ne bloque jamais
// un mot de passe de 8 caractères ou plus, elle aide seulement à en choisir un meilleur.
// Le minimum de 8 caractères, lui, est imposé par le format de sauvegarde (voir format.ts).

import { LONGUEUR_MIN_MOT_DE_PASSE } from './format';

export type NiveauMotDePasse = 'trop-court' | 'faible' | 'correct' | 'solide';

/** Mots de passe très répandus : à éviter, même longs. Liste volontairement courte (indication seulement). */
const TRES_COURANTS = new Set([
  '12345678', '123456789', '1234567890', '0123456789', '987654321', '11111111', '00000000', '12341234',
  'password', 'password1', 'motdepasse', 'motdepasse1', 'azertyuiop', 'azerty123', 'azertyazerty',
  'qwertyuiop', 'qwerty123', 'abcdefgh', 'abcd1234', 'iloveyou', 'soleil123', 'bonjour123', 'kombien123',
]);

const SUITES = ['abcdefghijklmnopqrstuvwxyz', 'azertyuiopqsdfghjklmwxcvbn', 'qwertyuiopasdfghjklzxcvbnm', '01234567890', '09876543210'];

function simplifier(motDePasse: string): string {
  return motDePasse
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function estSuite(motDePasse: string): boolean {
  const simple = simplifier(motDePasse);
  return SUITES.some((suite) => simple.length >= 8 && suite.includes(simple));
}

/** Évalue la robustesse d'un mot de passe (texte tel que saisi). */
export function evaluerMotDePasse(motDePasse: string): NiveauMotDePasse {
  const caracteres = [...motDePasse.normalize('NFKC')];
  const longueur = caracteres.length;
  if (longueur < LONGUEUR_MIN_MOT_DE_PASSE) {
    return 'trop-court';
  }
  const differents = new Set(caracteres.map((c) => c.toLowerCase())).size;
  const classes = [/\p{Ll}/u, /\p{Lu}/u, /\p{Nd}/u, /[^\p{L}\p{Nd}]/u].filter((motif) => motif.test(motDePasse)).length;

  const tropPrevisible =
    TRES_COURANTS.has(simplifier(motDePasse)) || estSuite(motDePasse) || differents < 6;
  if (tropPrevisible) {
    return 'faible';
  }
  if (longueur >= 16) {
    return 'solide';
  }
  if (longueur >= 12 || (classes >= 3 && differents >= 7)) {
    return 'correct';
  }
  return 'faible';
}
