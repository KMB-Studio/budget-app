// Restauration d'une sauvegarde chiffrée.
// Sécurités : l'espace du fichier doit être celui où l'on restaure ; les versions trop récentes
// sont refusées ; une copie de sécurité est faite juste avant ; l'écriture est « tout ou rien ».

import type { BaseKombien, BaseMeta } from '../storage/db';
import { migrerDonnees, MIGRATIONS_DONNEES, VERSION_SCHEMA_ACTUELLE, type MigrationDonnees, type TablesDonnees } from '../storage/migrations';
import { avecOperationProtegee } from '../storage/operations';
import { ESPACES, type IdEspace } from '../storage/spaces';
import { dechiffrerSauvegarde } from './crypto';
import {
  contenuVersTexte,
  decoderTables,
  lireContenuEspace,
  resumer,
  texteVersContenu,
  type ResumeContenu,
} from './contenu';
import { ErreurSauvegarde } from './errors';
import { lireFichier, type EnteteSauvegarde, type FichierSauvegarde } from './format';

/** Étape 1 : lire le fichier sans mot de passe, pour montrer un aperçu et refuser tôt ce qui doit l'être. */
export function examinerFichier(texte: string, espaceCible: IdEspace): FichierSauvegarde {
  const fichier = lireFichier(texte);
  if (fichier.entete.espace !== espaceCible) {
    throw new ErreurSauvegarde(
      'ESPACE_DIFFERENT',
      `Cette sauvegarde vient de l'espace « ${ESPACES[fichier.entete.espace].libelle} ». ` +
        `Elle ne peut pas être restaurée dans « ${ESPACES[espaceCible].libelle} ». ` +
        'Changez d\'espace dans les réglages pour la restaurer au bon endroit.',
    );
  }
  return fichier;
}

export interface SauvegardeOuverte {
  entete: EnteteSauvegarde;
  /** Lignes décodées, déjà mises à jour vers la structure actuelle. */
  tables: TablesDonnees;
  resume: ResumeContenu;
}

/** Étape 2 : déchiffrer avec le mot de passe et vérifier la cohérence. N'écrit rien. */
export async function ouvrirSauvegarde(
  fichier: FichierSauvegarde,
  motDePasse: string,
  base: BaseKombien,
  migrations: Record<number, MigrationDonnees> = MIGRATIONS_DONNEES,
  versionActuelle: number = VERSION_SCHEMA_ACTUELLE,
): Promise<SauvegardeOuverte> {
  const clair = await dechiffrerSauvegarde(fichier, motDePasse);
  const contenu = texteVersContenu(new TextDecoder().decode(clair));
  if (contenu.versionSchema !== fichier.entete.versionSchema) {
    throw new ErreurSauvegarde('DONNEES_INCOHERENTES');
  }
  let tables = decoderTables(contenu.tables);
  try {
    tables = migrerDonnees(tables, contenu.versionSchema, versionActuelle, migrations);
  } catch {
    throw new ErreurSauvegarde('DONNEES_INCOHERENTES');
  }
  verifierTables(tables, base);
  return { entete: fichier.entete, tables, resume: resumer(tables) };
}

/** Les tables du fichier doivent exister dans la base, et chaque ligne doit avoir sa clé. */
function verifierTables(tables: TablesDonnees, base: BaseKombien): void {
  const connues = new Map(base.tables.map((table) => [table.name, table]));
  for (const [nom, lignes] of Object.entries(tables)) {
    const table = connues.get(nom);
    if (!table) {
      throw new ErreurSauvegarde('DONNEES_INCOHERENTES');
    }
    const cle = table.schema.primKey.keyPath;
    for (const ligne of lignes) {
      if (ligne === null || typeof ligne !== 'object' || Array.isArray(ligne)) {
        throw new ErreurSauvegarde('DONNEES_INCOHERENTES');
      }
      if (typeof cle === 'string') {
        const valeur = (ligne as Record<string, unknown>)[cle];
        if (valeur === undefined || valeur === null) {
          throw new ErreurSauvegarde('DONNEES_INCOHERENTES');
        }
      }
    }
  }
}

/** Écrit toutes les tables en une seule transaction : tout ou rien. */
async function remplacerContenu(base: BaseKombien, tables: TablesDonnees): Promise<void> {
  await base.transaction('rw', base.tables, async () => {
    for (const table of base.tables) {
      await table.clear();
      const lignes = tables[table.name];
      if (lignes && lignes.length > 0) {
        await table.bulkAdd(lignes);
      }
    }
  });
}

export interface ResultatRestauration {
  resume: ResumeContenu;
}

/**
 * Étape 3 : restaurer. Fait d'abord une copie de sécurité de l'espace actuel (conservée sur
 * l'appareil), puis remplace les données. En cas de problème, rien n'est modifié.
 */
export function restaurer(
  base: BaseKombien,
  meta: BaseMeta,
  espace: IdEspace,
  ouverte: SauvegardeOuverte,
  maintenant: Date = new Date(),
): Promise<ResultatRestauration> {
  // Déclarée « en cours » : le nettoyage automatique des copies temporaires ne peut pas s'y glisser.
  return avecOperationProtegee(() => restaurerProtegee(base, meta, espace, ouverte, maintenant));
}

async function restaurerProtegee(
  base: BaseKombien,
  meta: BaseMeta,
  espace: IdEspace,
  ouverte: SauvegardeOuverte,
  maintenant: Date,
): Promise<ResultatRestauration> {
  const avant = await lireContenuEspace(base);
  // La copie de sécurité est écrite AVANT le remplacement : même en cas d'arrêt brutal, on pourra annuler.
  const precedente = await meta.instantanes.get(espace);
  await meta.instantanes.put({
    espace,
    creeLe: maintenant.toISOString(),
    contenu: contenuVersTexte(avant),
    motif: 'restauration',
  });
  try {
    await remplacerContenu(base, ouverte.tables);
  } catch {
    // Échec : les données n'ont pas changé (tout ou rien). On remet aussi la copie de sécurité d'avant.
    if (precedente) {
      await meta.instantanes.put(precedente);
    } else {
      await meta.instantanes.delete(espace);
    }
    throw new ErreurSauvegarde('RESTAURATION_ECHOUEE');
  }
  return { resume: ouverte.resume };
}

/** Date de la copie de sécurité disponible pour annuler la dernière restauration, ou null. */
export async function dateInstantane(meta: BaseMeta, espace: IdEspace): Promise<string | null> {
  const ligne = await meta.instantanes.get(espace);
  return ligne ? ligne.creeLe : null;
}

/** Annule la dernière restauration en remettant les données d'avant. */
export function annulerRestauration(base: BaseKombien, meta: BaseMeta, espace: IdEspace): Promise<void> {
  return avecOperationProtegee(() => annulerRestaurationProtegee(base, meta, espace));
}

async function annulerRestaurationProtegee(base: BaseKombien, meta: BaseMeta, espace: IdEspace): Promise<void> {
  const ligne = await meta.instantanes.get(espace);
  if (!ligne) {
    throw new ErreurSauvegarde('AUCUN_INSTANTANE');
  }
  const contenu = texteVersContenu(ligne.contenu);
  let tables = decoderTables(contenu.tables);
  tables = migrerDonnees(tables, contenu.versionSchema);
  verifierTables(tables, base);
  try {
    await remplacerContenu(base, tables);
  } catch {
    throw new ErreurSauvegarde('RESTAURATION_ECHOUEE');
  }
  await meta.instantanes.delete(espace);
}
