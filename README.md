# KOMBIEN

**Ton argent. Enfin clair.**

Application de gestion du budget familial, développée par KMB-Studio. Simple et accessible à tous.

Elle s'installe comme une application sur ordinateur, Android et iPhone, fonctionne **sans connexion**, garde vos données **sur votre appareil** (aucun compte, aucun lien avec
votre banque) et sait les **sauvegarder dans un fichier chiffré**.

**Adresse du site :** https://kmb-studio.github.io/budget-app/

> **État : étape 1 sur 8** — socle installable, stockage local, espaces isolés (budget réel, démonstration, test),
> sauvegarde et restauration chiffrées. Le suivi du budget lui-même (revenus, dépenses, reste du mois…) arrive aux étapes suivantes.

## Pour les développeurs

Prérequis : Node.js 22 ou plus récent.

```bash
npm ci                 # installe les dépendances
npm run dev            # lance l'application en local (http://localhost:5173/budget-app/)
npm run verifier       # contrôle des données personnelles + types + tests unitaires
npm run test:e2e       # tests dans un vrai navigateur (Chromium) : ordinateur et téléphone
npm run build          # construit le site dans dist/
npm run preview        # sert le site construit (http://localhost:4173/budget-app/)
```

Au premier lancement des tests navigateur : `npx playwright install chromium`.

## Où trouver quoi

| Sujet | Fichier |
| --- | --- |
| Décisions du propriétaire (D1 à D14, Q1 à Q9, C1 à C7) | [docs/decisions.md](docs/decisions.md) |
| Règles financières de référence | [docs/regles-financieres-v1.md](docs/regles-financieres-v1.md) |
| Architecture et conventions | [docs/architecture.md](docs/architecture.md) |
| Format du fichier de sauvegarde | [docs/format-sauvegarde.md](docs/format-sauvegarde.md) |
| Essais à faire sur vos appareils (étape 1) | [docs/etape-1-recette.md](docs/etape-1-recette.md) |
| Consignes de travail | [CLAUDE.md](CLAUDE.md) |

## Règles importantes

- **Aucune donnée personnelle dans ce dépôt public.** Un contrôle automatique (`npm run garde-donnees`) bloque les exports,
  photos, secrets, IBAN, numéros de carte et adresses e-mail réelles. Les jeux d'essai sont **inventés**.
- **Le nom de l'organisation et du dépôt font partie de l'adresse du site.** Les renommer fait perdre aux appareils
  leurs données locales : à éviter après la mise en service.
- **Droits d'auteur :** voir [COPYRIGHT.md](COPYRIGHT.md). Code propriétaire, tous droits réservés.
