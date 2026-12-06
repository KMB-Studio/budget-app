// Erreurs de sauvegarde et de restauration, avec des messages en français clair.

import { NOM_APPLICATION } from '../config/identite';

export type CodeErreurSauvegarde =
  | 'FICHIER_INVALIDE'
  | 'FORMAT_TROP_RECENT'
  | 'SCHEMA_TROP_RECENT'
  | 'MOT_DE_PASSE_TROP_COURT'
  | 'MOT_DE_PASSE_INCORRECT'
  | 'ESPACE_DIFFERENT'
  | 'PARAMETRES_REFUSES'
  | 'DONNEES_INCOHERENTES'
  | 'CHIFFREMENT_INDISPONIBLE'
  | 'RESTAURATION_ECHOUEE'
  | 'AUCUN_INSTANTANE'
  | 'DONNEES_TROP_RECENTES'
  | 'MIGRATION_ECHOUEE';

export const MESSAGES_ERREUR: Record<CodeErreurSauvegarde, string> = {
  FICHIER_INVALIDE:
    `Ce fichier n'est pas une sauvegarde ${NOM_APPLICATION} valide : son contenu est invalide, abîmé ou modifié. Vos données actuelles n'ont pas été modifiées.`,
  FORMAT_TROP_RECENT:
    `Cette sauvegarde a été créée par une version plus récente de ${NOM_APPLICATION}. Mettez l'application à jour, puis réessayez.`,
  SCHEMA_TROP_RECENT:
    `Cette sauvegarde contient des données d'une version plus récente de ${NOM_APPLICATION}. Mettez l'application à jour, puis réessayez.`,
  MOT_DE_PASSE_TROP_COURT: 'Le mot de passe doit contenir au moins 8 caractères.',
  MOT_DE_PASSE_INCORRECT:
    'Mot de passe incorrect, ou fichier abîmé. Vérifiez le mot de passe (majuscules, accents) puis réessayez. Vos données actuelles n\'ont pas été modifiées.',
  ESPACE_DIFFERENT: 'Cette sauvegarde ne vient pas du même espace. Elle ne peut pas être restaurée ici.',
  PARAMETRES_REFUSES: 'Les réglages de sécurité de ce fichier sont refusés. Le fichier est peut-être abîmé ou modifié.',
  DONNEES_INCOHERENTES:
    'Le contenu de cette sauvegarde est incohérent. Vos données actuelles n\'ont pas été modifiées.',
  CHIFFREMENT_INDISPONIBLE:
    'Ce navigateur ne permet pas le chiffrement nécessaire. Essayez avec un navigateur plus récent.',
  RESTAURATION_ECHOUEE:
    'La restauration a échoué. Vos données actuelles n\'ont pas été modifiées.',
  AUCUN_INSTANTANE: 'Il n\'y a plus de restauration à annuler pour cet espace.',
  DONNEES_TROP_RECENTES:
    `Les données de cet appareil ont été enregistrées par une version plus récente de ${NOM_APPLICATION}. Pour les protéger, rien n'a été modifié. Mettez l'application à jour (fermez-la complètement, puis rouvrez-la), puis réessayez.`,
  MIGRATION_ECHOUEE:
    'La mise à jour de vos données a échoué. Vos données d\'avant sont conservées telles quelles, et une copie de sécurité temporaire a été faite. Fermez puis rouvrez l\'application pour réessayer.',
};

export class ErreurSauvegarde extends Error {
  readonly code: CodeErreurSauvegarde;

  constructor(code: CodeErreurSauvegarde, message?: string) {
    super(message ?? MESSAGES_ERREUR[code]);
    this.name = 'ErreurSauvegarde';
    this.code = code;
  }
}

/** Transforme n'importe quelle erreur en message lisible par l'utilisateur. */
export function messagePourUtilisateur(erreur: unknown): string {
  if (erreur instanceof ErreurSauvegarde) {
    return erreur.message;
  }
  return 'Une erreur inattendue est survenue. Vos données actuelles n\'ont pas été modifiées.';
}
