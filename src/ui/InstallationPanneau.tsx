// Invitation à installer l'application (Android / ordinateur) ou instructions pour iPhone et iPad.

import { useContext } from 'preact/hooks';
import { fr } from '../i18n/fr';
import { Alerte } from './composants';
import { Contexte } from './contexte';

export function InstallationPanneau({ surPlusTard }: { surPlusTard?: () => void }) {
  const ctx = useContext(Contexte);
  if (!ctx) {
    return null;
  }
  const t = fr.installation;
  if (ctx.plateforme === 'ios') {
    return (
      <Alerte type="info">
        <h2>{t.iosTitre}</h2>
        <ol>
          {t.iosEtapes.map((etape) => (
            <li key={etape}>{etape}</li>
          ))}
        </ol>
        <p>{t.iosPourquoi}</p>
        {surPlusTard ? (
          <div class="actions">
            <button type="button" class="secondaire" onClick={surPlusTard}>
              {t.plusTard}
            </button>
          </div>
        ) : null}
      </Alerte>
    );
  }
  return (
    <Alerte type="info">
      <h2>{t.titre}</h2>
      <p>{t.explication}</p>
      <div class="actions">
        <button type="button" onClick={() => void ctx.lancerInstallation()}>
          {t.boutonInstaller}
        </button>
        {surPlusTard ? (
          <button type="button" class="secondaire" onClick={surPlusTard}>
            {t.plusTard}
          </button>
        ) : null}
      </div>
    </Alerte>
  );
}
