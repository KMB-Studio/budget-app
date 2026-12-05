# Politique de sécurité

KOMBIEN est une application de gestion de budget. Ses données restent **sur l'appareil de l'utilisateur** : il n'y a ni serveur,
ni compte, ni statistiques. Une faille de sécurité n'est donc pas à prendre à la légère, même si l'application est jeune.

## Signaler une faille

**Ne publiez pas la faille dans une « issue » ou une « pull request » publique** : le dépôt est public, tout le monde la verrait.

Utilisez plutôt le signalement privé de GitHub :

1. Ouvrez l'onglet **« Security »** du dépôt <https://github.com/KMB-Studio/budget-app>.
2. Cliquez sur **« Report a vulnerability »** (« Signaler une vulnérabilité »).
3. Décrivez ce que vous avez observé, comment le reproduire et ce que cela permettrait (sans joindre de données personnelles réelles).

Le signalement n'est lu que par les responsables du dépôt. Nous répondons dès que possible et nous tenons l'auteur informé de la correction.

> **Pour le propriétaire du dépôt** : le signalement privé doit être activé une seule fois dans
> *Settings > Code security > Private vulnerability reporting > Enable*. Tant qu'il n'est pas activé, le bouton ci-dessus n'apparaît pas.

## Versions concernées

Seule la **dernière version publiée** sur <https://kmb-studio.github.io/budget-app/> reçoit des corrections de sécurité.
Les mises à jour de l'application sont proposées à l'utilisateur, qui les accepte quand il le souhaite.

## Ce que l'application garantit (et ne garantit pas)

- **Sauvegardes** : fichiers chiffrés (AES-256-GCM, clé dérivée du mot de passe par PBKDF2). Sans le mot de passe, **personne** ne peut les rouvrir.
- **Données stockées dans l'appareil** : elles ne sont **pas chiffrées** par l'application (c'est le navigateur qui les conserve). Le verrou prévu
  plus tard ne sera jamais présenté comme un chiffrement.
- **Copies de sécurité temporaires** : copies internes, **non chiffrées**, supprimées automatiquement au bout de 30 jours (délai provisoire) ;
  l'utilisateur peut les supprimer à tout moment. Les sauvegardes enregistrées par l'utilisateur ne sont jamais touchées.
- **Réseau** : aucune donnée n'est envoyée ; la page ne charge que ses propres fichiers (politique de sécurité du contenu).

Détails techniques : `docs/architecture.md` et `docs/format-sauvegarde.md`.

## Données personnelles dans le dépôt

Le dépôt est public : **aucune donnée financière personnelle**, aucun secret, aucune photo de ticket ni fichier de sauvegarde `.kombien` ne doit y figurer.
Un contrôle automatique (`npm run garde-donnees`) le vérifie à chaque proposition de modification. Si vous trouvez malgré tout une donnée personnelle
dans le dépôt, signalez-la **de façon privée** comme ci-dessus.

## Dépendances

Le contrôle `npm audit` des composants **livrés dans l'application** est exécuté à chaque proposition de modification et bloque en cas d'alerte
de gravité « modérée » ou plus. Dependabot propose des mises à jour sous forme de pull requests ; **aucune n'est fusionnée sans l'accord du propriétaire.**
