// Conversion entre octets et texte base64 (sans dépendance).

const TAILLE_LOT = 0x8000;

export function octetsVersBase64(octets: Uint8Array): string {
  let binaire = '';
  for (let i = 0; i < octets.length; i += TAILLE_LOT) {
    binaire += String.fromCharCode(...octets.subarray(i, i + TAILLE_LOT));
  }
  return btoa(binaire);
}

/** Retourne null si le texte n'est pas du base64 valide. */
export function base64VersOctets(texte: string): Uint8Array | null {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(texte) || texte.length % 4 !== 0) {
    return null;
  }
  try {
    const binaire = atob(texte);
    const octets = new Uint8Array(binaire.length);
    for (let i = 0; i < binaire.length; i += 1) {
      octets[i] = binaire.charCodeAt(i);
    }
    return octets;
  } catch {
    return null;
  }
}
