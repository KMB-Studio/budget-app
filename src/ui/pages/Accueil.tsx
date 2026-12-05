import { useContext, useEffect, useState } from 'preact/hooks';
import { JOURS_RAPPEL_SAUVEGARDE, SLOGAN, VERSION_APPLICATION } from '../../config/app-config';
import { fr } from '../../i18n/fr';
import { demanderStockageDurable, formaterTaille, lireEtatStockage, type EtatStockage } from '../../platform/capabilities';
import { Alerte, Carte, type StatutCarte } from '../composants';
import { Contexte } from '../contexte';
import { formaterDateHeure, joursDepuis } from '../dates';
import { InstallationPanneau } from '../InstallationPanneau';
import { adresseRoute } from '../route';

export function Accueil() {
  const ctx = useContext(Contexte);
  const [stockage, setStockage] = useState<EtatStockage | null>(null);
  const [messageStockage, setMessageStockage] = useState<string | null>(null);
  const [enLigne, setEnLigne] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [montrerInstallation, setMontrerInstallation] = useState(false);

  useEffect(() => {
    void lireEtatStockage().then(setStockage);
    const enligne = (): void => setEnLigne(true);
    const horsligne = (): void => setEnLigne(false);
    window.addEventListener('online', enligne);
    window.addEventListener('offline', horsligne);
    return () => {
      window.removeEventListener('online', enligne);
      window.removeEventListener('offline', horsligne);
    };
  }, []);

  if (!ctx) {
    return null;
  }
  const t = fr.accueil;

  // Sauvegarde
  let statutSauvegarde: StatutCarte = 'aFaire';
  let texteSauvegarde: string = t.sauvegarde.jamais;
  let precisionSauvegarde: string | null = null;
  if (ctx.derniereSauvegarde) {
    texteSauvegarde = t.sauvegarde.derniere(formaterDateHeure(ctx.derniereSauvegarde));
    if (joursDepuis(ctx.derniereSauvegarde) > JOURS_RAPPEL_SAUVEGARDE) {
      precisionSauvegarde = t.sauvegarde.ancienne(JOURS_RAPPEL_SAUVEGARDE);
    } else {
      statutSauvegarde = 'ok';
    }
  }

  // Stockage
  const statutStockage: StatutCarte = stockage?.durable === true ? 'ok' : stockage?.durable === false ? 'aFaire' : 'info';
  const texteStockage =
    stockage?.durable === true ? t.stockage.durable : stockage?.durable === false ? t.stockage.nonDurable : t.stockage.inconnu;

  // Installation
  const peutInstaller = !ctx.installee && (ctx.plateforme === 'ios' || ctx.invitationInstallation !== null);
  const statutInstallation: StatutCarte = ctx.installee ? 'ok' : peutInstaller ? 'aFaire' : 'info';
  const texteInstallation = ctx.installee
    ? t.installation.installee
    : peutInstaller
      ? t.installation.nonInstallee
      : t.installation.nonDisponible;

  // Sans connexion
  const swDisponible = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const statutHorsConnexion: StatutCarte = ctx.etatPwa.pretHorsConnexion ? 'ok' : 'info';
  const texteHorsConnexion = ctx.etatPwa.pretHorsConnexion
    ? t.horsConnexion.pret
    : swDisponible
      ? t.horsConnexion.enCours
      : t.horsConnexion.nonDisponible;

  const protegerDonnees = async (): Promise<void> => {
    const accorde = await demanderStockageDurable();
    setMessageStockage(accorde ? t.stockage.protegeSucces : t.stockage.protegeRefus);
    setStockage(await lireEtatStockage());
  };

  return (
    <div>
      <h1>{t.titre}</h1>
      <section class="carte" aria-label={t.bienvenueTitre}>
        <h2>{t.bienvenueTitre}</h2>
        <p class="slogan" data-testid="slogan">{SLOGAN}</p>
        <p>{t.bienvenueTexte}</p>
      </section>

      <h2>{t.etatTitre}</h2>

      <Carte titre={t.sauvegarde.titre} statut={statutSauvegarde}>
        <p>{texteSauvegarde}</p>
        {precisionSauvegarde ? <p>{precisionSauvegarde}</p> : null}
        <div class="actions">
          <a class="bouton" href={adresseRoute('sauvegarde')}>
            {t.sauvegarde.bouton}
          </a>
        </div>
      </Carte>

      <Carte titre={t.stockage.titre} statut={statutStockage}>
        <p>{texteStockage}</p>
        {stockage?.octetsUtilises != null && stockage.octetsDisponibles != null ? (
          <p class="aide">{t.stockage.utilise(formaterTaille(stockage.octetsUtilises), formaterTaille(stockage.octetsDisponibles))}</p>
        ) : null}
        {messageStockage ? (
          <Alerte type="info" role="status">
            {messageStockage}
          </Alerte>
        ) : null}
        {stockage?.durable === false ? (
          <div class="actions">
            <button type="button" onClick={() => void protegerDonnees()}>
              {t.stockage.boutonProteger}
            </button>
          </div>
        ) : null}
      </Carte>

      <Carte titre={t.installation.titre} statut={statutInstallation}>
        <p>{texteInstallation}</p>
        {peutInstaller && !montrerInstallation ? (
          <div class="actions">
            <button type="button" onClick={() => setMontrerInstallation(true)}>
              {t.installation.bouton}
            </button>
          </div>
        ) : null}
        {peutInstaller && montrerInstallation ? <InstallationPanneau /> : null}
      </Carte>

      <Carte titre={t.horsConnexion.titre} statut={statutHorsConnexion}>
        <p>{texteHorsConnexion}</p>
        <p class="aide">{enLigne ? t.horsConnexion.connecte : t.horsConnexion.deconnecte}</p>
      </Carte>

      <p class="aide">{t.version(VERSION_APPLICATION)}</p>
    </div>
  );
}
