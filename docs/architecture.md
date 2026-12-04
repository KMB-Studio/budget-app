# Architecture (étape 1)

## Vue d'ensemble

```
src/
  main.tsx, app.tsx        démarrage et assemblage (état global, espaces, préférences)
  config/                  nom, version, entitlements (Gratuit/Premium, tout est gratuit en V1)
  platform/                installation (PWA), mises à jour du service worker, détection iPhone/Android, stockage durable
  sw.ts                    service worker écrit à la main (précache, mise à jour en deux temps)
  storage/                 bases locales (Dexie), espaces, préférences, migrations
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
  (espace actif, thème, taille du texte, date de dernière sauvegarde, copie de sécurité avant restauration).
- **Les espaces ne se mélangent jamais** : noms de bases différents, bandeau permanent en démonstration et en test, sauvegardes
  étiquetées par espace et restauration croisée refusée. Le budget réel ne peut pas être effacé depuis les réglages.
- Les sites d'une même adresse de base partagent l'espace de noms IndexedDB : tout nom de base est donc préfixé `kombien-`.
- Conventions pour les futures tables (`src/storage/types.ts`) : identifiants UUID stables, suppression « douce » (`supprimeLe`),
  `revision` croissante (prépare la synchronisation), montants en **centimes entiers**, dates du **calendrier local** `AAAA-MM-JJ`.

### Faire évoluer la structure (étapes suivantes)

1. `src/storage/db.ts` : ajouter `this.version(N).stores({...}).upgrade(...)`.
2. `src/storage/migrations/index.ts` : augmenter `VERSION_SCHEMA_ACTUELLE` et ajouter `MIGRATIONS_DONNEES[N]` (anciennes sauvegardes).
3. Ajouter un test qui prouve que rien n'est perdu. Un test automatique vérifie que les deux côtés restent d'accord.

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

## Droits d'accès (Gratuit / Premium)

`src/config/entitlements.ts` liste les fonctionnalités et leur palier. **En V1, tout est « gratuit » et rien n'est verrouillé**
(un test le garantit). Ce fichier sert seulement à préparer l'architecture ; aucun paiement n'existe.
