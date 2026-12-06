// Informations de dépannage (Réglages > À propos) : texte copiable, sans donnée personnelle, rien n'est envoyé.

import { useContext, useState } from 'preact/hooks';
import { fr } from '../i18n/fr';
import { construireRapport, viderJournal } from '../platform/depannage';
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
