# Format du fichier de sauvegarde « .kombien »

Version du format : **1**. Nom de fichier proposé : `budget-<espace>-AAAA-MM-JJ.kombien`
(par exemple `budget-reel-2026-12-04.kombien`, date du calendrier local de l'utilisateur).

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
7. Avant tout remplacement : **copie de sécurité** conservée sur l'appareil, **écriture « tout ou rien »** (une seule transaction),
   et possibilité d'**annuler la restauration**.

## Mot de passe oublié

**Aucune récupération n'est possible** : ni nous ni personne ne peut rouvrir la sauvegarde. L'application l'écrit clairement
avant chaque création de sauvegarde. Le **verrou** de l'application (prévu plus tard) sera présenté comme un verrouillage d'écran,
**jamais** comme un chiffrement des données stockées dans l'appareil (décision D9).
