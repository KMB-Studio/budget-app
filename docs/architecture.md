# Architecture (étapes 1 et 1.1)

## Vue d'ensemble

```
src/
  main.tsx, app.tsx        démarrage et assemblage (état global, espaces, préférences)
  config/                  identité (nom, slogan, couleurs : identite.ts), version, entitlements (Gratuit/Premium, tout est gratuit en V1)
  platform/                installation (PWA), mises à jour du service worker, détection iPhone/Android, stockage durable
  sw.ts                    service worker écrit à la main (précache, mise à jour en deux temps)
  storage/                 bases locales (Dexie), espaces, préférences, copies temporaires, migrations
  backup/                  chiffrement, format de fichier, sérialisation, export, restauration
  ui/                      écrans, composants, thème (CSS)
  i18n/fr.ts               tous les textes visibles (français)
  generated/licences.json  liste des composants libres (générée)
tests/unit, tests/e2e, tests/fixtures (données INVENTÉES uniquement)
scripts/                   contrôle des données personnelles, licences, icônes
```

Dépendances livrées dans l'application : **Preact** (MIT), **Dexie** (Apache-2.0) et des briques **Workbox** (MIT) pour le service worker.
Tout le reste (Vite, TypeScript, Vitest, Playwright…) sert uniquement à construire et tester.

## Données locales

- Une base IndexedDB **par espace** : `kombien-reel`, `kombien-demo`, `kombien-test`, plus `kombien-meta` pour les réglages de l'appareil
  (espace actif, thème, taille du texte, date de dernière sauvegarde, copies de sécurité temporaires).
- **Les espaces ne se mélangent jamais** : noms de bases différents, bandeau permanent en démonstration et en test, sauvegardes
  étiquetées par espace et restauration croisée refusée.
- **Effacer un espace n'efface que cet espace** (`storage/spaces.ts`) : ses données, sa copie de sécurité temporaire et ses préférences propres
  (les préférences d'un espace portent un nom qui se termine par `:<espace>`). Les autres espaces, les réglages communs (thème, taille du texte)
  et les fichiers de sauvegarde de l'utilisateur ne sont jamais touchés. La **suppression volontaire des données réelles** exige de
  saisir un mot de confirmation ; la réinitialisation rapide ne concerne que Démonstration et Test.
- Les sites d'une même adresse de base partagent l'espace de noms IndexedDB : tout nom de base est donc préfixé `kombien-`.
- Conventions pour les futures tables (`src/storage/types.ts`) : identifiants UUID stables, suppression « douce » (`supprimeLe`),
  `revision` croissante (prépare la synchronisation), montants en **centimes entiers**, dates du **calendrier local** `AAAA-MM-JJ`.

### Deux familles de copies (à ne jamais confondre)

| Famille | Où | Qui la crée | Durée de vie |
| --- | --- | --- | --- |
| **Mes sauvegardes** (fichiers `.kombien`) | Choisi par l'utilisateur (Fichiers, ordinateur…) | L'utilisateur | Illimitée. L'application ne les lit, ne les déplace et ne les supprime **jamais**. |
| **Copies de sécurité temporaires** | Base `kombien-meta`, table `instantanes` (une copie par espace, **non chiffrée**) | L'application, juste avant une restauration ou une migration | **30 jours** (provisoire), puis suppression automatique ; suppression manuelle possible à tout moment. |

- **Purge** (`storage/copies.ts`) : lancée au démarrage (`main.tsx`) et à chaque retour dans l'application (`visibilitychange`, `pageshow`, `focus` dans `app.tsx`),
  donc aussi après une très longue fermeture. Une copie datée du futur n'est pas purgée (horloge déréglée) ; une copie à la date illisible l'est ;
  rien n'est purgé pendant une opération protégée (`storage/operations.ts`).
- La purge n'a **aucun accès** aux fichiers exportés : elle ne travaille que dans `instantanes`.

### Mise à jour de la structure des données (sans perte)

Au démarrage (`main.tsx`, `storage/migration-donnees.ts`) :

1. **Diagnostic** de chaque espace sans le modifier : version trouvée sur l'appareil (`Dexie.exists`, puis ouverture dynamique).
2. Données **plus récentes** que l'application : **rien n'est modifié**, un écran explique qu'il faut mettre l'application à jour.
3. Données plus **anciennes** : **copie de sécurité temporaire** (motif « migration ») **avant** la migration, puis migration **tout ou rien** (une seule transaction).
   Pour le budget réel, un écran d'information accompagne la mise à jour (sauvegarde conseillée, bouton « Mettre à jour mes données »). Ensuite,
   la page « Sauvegarde » propose de **revenir aux données d'avant la mise à jour** tant que la copie temporaire existe. Démonstration et Test sont migrés sans écran.
   Limite connue : aucune vraie migration n'existe encore (une seule version de structure) ; cet écran sera exercé dans un vrai navigateur dès l'étape 3.
4. Les sauvegardes anciennes restent restaurables (migrations de contenu) ; le jeu d'essai `tests/fixtures/sauvegarde-etape-1.json` est une vraie sauvegarde de la version 0.1.0.

### Rangement des fichiers de sauvegarde (étape 1.2A)

`src/ui/enregistrer-fichier.ts` choisit **à l'exécution** le meilleur chemin disponible : fenêtre « Enregistrer sous » (`showSaveFilePicker`, ordinateur Chrome/Edge),
feuille de partage (`navigator.share`, **iPhone et iPad seulement**, et seulement si `canShare` accepte le fichier), sinon téléchargement. Un chemin refusé retombe sur le téléchargement.
Depuis la 0.1.3, « Transférer » ne tente plus le partage sur Android ni sur ordinateur : Chrome et Edge ne partagent qu'une liste fermée de types de fichiers (`.kombien` n'en fait pas partie) et `canShare()` répond « oui » à tort.
On ne contourne pas cette restriction en changeant le type ou l'extension du fichier. `src/platform/essai-partage.ts` ne sert qu'à une **mesure** (petit fichier texte sans donnée) dans les informations de dépannage.
Les rappels (`src/backup/rappels.ts`) sont de la logique pure testée avec une horloge simulée. Le journal de dépannage (`src/platform/depannage.ts`) reste dans `sessionStorage`
(40 lignes au plus, aucune donnée personnelle, jamais envoyé).

