# Format du fichier de sauvegarde « .kombien »

Version du format : **1** (inchangée par les étapes 1.1 et 1.2A ; la version 2, avec clé de secours, est prévue après l'étape 3 et lira toujours les fichiers de la version 1).
Nom de fichier proposé depuis la version 0.1.2 : `KOMBIEN-JJ-MM-AA-HHhMM.kombien` (Mon budget), `TEST-JJ-MM-AA-HHhMM.kombien` ou `DEMO-JJ-MM-AA-HHhMM.kombien`,
par exemple `KOMBIEN-06-12-26-14h30.kombien` (date et heure locales de l'utilisateur, aucune information personnelle).
Les anciens noms (`budget-reel-AAAA-MM-JJ.kombien`, version 0.1.1 et antérieures) restent restaurables : **la restauration ne lit jamais le nom du fichier**,
seulement son contenu (la date de création réelle est dans l'en-tête).

## Principe

Le fichier est un **texte JSON** composé d'un **en-tête lisible** et d'un **contenu chiffré**.
Tout se fait dans le navigateur, avec l'API WebCrypto : aucun serveur, aucune bibliothèque de chiffrement.

| Élément | Valeur |
| --- | --- |
| Chiffrement | AES-256-GCM (chiffrement authentifié, code de 128 bits) |
| Clé | Dérivée du mot de passe par PBKDF2-HMAC-SHA256, **600 000 itérations** (recommandation OWASP), sel aléatoire de 16 octets |
| Vecteur d'initialisation (IV) | 12 octets aléatoires, différents à chaque sauvegarde |
| Mot de passe | 8 caractères minimum ; normalisé Unicode (NFKC) avant dérivation, pour qu'un « é » saisi sur iPhone ou sur PC donne la même clé |
| En-tête | **Authentifié** (donnée associée d'AES-GCM) : le modifier fait échouer le déchiffrement |
| Compression | aucune (champ prévu pour plus tard) |

## Structure

```json
{
  "format": "kombien-sauvegarde",
  "versionFormat": 1,
  "algorithme": "AES-256-GCM",
  "derivation": { "nom": "PBKDF2-HMAC-SHA256", "iterations": 600000, "sel": "<base64, 16 octets>" },
  "iv": "<base64, 12 octets>",
  "compression": "aucune",
  "espace": "reel",
  "versionSchema": 1,
  "versionApplication": "0.1.0",
  "creeLe": "2026-12-04T20:30:00.000Z",
  "contenu": "<base64 : données chiffrées + code d'authentification>"
}
```

Le texte authentifié est l'en-tête (tous les champs sauf `contenu`) écrit dans un **ordre fixe** (fonction `enteteCanonique`),
quel que soit l'ordre des champs dans le fichier.

## Contenu (une fois déchiffré)

```json
{ "versionSchema": 1, "tables": { "parametres": [ { "cle": "...", "valeur": "..." } ] } }
```

Les dates et les données binaires (photos de tickets, plus tard) sont « étiquetées » avec la clé réservée `$kombien`
(`date`, `octets`, `blob`) pour être restituées sans perte. Les valeurs impossibles à conserver fidèlement (nombres infinis,
dates invalides, fonctions) font **échouer** la sauvegarde plutôt que d'être modifiées en silence.

## Règles à la restauration

1. Le fichier doit être un « kombien-sauvegarde » valide ; sinon : « Ce fichier n'est pas une sauvegarde KOMBIEN valide ».
2. **Format ou structure plus récents que l'application : refusés** (« mettez l'application à jour »).
3. **L'espace du fichier doit être celui où l'on restaure** : une sauvegarde de « Démonstration » ne peut pas remplacer « Mon budget ».
4. Itérations acceptées entre 1 000 et 10 000 000 (protège contre un fichier piégé qui bloquerait l'appareil).
5. Mauvais mot de passe, fichier abîmé ou en-tête modifié : **même message** (« Mot de passe incorrect, ou fichier abîmé »).
6. Les données des anciennes structures sont mises à niveau par les migrations (`src/storage/migrations/`).
7. Avant tout remplacement : **copie de sécurité temporaire** conservée sur l'appareil (30 jours, voir ci-dessous), **écriture « tout ou rien »**
   (une seule transaction), et possibilité d'**annuler la restauration**.

## Compatibilité des anciennes sauvegardes

**Toute sauvegarde créée par une version précédente doit rester restaurable.** Le test `tests/unit/compatibilite-sauvegardes.test.ts` restaure une
**vraie** sauvegarde de la version 0.1.0 (`tests/fixtures/sauvegarde-etape-1.json`, données inventées, conservée telle que la version 0.1.0 l'a produite)
et vérifie que toutes ses valeurs reviennent (texte, date, données binaires, listes). Les fichiers `.kombien` réels sont interdits dans le dépôt (contrôle des
données personnelles) : le jeu d'essai est donc un fichier JSON marqué `"synthetique": true`. Ne jamais le régénérer avec une version plus récente.

## Sauvegardes exportées et copies temporaires

- Les **sauvegardes exportées** (fichiers `.kombien`) appartiennent à l'utilisateur : l'application les crée, ne les relit que si l'utilisateur les choisit,
  et ne les supprime **jamais**. Aucune purge automatique ne les concerne.
- Les **copies de sécurité temporaires** sont des copies **internes** (non chiffrées, dans l'appareil) faites avant une restauration ou une mise à jour de structure.
  Elles sont visibles dans l'écran « Sauvegarde », supprimables à tout moment, et supprimées automatiquement après 30 jours (durée provisoire).
- La suppression volontaire des données réelles supprime aussi la copie temporaire de cet espace, mais **jamais** les fichiers exportés.

## Mot de passe oublié

**Aucune récupération n'est possible** : ni nous ni personne ne peut rouvrir la sauvegarde. L'application l'écrit clairement
avant chaque création de sauvegarde. Le **verrou** de l'application (prévu plus tard) sera présenté comme un verrouillage d'écran,
**jamais** comme un chiffrement des données stockées dans l'appareil (décision D9).
