import { ADRESSE_DEPOT, MENTION_DROITS, NOM_APPLICATION } from '../../config/app-config';
import licences from '../../generated/licences.json';
import { fr } from '../../i18n/fr';
import { adresseRoute } from '../route';

interface PaquetLicence {
  nom: string;
  version: string;
  licence: string;
  adresse: string;
  texte: string;
}

export function Licences() {
  const t = fr.licences;
  const paquets = (licences as { paquets: PaquetLicence[] }).paquets;
  return (
    <div>
      <p>
        <a href={adresseRoute('reglages')}>← {t.retour}</a>
      </p>
      <h1>{t.titre}</h1>

      <section class="carte" aria-label={t.droitsTitre}>
        <h2>{t.droitsTitre}</h2>
        <p>
          <strong>{NOM_APPLICATION}</strong> — {MENTION_DROITS}
        </p>
        <p>{t.droitsTexte}</p>
        <p>
          <a href={ADRESSE_DEPOT} target="_blank" rel="noopener noreferrer">
            {t.sourceCode}
          </a>
        </p>
      </section>

      <h2>{t.tiersTitre}</h2>
      <p>{t.tiersTexte}</p>
      {paquets.map((paquet) => (
        <section class="carte" key={paquet.nom} aria-label={paquet.nom}>
          <h3>
            {paquet.nom} <span class="aide">{paquet.version}</span>
          </h3>
          <p>
            {t.licence} : <strong>{paquet.licence}</strong>
          </p>
          {paquet.adresse ? (
            <p>
              <a href={paquet.adresse} target="_blank" rel="noopener noreferrer">
                {t.sourceCode}
              </a>
            </p>
          ) : null}
          {paquet.texte ? (
            <details>
              <summary>{t.afficherTexte}</summary>
              <pre class="licence-texte">{paquet.texte}</pre>
            </details>
          ) : null}
        </section>
      ))}
    </div>
  );
}
