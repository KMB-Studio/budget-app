import { describe, expect, it } from 'vitest';
import { estAutorise, FONCTIONNALITES, PALIER_UTILISATEUR, type Fonctionnalite } from '../../src/config/entitlements';

// Décision D13 : aucun paiement, aucun abonnement et aucun verrou Premium en version 1.
describe('droits d\'accès (version 1)', () => {
  it('ne bloquent aucune fonctionnalité', () => {
    for (const nom of Object.keys(FONCTIONNALITES) as Fonctionnalite[]) {
      expect(estAutorise(nom), `la fonctionnalité « ${nom} » est bloquée`).toBe(true);
    }
  });

  it('ne réservent aucune fonctionnalité au Premium', () => {
    expect(Object.values(FONCTIONNALITES).every((palier) => palier === 'gratuit')).toBe(true);
    expect(PALIER_UTILISATEUR).toBe('gratuit');
  });
});
