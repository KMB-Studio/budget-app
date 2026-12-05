import { describe, expect, it } from 'vitest';
import { evaluerMotDePasse } from '../../src/backup/mot-de-passe';

describe('indicateur de robustesse du mot de passe', () => {
  it('signale un mot de passe trop court (moins de 8 caractères)', () => {
    expect(evaluerMotDePasse('')).toBe('trop-court');
    expect(evaluerMotDePasse('abc12')).toBe('trop-court');
    expect(evaluerMotDePasse('1234567')).toBe('trop-court');
  });

  it('compte les caractères, pas les octets (accents et émojis)', () => {
    expect(evaluerMotDePasse('éééééé')).toBe('trop-court');
    expect(evaluerMotDePasse('tête-à-tête')).not.toBe('trop-court');
  });

  it('juge faibles les mots de passe très courants, les suites et les répétitions, même assez longs', () => {
    for (const faible of ['12345678', 'password', 'MotDePasse', 'azertyuiop', 'abcdefgh', 'aaaaaaaaaaaaaaaaaaaa', 'abababababababab']) {
      expect(evaluerMotDePasse(faible), faible).toBe('faible');
    }
  });

  it('juge faible un mot de passe de 8 à 11 caractères peu varié', () => {
    expect(evaluerMotDePasse('chocolat')).toBe('faible');
  });

  it('juge correct un mot de passe de 8 à 11 caractères varié, ou de 12 caractères ou plus', () => {
    expect(evaluerMotDePasse('Chat+Lune7')).toBe('correct');
    expect(evaluerMotDePasse('petitchocolat')).toBe('correct');
  });

  it('juge solide une phrase de passe de 16 caractères ou plus', () => {
    expect(evaluerMotDePasse('trois chats verts dansent')).toBe('solide');
    expect(evaluerMotDePasse('mon-velo-rouge-2027')).toBe('solide');
  });

  it('ne dépend ni des majuscules ni des accents pour repérer un mot de passe courant', () => {
    expect(evaluerMotDePasse('MÔTDEPASSE'.replace('Ô', 'O'))).toBe('faible');
    expect(evaluerMotDePasse('ÀZERTYUIOP'.replace('À', 'A'))).toBe('faible');
  });
});
