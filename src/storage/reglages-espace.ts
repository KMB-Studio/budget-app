// Réglages propres à un espace (ils font partie des données sauvegardées).

import { ESPACES, ouvrirEspace, type IdEspace } from './spaces';

const CLE_NOM = 'nomAffiche';
export const LONGUEUR_MAX_NOM = 60;

/** Nom affiché de l'espace, ou son nom par défaut. */
export async function lireNomAffiche(espace: IdEspace): Promise<string> {
  const ligne = await ouvrirEspace(espace).parametres.get(CLE_NOM);
  const valeur = ligne?.valeur;
  return typeof valeur === 'string' && valeur.trim() !== '' ? valeur : ESPACES[espace].libelle;
}

/** Enregistre le nom (espaces superflus retirés, 60 caractères au maximum). Un nom vide rétablit le nom par défaut. */
export async function ecrireNomAffiche(espace: IdEspace, nom: string): Promise<string> {
  const propre = nom.replace(/\s+/g, ' ').trim().slice(0, LONGUEUR_MAX_NOM);
  const base = ouvrirEspace(espace);
  if (propre === '') {
    await base.parametres.delete(CLE_NOM);
    return ESPACES[espace].libelle;
  }
  await base.parametres.put({ cle: CLE_NOM, valeur: propre });
  return propre;
}
