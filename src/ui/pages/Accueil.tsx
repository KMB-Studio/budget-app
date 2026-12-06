import { useContext, useEffect, useState } from 'preact/hooks';
import { SLOGAN, VERSION_APPLICATION } from '../../config/app-config';
import { fr } from '../../i18n/fr';
import { demanderStockageDurable, formaterTaille, lireEtatStockage, type EtatStockage } from '../../platform/capabilities';
import { ESPACES } from '../../storage/spaces';
import { Alerte, Carte, type StatutCarte } from '../composants';
import { Contexte } from '../contexte';
import { formaterDateHeure } from '../dates';
import { adresseSauvegarde } from '../route';

/** Carte « Sauvegarde » : un état clair, et un bouton seulement quand une sauvegarde est vraiment à faire. */
function CarteSauvegarde() {
  const ctx = useContext(Contexte)!;
  const t = fr.accueil.sauvegarde;
  const { rappel } = ctx;
  const derniere = ctx.derniereSauvegarde ? t.derniere(formaterDateHeure(ctx.derniereSauvegarde)) : null;

  let statut: StatutCarte = 'info';
  const lignes: string[] = [];
  let boutons = false;
  switch (rappel.type) {
    case 'sans-objet':
      lignes.push(t.sansObjet(ESPACES.reel.libelle));
      if (derniere) {
        lignes.push(derniere);
      }
      break;
    case 'rien-a-sauvegarder':
      lignes.push(t.rien);
      break;
    case 'desactive':
      lignes.push(derniere ?? t.jamais, t.desactive);
      break;
    case 'horloge-douteuse':
      lignes.push(t.horloge);
      break;
    case 'jamais':
      statut = 'aFaire';
      lignes.push(t.jamais);
      boutons = true;
      break;
    case 'du':
      statut = 'aFaire';
      lignes.push(derniere ?? '', t.du(rappel.jours ?? 0));
      boutons = true;
      break;
    case 'reporte':
      lignes.push(derniere ?? t.jamais, t.reporte);
      break;
    case 'a-jour':
      statut = 'ok';
      lignes.push(derniere ?? '');
      if (rappel.prochainLe) {
        lignes.push(t.prochainRappel(formaterDateHeure(rappel.prochainLe)));
      }
      break;
  }

  return (
    <Carte titre={t.titre} statut={statut}>
      {lignes
        .filter((ligne) => ligne !== '')
        .map((ligne) => (
          <p key={ligne}>{ligne}</p>
        ))}
      {boutons ? (
        <div class="actions">
          <a class="bouton" href={adresseSauvegarde('sauvegarder')}>
            {t.boutonMaintenant}
          </a>
          <button type="button" class="secondaire" onClick={() => void ctx.reporterRappel()}>
            {t.boutonPlusTard}
          </button>
        </div>
      ) : null}
    </Carte>
  );
}

export function Accueil() {
  const ctx = useContext(Contexte);
  const [stockage, setStockage] = useState<EtatStockage | null>(null);
  const [messageStockage, setMessageStockage] = useState<string | null>(null);

  useEffect(() => {
    void lireEtatStockage().then(setStockage);
  }, []);

  if (!ctx) {
    return null;
  }
  const t = fr.accueil;

  const statutStockage: StatutCarte = stockage?.durable === true ? 'ok' : stockage?.durable === false ? 'aFaire' : 'info';
  const texteStockage =
    stockage?.durable === true ? t.stockage.durable : stockage?.durable === false ? t.stockage.nonDurable : t.stockage.inconnu;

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

      <CarteSauvegarde />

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

      <p class="aide">{t.version(VERSION_APPLICATION)}</p>
    </div>
  );
}
