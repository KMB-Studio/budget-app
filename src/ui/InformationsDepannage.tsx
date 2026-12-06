// Informations de dépannage (Réglages > À propos) : texte copiable, sans donnée personnelle, rien n'est envoyé.

import { useContext, useState } from 'preact/hooks';
import { fr } from '../i18n/fr';
import { construireRapport, viderJournal } from '../platform/depannage';
import { essayerPartageTexte, partageDisponible } from '../platform/essai-partage';
import { Alerte } from './composants';
import { Contexte } from './contexte';

export function InformationsDepannage() {
  const ctx = useContext(Contexte)!;
  const t = fr.reglages;
  const [texte, setTexte] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const afficher = async (): Promise<void> => {
    setEnCours(true);
    setMessage(null);
    try {
      setTexte(await construireRapport({ pretHorsConnexion: ctx.etatPwa.pretHorsConnexion, installee: ctx.installee }));
    } finally {
      setEnCours(false);
    }
  };

  const [essaiEnCours, setEssaiEnCours] = useState(false);
  const [messageEssai, setMessageEssai] = useState<string | null>(null);

  // Doit partir DIRECTEMENT du clic : la feuille de partage exige un geste de l'utilisateur.
  const essayerPartage = async (): Promise<void> => {
    if (essaiEnCours) {
      return;
    }
    setEssaiEnCours(true);
    setMessageEssai(null);
    try {
      const essai = await essayerPartageTexte();
      setMessageEssai(
        essai.resultat === 'reussi' ? t.essaiPartageReussi : essai.resultat === 'annule' ? t.essaiPartageAnnule : t.essaiPartageRefuse(essai.erreur ?? ''),
      );
      if (texte !== null) {
        await afficher();
      }
    } finally {
      setEssaiEnCours(false);
    }
  };

  const copier = async (): Promise<void> => {
    if (texte === null) {
      return;
    }
    try {
      await navigator.clipboard.writeText(texte);
      setMessage(t.depannageCopie);
    } catch {
      setMessage(t.depannageCopieImpossible);
    }
  };

  return (
    <details class="aide-fichier">
      <summary>{t.depannageTitre}</summary>
      <p class="aide">{t.depannageTexte}</p>
      {texte === null ? (
        <div class="actions">
          <button type="button" class="secondaire" disabled={enCours} onClick={() => void afficher()}>
            {t.depannageAfficher}
          </button>
        </div>
      ) : (
        <div>
          <pre class="depannage-texte" tabIndex={0} data-testid="texte-depannage">
            {texte}
          </pre>
          <div class="actions">
            <button type="button" onClick={() => void copier()}>
              {t.depannageCopier}
            </button>
            <button
              type="button"
              class="secondaire"
              onClick={() => {
                viderJournal();
                void afficher();
              }}
            >
              {t.depannageVider}
            </button>
          </div>
        </div>
      )}
      {partageDisponible() ? (
        <div class="essai-partage">
          <h3>{t.essaiPartageTitre}</h3>
          <p class="aide">{t.essaiPartageTexte}</p>
          <div class="actions">
            <button type="button" class="secondaire" disabled={essaiEnCours} onClick={() => void essayerPartage()}>
              {t.essaiPartageBouton}
            </button>
          </div>
          {messageEssai ? (
            <Alerte type="info" role="status">
              {messageEssai}
            </Alerte>
          ) : null}
        </div>
      ) : null}
      {enCours ? (
        <Alerte type="info" role="status">
          {t.depannageCalcul}
        </Alerte>
      ) : null}
      {message ? (
        <Alerte type="info" role="status">
          {message}
        </Alerte>
      ) : null}
    </details>
  );
}
