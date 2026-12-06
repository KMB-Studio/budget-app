// Carte « Copie de sécurité temporaire » : visible, supprimable, avec sa date de suppression automatique.
// À ne jamais confondre avec « Mes sauvegardes » (les fichiers enregistrés par l'utilisateur).

import { useContext, useEffect, useState } from 'preact/hooks';
import { JOURS_CONSERVATION_COPIES_TEMPORAIRES } from '../config/app-config';
import { messagePourUtilisateur } from '../backup/errors';
import { annulerRestauration } from '../backup/restore';
import { fr } from '../i18n/fr';
import { lireCopie, supprimerCopie, type InfoCopie } from '../storage/copies';
import { Alerte } from './composants';
import { Contexte } from './contexte';
import { formaterDateHeure } from './dates';

type Demande = 'revenir' | 'supprimer' | null;

export function CopieTemporaire() {
  const ctx = useContext(Contexte)!;
  const t = fr.copie;
  const [copie, setCopie] = useState<InfoCopie | null>(null);
  const [demande, setDemande] = useState<Demande>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Rechargée à l'ouverture, après chaque restauration ou purge automatique (revisionCopies change).
  useEffect(() => {
    void lireCopie(ctx.meta, ctx.espace).then(setCopie);
    setDemande(null);
  }, [ctx.meta, ctx.espace, ctx.revisionCopies]);

  const revenir = async (): Promise<void> => {
    setErreur(null);
    setEnCours(true);
    try {
      await annulerRestauration(ctx.base, ctx.meta, ctx.espace);
      await ctx.rafraichirDonnees();
      setMessage(copie?.motif === 'migration' ? t.revenueOk : fr.sauvegarde.annuleeOk);
    } catch (e) {
      setErreur(messagePourUtilisateur(e));
    } finally {
      setEnCours(false);
      setDemande(null);
      ctx.copiesChangees();
    }
  };

  const supprimer = async (): Promise<void> => {
    setErreur(null);
    setEnCours(true);
    try {
      await supprimerCopie(ctx.meta, ctx.espace);
      setMessage(t.supprimeeOk);
    } catch (e) {
      setErreur(messagePourUtilisateur(e));
    } finally {
      setEnCours(false);
      setDemande(null);
      ctx.copiesChangees();
    }
  };

  // Rien à montrer tant qu'il n'y a ni copie ni message : l'annulation n'est proposée que lorsqu'elle est possible.
  if (!copie && !message && !erreur) {
    return null;
  }

  return (
    <section class="carte copie-temporaire" aria-label={t.titre}>
      <h2>{t.titre}</h2>
      <p class="aide">{t.explication(JOURS_CONSERVATION_COPIES_TEMPORAIRES)}</p>

      {message ? (
        <Alerte type="succes" role="status">
          {message}
        </Alerte>
      ) : null}
      {erreur ? (
        <Alerte type="danger" role="alert">
          {erreur}
        </Alerte>
      ) : null}

      {copie ? (
        <div>
          <p>
            <strong>{t.description(formaterDateHeure(copie.creeLe), t.motifs[copie.motif])}</strong>
          </p>
          <p>{t.suppressionPrevue(formaterDateHeure(copie.supprimeLe))}</p>
          {copie.motif === 'restauration' ? <p>{t.annulationJusqua(formaterDateHeure(copie.supprimeLe))}</p> : null}

          {demande === 'revenir' ? (
            <div>
              <Alerte type="attention">
                <strong>{t.confirmerRevenir}</strong>
              </Alerte>
              <div class="actions">
                <button type="button" class="danger" disabled={enCours} onClick={() => void revenir()}>
                  {t.confirmerRevenirOui}
                </button>
                <button type="button" class="secondaire" disabled={enCours} onClick={() => setDemande(null)}>
                  {t.garder}
                </button>
              </div>
            </div>
          ) : demande === 'supprimer' ? (
            <div>
              <Alerte type="attention">
                <strong>{t.confirmerSupprimer}</strong>
              </Alerte>
              <div class="actions">
                <button type="button" class="danger" disabled={enCours} onClick={() => void supprimer()}>
                  {t.confirmerSupprimerOui}
                </button>
                <button type="button" class="secondaire" disabled={enCours} onClick={() => setDemande(null)}>
                  {t.garder}
                </button>
              </div>
            </div>
          ) : (
            <div class="actions">
              {copie.motif === 'restauration' ? (
                <button type="button" class="secondaire" disabled={enCours} onClick={() => void revenir()}>
                  {t.boutonAnnulerRestauration}
                </button>
              ) : (
                <button type="button" class="secondaire" disabled={enCours} onClick={() => setDemande('revenir')}>
                  {t.boutonRevenirMiseAJour}
                </button>
              )}
              <button type="button" class="secondaire" disabled={enCours} onClick={() => setDemande('supprimer')}>
                {t.boutonSupprimer}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
