// Informations et actions partagées par tous les écrans.

import { createContext } from 'preact';
import type { EtatMiseAJour, EvenementInstallation } from '../platform/pwa';
import type { Plateforme } from '../platform/capabilities';
import type { FrequenceRappel } from '../config/app-config';
import type { EtatRappel } from '../backup/rappels';
import type { DernierFichier, TailleTexte, Theme } from '../storage/preferences';
import type { BaseKombien, BaseMeta } from '../storage/db';
import type { IdEspace } from '../storage/spaces';

export interface ContexteApplication {
  espace: IdEspace;
  base: BaseKombien;
  meta: BaseMeta;
  nomAffiche: string;
  theme: Theme;
  tailleTexte: TailleTexte;
  derniereSauvegarde: string | null;
  /** Nom et manière de ranger du dernier fichier de sauvegarde de cet espace (aucune donnée personnelle). */
  dernierFichier: DernierFichier | null;
  frequenceRappel: FrequenceRappel;
  /** État du rappel de sauvegarde de l'espace actif (« à faire », « à jour »…). */
  rappel: EtatRappel;
  plateforme: Plateforme;
  installee: boolean;
  invitationInstallation: EvenementInstallation | null;
  etatPwa: EtatMiseAJour;
  /** Change à chaque ajout, suppression ou nettoyage automatique d'une copie de sécurité temporaire. */
  revisionCopies: number;
  changerEspace(espace: IdEspace): Promise<void>;
  changerTheme(theme: Theme): Promise<void>;
  changerTailleTexte(taille: TailleTexte): Promise<void>;
  changerNomAffiche(nom: string): Promise<void>;
  /** À appeler après une sauvegarde rangée avec succès (action « Sauvegarder » seulement). */
  noterSauvegardeFaite(fichier: DernierFichier): Promise<void>;
  changerFrequenceRappel(frequence: FrequenceRappel): Promise<void>;
  /** « Me le rappeler demain ». */
  reporterRappel(): Promise<void>;
  /** À appeler après une restauration (ou son annulation) : recharge ce qui est affiché. */
  rafraichirDonnees(): Promise<void>;
  /** Propose l'invitation d'installation du navigateur (Chrome, Edge, Android). */
  lancerInstallation(): Promise<void>;
  refuserInstallation(): Promise<void>;
  /** À appeler quand une copie de sécurité temporaire a été créée, utilisée ou supprimée. */
  copiesChangees(): void;
  appliquerMiseAJour(): void;
}

export const Contexte = createContext<ContexteApplication | null>(null);
