# Décisions du projet KOMBIEN

Ce document résume les décisions du propriétaire, prises le 4 décembre 2026, et les choix techniques de l'étape 1.
En cas de conflit avec `regles-financieres-v1.md`, **les corrections C1 à C7 ci-dessous priment** (la version 2 de ce document de règles les intégrera).

## Contraintes non négociables

0 € de frais supplémentaires · aucune connexion bancaire · aucune donnée financière personnelle dans GitHub · aucune suppression
de fonctionnalité sans accord · architecture évolutive dès la version 1 · application simple et accessible à tous.

## D1 à D14 (étude technique)

| Id | Décision |
| --- | --- |
| D1 | Organisation GitHub gratuite dédiée (**KMB-Studio**), dépôt neutre **budget-app**, code **propriétaire** (aucune licence libre), licences des composants tiers respectées (page « Licences » dans l'application). |
| D2 | Trois types de périodes ; tester les couples à salaires variables ; estimer puis confirmer sans doublon ; bilan annuel sur les dates réelles. |
| D3 | Garder le libellé « **Il vous reste pour finir le mois** » + « **Montant estimé selon vos informations** » + « Comprendre ce montant » (ni solde bancaire, ni garantie). |
| D4 | Remboursements : option B ; distinguer remboursements, revenus et promotions. |
| D5 | **Pas de pot « À décider »** : l'argent reste affecté tant qu'il n'est pas déplacé ; cumul, épargne, réaffectation libre ; distinguer « cumulé » et « dotation du mois ». |
| D6 | Aides au logement : question « à qui l'aide est-elle versée ? ». |
| D7 | Laboratoire OCR par paliers (petit échantillon puis 40 tickets), seuils validés après tests, articles incertains exclus des statistiques de prix, tickets longs / remises / quantités / prix au kilo. |
| D8 | Photos de tickets **facultatives**. |
| D9 | Sauvegardes **chiffrées** ; le verrou de l'application n'est **pas** présenté comme un chiffrement. |
| D10 | **Un appareil principal** en V1 (pas de synchronisation), architecture prête pour la synchronisation. |
| D11 | Visite guidée facultative et rejouable. |
| D12 | Démonstration isolée, export CSV, corbeille, annulation, modèles de dépenses ; recalage sur le solde bancaire **reporté**. |
| D13 | Architecture Gratuit / Premium **sans paiement ni verrou en V1**. |
| D14 | Tests locaux sur de vrais tickets, **jamais dans GitHub**. |

Points obligatoires supplémentaires : la fin d'un crédit libère automatiquement le montant (sans décision obligatoire) ; report des
déficits ; provisions sans double compte ; corrections rétroactives ; « inconnu » n'est pas « zéro » ; ne jamais mélanger démonstration,
test et réel ; identité visuelle ; 0 €.

## Q1 à Q9 (étape 0, validées le 4 décembre 2026)

- Q2 : une charge réelle n'est **jamais** oubliée (périodes très longues, charges dues plusieurs fois, revenus retardés : à tester).
- Q3 : un déficit non reporté est un ajustement **explicite et justifié**.
- Q4 : les budgets inutilisés sont conservés.
- Q5 : photos de tickets non conservées par défaut.
- Q6 : bons d'achat : on tient compte du montant **réellement payé**.
- Q7 : seuils d'inflation provisoires.
- Q8 : texte court : « Ce montant est calculé à partir de vos revenus et dépenses renseignés. Il ne correspond pas au solde de votre compte bancaire. »
- Q9 : organisation **KMB-Studio**, dépôt **budget-app**.

Exigences ajoutées : confirmation facultative du montant restant en fin de mois (jamais cumuler des estimations non confirmées comme
disponibles) ; mois d'observation partiel ; recherche de produits dans l'historique (prix, quantités, dates, magasins) ; versements
récurrents non mensuels et revenus multiples ; remboursements dans les bilans annuels ; retour de marchandise différent d'une baisse
de prix ; exemples chiffrés précisant si le report est inclus ; pas de borne trompeuse quand revenus et charges sont inconnus ;
tests financiers conservés dans le dépôt ; aucun paiement ni Premium en V1.

## C1 à C7 (validées le 4 décembre 2026)

| Id | Résolution |
| --- | --- |
| C1 | **Une ligne par échéance** (pas par période), avec filet de sécurité pour un paiement réel sans échéance prévue et test de couverture. |
| C2 | Le report **non confirmé** est affiché **à part** ; confirmation facultative en fin de mois, avec écart justifié. |
| C3 | **Pas de borne** quand des inconnus vont dans des sens opposés : afficher « calcul partiel ». |
| C4 | Aide en langage simple : le montant estimé **ne correspond pas forcément à l'argent réellement disponible sur le compte bancaire** (« garantie de trésorerie » abandonné). |
| C5 | Programmes et scénarios de test financiers **conservés dans le dépôt** (réécrits à l'étape 2). |
| C6 | Bon d'achat / avoir = **moyen de paiement** ; la dépense = montant réellement payé ; retour contre avoir = pas de remboursement ; coupon de réduction = promotion. Aucune erreur de prix liée aux bons d'achat. |
| C7 | Bilan annuel : deux lectures (**flux de l'année** et **coût net**) **sans double comptage** des remboursements. |

## Choix techniques de l'étape 1

| Sujet | Choix | Raison |
| --- | --- | --- |
| Langage et interface | TypeScript strict, Preact | Petit (environ 55 Ko compressés), rapide sur téléphone d'entrée de gamme. |
| Construction | Vite, `vite-plugin-pwa` (service worker écrit à la main) | Gratuit, standard ; la mise à jour de l'application reste sous contrôle. |
| Données locales | IndexedDB via Dexie (Apache-2.0) | Fonctionne sur PC, Android et iPhone, sans serveur. |
| Navigation | Adresses à base de `#` | Aucune règle serveur nécessaire sur GitHub Pages. |
| Chiffrement | WebCrypto : AES-256-GCM + PBKDF2 (600 000 itérations) | Aucune bibliothèque tierce. Voir `format-sauvegarde.md`. |
| Tests | Vitest (unitaires), Playwright + Chromium (navigateur) | Gratuits ; exécutés par GitHub Actions avant toute publication. |
| Publication | GitHub Actions → GitHub Pages (source « GitHub Actions ») | Les tests passent **avant** la publication. |
| Paiement futur | Hors GitHub Pages | Les conditions d'utilisation de GitHub Pages excluent les sites dont l'objet principal est de faciliter des transactions commerciales ou de fournir un service commercial. |

### Points à connaître

- **Adresse du site** : `https://kmb-studio.github.io/budget-app/`. Les données locales sont rattachées à cette adresse : renommer l'organisation
  ou le dépôt ferait perdre les données déjà saisies sur les appareils (sauvegardes indispensables avant tout renommage).
- **iPhone** : les applications installées sur l'écran d'accueil ne subissent pas l'effacement automatique après 7 jours d'inactivité
  qui peut toucher un site ouvert simplement dans Safari. L'installation est donc fortement recommandée, et les sauvegardes restent nécessaires.
  Le comportement exact en Union européenne est à vérifier sur un vrai iPhone (voir `etape-1-recette.md`).
- **Alertes `npm audit`** : 4 alertes de gravité « modérée » concernent `glob` et `minimatch`, utilisés uniquement par l'outil de construction
  (`workbox-build`). Ils ne sont **pas** livrés dans l'application et ne traitent aucune donnée de l'utilisateur.
- **Icône** : provisoire (un « K » vert sur fond sombre), à remplacer par l'identité visuelle définitive (`npm run icones`).
- **Nom « KOMBIEN »** : provisoire ; centralisé dans `src/config/app-config.ts` et `index.html`/`vite.config.ts`.
