// Règles du contrôle « aucune donnée personnelle dans GitHub » (décision D14 et contrainte du cahier des charges).
// Le dépôt est PUBLIC : un seul fichier de vraies données financières y serait visible par tout le monde.
// Ce contrôle s'exécute à chaque modification (voir .github/workflows/ci.yml) et bloque la fusion s'il trouve un problème.

/** Extensions qui contiennent presque toujours des données personnelles ou des secrets. */
export const EXTENSIONS_INTERDITES = [
  '.kombien',
  '.csv',
  '.tsv',
  '.xlsx',
  '.xls',
  '.ods',
  '.ofx',
  '.qif',
  '.pdf',
  '.heic',
  '.heif',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.bmp',
  '.tif',
  '.tiff',
  '.pem',
  '.key',
  '.p12',
  '.pfx',
  '.sqlite',
  '.db',
];

/** Seuls ces dossiers peuvent contenir des images (icônes de l'application, fabriquées par nous). */
export const DOSSIERS_IMAGES_AUTORISES = ['public/icons/'];
export const EXTENSIONS_IMAGES_AUTORISEES = ['.png', '.svg', '.ico'];

/** Domaines d'adresses e-mail acceptés dans le dépôt (exemples fictifs et adresses techniques). */
export const DOMAINES_EMAIL_AUTORISES = [
  'example.com',
  'example.org',
  'example.net',
  'exemple.fr',
  'users.noreply.github.com',
  'noreply.github.com',
  'anthropic.com',
];

/** Fichiers qui ne sont pas lus pour les motifs de texte (fichiers générés, très longs). */
const FICHIERS_NON_LUS = ['package-lock.json'];

const MOTIFS_SECRETS = [
  { nom: 'clé privée', motif: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { nom: 'jeton GitHub', motif: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{30,}\b/ },
  { nom: 'clé AWS', motif: /\bAKIA[0-9A-Z]{16}\b/ },
  { nom: 'clé API', motif: /\bsk-[A-Za-z0-9_-]{32,}\b/ },
  { nom: 'jeton Slack', motif: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/ },
];

/** Vérifie une clé IBAN avec sa clé de contrôle (modulo 97) : évite les fausses alertes. */
export function ibanValide(texte) {
  const iban = texte.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) {
    return false;
  }
  const deplace = iban.slice(4) + iban.slice(0, 4);
  let reste = 0;
  for (const caractere of deplace) {
    const valeur = /\d/.test(caractere) ? caractere : String(caractere.charCodeAt(0) - 55);
    for (const chiffre of valeur) {
      reste = (reste * 10 + Number(chiffre)) % 97;
    }
  }
  return reste === 1;
}

/** Vérifie un numéro de carte avec l'algorithme de Luhn. */
export function luhnValide(chiffres) {
  if (!/^\d{13,19}$/.test(chiffres) || /^(\d)\1+$/.test(chiffres)) {
    return false;
  }
  let somme = 0;
  let double = false;
  for (let i = chiffres.length - 1; i >= 0; i -= 1) {
    let n = Number(chiffres[i]);
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    somme += n;
    double = !double;
  }
  return somme % 10 === 0;
}

function extension(chemin) {
  const nom = chemin.split('/').pop() ?? '';
  const point = nom.lastIndexOf('.');
  return point <= 0 ? '' : nom.slice(point).toLowerCase();
}

function nomFichier(chemin) {
  return chemin.split('/').pop() ?? '';
}

/**
 * Contrôle d'après le NOM du fichier seulement.
 * @param {string} chemin chemin relatif au dépôt, avec des « / »
 * @returns {string[]} liste de problèmes (vide si tout va bien)
 */
export function analyserChemin(chemin) {
  const problemes = [];
  const ext = extension(chemin);
  const nom = nomFichier(chemin);

  if (nom === '.env' || nom.startsWith('.env.')) {
    if (nom !== '.env.example') {
      problemes.push('fichier de secrets (.env) interdit dans le dépôt');
    }
  }
  if (EXTENSIONS_INTERDITES.includes(ext)) {
    const estImageAutorisee =
      EXTENSIONS_IMAGES_AUTORISEES.includes(ext) && DOSSIERS_IMAGES_AUTORISES.some((d) => chemin.startsWith(d));
    if (!estImageAutorisee) {
      problemes.push(`type de fichier interdit (${ext}) : il pourrait contenir des données personnelles`);
    }
  }
  if (EXTENSIONS_IMAGES_AUTORISEES.includes(ext) && ext !== '.svg') {
    if (!DOSSIERS_IMAGES_AUTORISES.some((d) => chemin.startsWith(d))) {
      problemes.push(`image interdite hors de ${DOSSIERS_IMAGES_AUTORISES.join(', ')} (une photo de ticket pourrait s'y cacher)`);
    }
  }
  if (ext === '.svg' && !DOSSIERS_IMAGES_AUTORISES.some((d) => chemin.startsWith(d))) {
    problemes.push(`image SVG interdite hors de ${DOSSIERS_IMAGES_AUTORISES.join(', ')}`);
  }
  return problemes;
}

/**
 * Contrôle d'après le CONTENU d'un fichier texte.
 * @param {string} chemin chemin relatif au dépôt
 * @param {string} contenu texte du fichier
 * @returns {string[]} liste de problèmes
 */
export function analyserContenu(chemin, contenu) {
  const problemes = [];
  if (FICHIERS_NON_LUS.includes(nomFichier(chemin))) {
    return problemes;
  }

  for (const { nom, motif } of MOTIFS_SECRETS) {
    if (motif.test(contenu)) {
      problemes.push(`secret probable détecté (${nom})`);
    }
  }

  for (const trouve of contenu.matchAll(/\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,4})?\b/g)) {
    if (ibanValide(trouve[0])) {
      problemes.push(`IBAN valide détecté (« ${trouve[0].slice(0, 4)}… »)`);
    }
  }

  for (const trouve of contenu.matchAll(/\b(?:\d[ -]?){13,19}\b/g)) {
    const chiffres = trouve[0].replace(/[ -]/g, '');
    if (luhnValide(chiffres)) {
      problemes.push(`numéro de carte bancaire probable détecté (« ${chiffres.slice(0, 4)}… »)`);
    }
  }

  for (const trouve of contenu.matchAll(/[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g)) {
    const domaine = (trouve[1] ?? '').toLowerCase();
    if (!DOMAINES_EMAIL_AUTORISES.includes(domaine) && !/\.(?:png|svg|jpg|webp|woff2?)$/.test(domaine)) {
      problemes.push(`adresse e-mail réelle probable (« …@${domaine} ») : utilisez example.com`);
    }
  }

  // Jeux d'essai : tout fichier JSON de tests/fixtures doit se déclarer synthétique.
  if (chemin.startsWith('tests/fixtures/') && chemin.endsWith('.json')) {
    let objet;
    try {
      objet = JSON.parse(contenu);
    } catch {
      problemes.push('jeu d\'essai JSON illisible');
      return problemes;
    }
    if (objet === null || typeof objet !== 'object' || objet.synthetique !== true) {
      problemes.push('jeu d\'essai sans la mention "synthetique": true (données inventées uniquement)');
    }
  }
  return problemes;
}

/** Fichiers texte lus pour le contrôle du contenu. */
export function estFichierTexte(chemin) {
  return /\.(?:[cm]?[jt]sx?|json|md|css|html|ya?ml|txt|svg|gitignore|gitattributes|example)$/i.test(chemin) ||
    !chemin.split('/').pop()?.includes('.');
}
