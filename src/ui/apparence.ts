// Applique le thème et la taille du texte à toute la page.

import type { TailleTexte, Theme } from '../storage/preferences';

export function appliquerApparence(theme: Theme, tailleTexte: TailleTexte): void {
  const racine = document.documentElement;
  if (theme === 'systeme') {
    racine.removeAttribute('data-theme');
  } else {
    racine.setAttribute('data-theme', theme);
  }
  if (tailleTexte === 'normale') {
    racine.removeAttribute('data-taille');
  } else {
    racine.setAttribute('data-taille', tailleTexte);
  }
}
