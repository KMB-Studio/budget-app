import { describe, expect, it } from 'vitest';
import { RegistreOriginesEpargne } from '../../../src/engine/epargne-origines';
import type { Morceau } from '../../../src/engine/deplacements';

// Vérification supplémentaire du registre réel, pas une preuve du moteur financier complet.
// Générateur reproductible, uniquement des centimes fictifs.
describe('2C-3 : conservation locale de la provenance', () => {
  it('20 000 chaînes de 12 opérations, chaque origine conservée au centime', () => {
    let seed = 0x2c300001;
    const suivant = (n: number) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed % n;
    };
    const comptes = ['A', 'B', 'C', undefined] as const;
    const but = (m: Morceau) => m.origine % 2 === 0;
    for (let chaine = 0; chaine < 20000; chaine++) {
      const registre = new RegistreOriginesEpargne();
      const solde = [0, 0, 0, 0, 0, 0];
      for (let etape = 0; etape < 12; etape++) {
        const operation = suivant(5), compte = comptes[suivant(comptes.length)], origine = suivant(solde.length), montant = suivant(12000) + 1;
        if (operation <= 1) {
          registre.entrer(compte, [{ origine, montant }]);
          solde[origine]! += montant;
        } else if (operation === 2 || operation === 3) {
          const r = registre.sortir(compte, montant, but);
          if (r.pris.reduce((n, m) => n + m.montant, 0) + r.manque !== montant) throw new Error('Montant de retrait non conservé');
          for (const m of r.pris) solde[m.origine]! -= m.montant;
        } else {
          const de = suivant(3), vers = (de + 1 + suivant(2)) % 3;
          registre.transferer(comptes[de]!, comptes[vers]!, montant, but);
        }
        const attendu = solde.flatMap((m, j) => m === 0 ? [] : [{ origine: j, montant: m }]);
        const obtenu = registre.global().sort((a,b) => a.origine - b.origine);
        if (JSON.stringify(attendu) !== JSON.stringify(obtenu) || obtenu.some(m => m.montant <= 0)) {
          throw new Error(`Provenance non conservée : chaîne ${chaine}, opération ${etape}`);
        }
      }
    }
    expect(true).toBe(true);
  }, 30000);
});
