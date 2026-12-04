import { describe, expect, it } from 'vitest';
import { detecterPlateforme, formaterTaille } from '../../src/platform/capabilities';

describe('détection de la plateforme', () => {
  it('reconnaît un iPhone', () => {
    expect(
      detecterPlateforme('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1', 5),
    ).toBe('ios');
  });

  it('reconnaît un iPad qui se présente comme un Mac', () => {
    expect(
      detecterPlateforme('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15', 5),
    ).toBe('ios');
  });

  it('ne confond pas un vrai Mac avec un iPad', () => {
    expect(
      detecterPlateforme('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15', 0),
    ).toBe('ordinateur');
  });

  it('reconnaît Android et un ordinateur', () => {
    expect(detecterPlateforme('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36', 5)).toBe('android');
    expect(detecterPlateforme('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36', 0)).toBe('ordinateur');
  });
});

describe('taille lisible', () => {
  it('écrit les tailles en français', () => {
    expect(formaterTaille(512)).toBe('512 octets');
    expect(formaterTaille(1536)).toMatch(/^1,5 Ko$/);
    expect(formaterTaille(5 * 1024 * 1024)).toBe('5 Mo');
  });
});
