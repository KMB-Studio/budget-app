// Affichage des dates en français (calendrier local de l'utilisateur).

const formatDateHeure = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

export function formaterDateHeure(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : formatDateHeure.format(date);
}

/** Nombre de jours entiers écoulés depuis une date ISO (0 si dans le futur ou invalide). */
export function joursDepuis(iso: string, maintenant: Date = new Date()): number {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return 0;
  }
  const ecart = maintenant.getTime() - date.getTime();
  return ecart > 0 ? Math.floor(ecart / 86_400_000) : 0;
}
