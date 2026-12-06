// Petits éléments d'interface réutilisables.

import type { ComponentChildren } from 'preact';
import { fr } from '../i18n/fr';

export type StatutCarte = 'ok' | 'aFaire' | 'info';

/** Pastille d'état : toujours un symbole ET un mot, jamais la couleur seule. */
export function Pastille({ statut }: { statut: StatutCarte }) {
  const symbole = statut === 'ok' ? '✓' : statut === 'aFaire' ? '!' : 'i';
  const classe = statut === 'aFaire' ? 'afaire' : statut;
  return (
    <span class={`pastille ${classe}`}>
      <span aria-hidden="true">{symbole}</span>
      {fr.accueil.statuts[statut]}
    </span>
  );
}

export type TypeAlerte = 'info' | 'attention' | 'danger' | 'succes';

export function Alerte({
  type,
  children,
  role,
}: {
  type: TypeAlerte;
  children: ComponentChildren;
  role?: 'alert' | 'status';
}) {
  return (
    <div class={`alerte ${type}`} role={role}>
      {children}
    </div>
  );
}

export function Carte({ titre, statut, children }: { titre: string; statut?: StatutCarte; children: ComponentChildren }) {
  return (
    <section class="carte" aria-label={titre}>
      <div class="carte-titre">
        <h2>{titre}</h2>
        {statut ? <Pastille statut={statut} /> : null}
      </div>
      {children}
    </section>
  );
}

/** Champ de mot de passe, affichable en clair sur demande. */
export function ChampMotDePasse({
  id,
  valeur,
  afficher,
  autocomplete,
  minLength,
  surChangement,
}: {
  id: string;
  valeur: string;
  afficher: boolean;
  autocomplete: 'new-password' | 'current-password';
  minLength?: number;
  surChangement: (valeur: string) => void;
}) {
  const surSaisie = (e: Event): void => surChangement((e.target as HTMLInputElement).value);
  return afficher ? (
    <input id={id} type="text" autocomplete={autocomplete} value={valeur} onInput={surSaisie} minLength={minLength} required />
  ) : (
    <input id={id} type="password" autocomplete={autocomplete} value={valeur} onInput={surSaisie} minLength={minLength} required />
  );
}

/** Titre d'une étape d'un parcours guidé : « Étape 2 sur 3 » puis le titre. */
export function EtapeTitre({ numero, total, titre }: { numero: number; total: number; titre: string }) {
  return (
    <div class="etape">
      <p class="etape-numero">{fr.sauvegarde.etape(numero, total)}</p>
      <h2>{titre}</h2>
    </div>
  );
}
