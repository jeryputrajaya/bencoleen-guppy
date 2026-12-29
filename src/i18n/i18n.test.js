import { describe, expect, it } from 'vitest';
import { translations } from './translations.js';
import { normalizeLanguage, DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from './index.jsx';

describe('translation dictionary', () => {
  it('has entries', () => {
    expect(Object.keys(translations).length).toBeGreaterThan(50);
  });

  it('every key has complete id and en text', () => {
    for (const [key, entry] of Object.entries(translations)) {
      expect(entry.id, `missing id for ${key}`).toBeTruthy();
      expect(entry.en, `missing en for ${key}`).toBeTruthy();
      expect(entry.id).toBe(key);
    }
  });
});

describe('normalizeLanguage', () => {
  it('defaults to Indonesian', () => {
    expect(DEFAULT_LANGUAGE).toBe('id');
    expect(normalizeLanguage(null)).toBe('id');
    expect(normalizeLanguage('')).toBe('id');
    expect(normalizeLanguage('fr')).toBe('id');
  });

  it('accepts supported languages case-insensitively', () => {
    expect(SUPPORTED_LANGUAGES).toEqual(['id', 'en']);
    expect(normalizeLanguage('en')).toBe('en');
    expect(normalizeLanguage('EN')).toBe('en');
    expect(normalizeLanguage('id-ID')).toBe('id');
    expect(normalizeLanguage('en-US')).toBe('en');
  });
});
