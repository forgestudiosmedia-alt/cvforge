import { describe, expect, it } from 'vitest';

// Oikean rahan tila pyydetty, mutta lukkoa ei ole avattu.
process.env.MONEY_MODE = 'real';
process.env.LICENSE_JURISDICTION = 'TEST';
process.env.LICENSE_NUMBER = 'TEST-1';
delete process.env.REAL_MONEY_UNLOCK;

const { config, assertConfigValid } = await import('../server/config.js');

describe('oikean rahan lukko', () => {
  it('ilman lukon avausta palvelin pysyy leikkirahassa eikä käynnisty', () => {
    expect(config.moneyMode).toBe('play');
    expect(() => assertConfigValid()).toThrow(/REAL_MONEY_UNLOCK/);
  });
});