### Ouverture directe d'un fichier sur ordinateur (étape 1.2B, lot B1)

Le manifeste déclare `file_handlers` (`.kombien`). Quand le système ouvre l'application avec un fichier, `src/platform/fichier-recu.ts` (installé dans `main.tsx`) lit le fichier via `launchQueue`,
le garde **en mémoire seulement** (jamais stocké, jamais envoyé) et ouvre la page « Récupérer mes données » (`#/sauvegarde/recuperer`). La page le prend une fois et lance **le même parcours** qu'un fichier choisi à la main :
aucune restauration sans mot de passe, vérification et confirmation. Le nom du fichier n'est jamais lu pour décider quoi que ce soit. Fonction ordinateur seulement ; hors ordinateur, rien ne change.

### Réception par « Partager » sur Android (étape 1.2B, lot B2, expérimental)

Le manifeste déclare `share_target` (POST multipart vers `partage-recu`). GitHub Pages ne sait pas traiter un POST : le **service worker** (`src/sw.ts`) l'intercepte, garde le premier fichier dans le cache temporaire `kombien-partage-recu`
(constantes dans `src/platform/partage-constantes.ts`) et redirige vers `?partage=1#/sauvegarde/recuperer`. Au démarrage, `installerReceptionPartage()` (`src/platform/fichier-recu.ts`) lit le fichier, **vide le cache**, retire le paramètre
et dépose le fichier pour « Récupérer mes données » (même parcours qu'un fichier choisi : jamais de restauration automatique). Sans paramètre `?partage=`, tout fichier resté dans le cache est supprimé. Les lancements du double-clic séparés de moins de 3 s
sont regroupés (premier fichier gardé, avertissement) : Windows lance l'application une fois par fichier.

### Faire évoluer la structure (étapes suivantes)

1. `src/storage/db.ts` : ajouter une entrée à `VERSIONS_STRUCTURE` (`version`, `stores`, `upgrade`).
2. `src/storage/migrations/index.ts` : augmenter `VERSION_SCHEMA_ACTUELLE` et ajouter `MIGRATIONS_DONNEES[N]` (anciennes sauvegardes).
3. Ajouter un test qui prouve que rien n'est perdu. Un test automatique vérifie que les deux côtés restent d'accord.
4. Garder `tests/fixtures/sauvegarde-etape-1.json` restaurable (test `compatibilite-sauvegardes`).

## Application installable et mises à jour

- Manifeste généré par `vite-plugin-pwa` (nom, icônes « any » et « maskable », `scope` et `start_url` = `/budget-app/`).
- Le service worker **précache** tous les fichiers : l'application s'ouvre sans connexion dès la première visite complète.
- **Mise à jour en deux temps** : la nouvelle version est téléchargée et **attend**. Un bandeau propose « Mettre à jour » ;
  la page se recharge uniquement après le choix de l'utilisateur (`SKIP_WAITING`). Aucune mise à jour au milieu d'une saisie.
- Android et ordinateur : bouton d'installation du navigateur. iPhone/iPad : instructions « Partager > Sur l'écran d'accueil »
  (Safari n'a pas d'invitation automatique).

## Sécurité

- Aucune donnée n'est envoyée : pas de serveur, pas de statistiques, pas de police d'écriture externe.
- **Politique de sécurité du contenu** (balise `meta` ajoutée à la version construite) : la page ne charge que ses propres fichiers, sans script « en ligne » ni ressource extérieure ; cela limite fortement les risques d'injection de code.
- Sauvegardes chiffrées de bout en bout sur l'appareil (voir `format-sauvegarde.md`).
- Les données stockées dans l'appareil par le navigateur **ne sont pas chiffrées** : l'application ne prétend jamais le contraire (D9).
- Contrôle automatique contre les données personnelles dans le dépôt public (`npm run garde-donnees`, exécuté par la CI).
- Contrôle `npm audit --omit=dev` (composants livrés) dans la CI ; Dependabot **propose** des mises à jour, sans jamais les fusionner ; `SECURITY.md` explique le signalement privé.
- Les **copies de sécurité temporaires** sont, comme les données de l'appareil, **non chiffrées** (voir ci-dessus : durée limitée, suppression possible à tout moment).

## Accessibilité et identité

- Contrôle automatique **axe-core** (`@axe-core/playwright`, outil de test uniquement, non livré) sur les écrans principaux, en clair et en sombre.
- Palette claire et sombre définie dans `ui/styles.css`, contrastes vérifiés par `tests/unit/contraste.test.ts` (WCAG AA).
- Nom, slogan, accroche et couleurs de fond : **un seul fichier**, `config/identite.ts`, repris par `index.html` (greffon `kombien-identite` dans `vite.config.ts`), le manifeste et les textes.

## Droits d'accès (Gratuit / Premium)

`src/config/entitlements.ts` liste les fonctionnalités et leur palier. **En V1, tout est « gratuit » et rien n'est verrouillé**
(un test le garantit). Ce fichier sert seulement à préparer l'architecture ; aucun paiement n'existe.
