// Création d'une sauvegarde chiffrée d'un espace.

import { VERSION_APPLICATION } from '../config/app-config';
import type { BaseKombien } from '../storage/db';
import type { IdEspace } from '../storage/spaces';
import { chiffrerSauvegarde } from './crypto';
import { contenuVersTexte, lireContenuEspace, resumer, type ResumeContenu } from './contenu';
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
  const maintenant = options.maintenant ?? new Date();
  const contenu = await lireContenuEspace(base);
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
