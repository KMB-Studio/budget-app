// Création d'une sauvegarde chiffrée d'un espace.

import { VERSION_APPLICATION } from '../config/app-config';
import type { BaseKombien } from '../storage/db';
import type { IdEspace } from '../storage/spaces';
import { chiffrerSauvegarde } from './crypto';
import { contenuVersTexte, lireContenuEspace, resumer, type ContenuClair, type ResumeContenu } from './contenu';
import { ecrireFichier, nomFichierSauvegarde } from './format';

export interface ResultatSauvegarde {
  /** Texte du fichier .kombien prêt à être enregistré. */
  texte: string;
  nomFichier: string;
  resume: ResumeContenu;
  creeLe: string;
}

export interface OptionsSauvegarde {
  /** Réservé aux tests. */
  iterations?: number;
  maintenant?: Date;
}

export async function creerSauvegarde(
  base: BaseKombien,
  espace: IdEspace,
  motDePasse: string,
  options: OptionsSauvegarde = {},
): Promise<ResultatSauvegarde> {
  return creerSauvegardeDepuisContenu(await lireContenuEspace(base), espace, motDePasse, options);
}

/**
 * Chiffre un contenu déjà lu. Sert aussi à sauvegarder des données encore à l'ANCIENNE structure,
 * avant une mise à jour : le fichier porte alors la version de structure de ces données, et sera
 * mis à niveau à la restauration (voir restore.ts).
 */
export async function creerSauvegardeDepuisContenu(
  contenu: ContenuClair,
  espace: IdEspace,
  motDePasse: string,
  options: OptionsSauvegarde = {},
): Promise<ResultatSauvegarde> {
  const maintenant = options.maintenant ?? new Date();
  const clair = new TextEncoder().encode(contenuVersTexte(contenu));
  const fichier = await chiffrerSauvegarde({
    clair,
    motDePasse,
    espace,
    versionSchema: contenu.versionSchema,
    versionApplication: VERSION_APPLICATION,
    iterations: options.iterations,
    maintenant,
  });
  return {
    texte: ecrireFichier(fichier),
    nomFichier: nomFichierSauvegarde(espace, maintenant),
    resume: resumer(contenu.tables),
    creeLe: fichier.entete.creeLe,
  };
}
