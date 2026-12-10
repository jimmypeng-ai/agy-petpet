import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ACTION_ROW_TRANSLATIONS,
  BUILTIN_SKIN_NAMES,
  CANONICAL_SKIN_THEMES,
  LOCOMOTION_LABELS,
  PET_LOCOMOTION_PROFILES,
  SHARED_UI_LABELS,
  SKIN_THEME_TRANSLATIONS,
  SUPPORTED_LANGUAGE_SETTINGS,
  SUPPORTED_PET_LOCALES,
  V2_ROW_SPECS,
  formatPhotoQualityReason,
  getSharedUiLabels,
  normalizePetLanguageSetting,
  resolvePetLanguageSetting,
  resolvePetLocale,
  translateActionRow,
  translateExpressionSlot,
  translateLocomotionProfile,
  translateMotionIntensity,
  translateReactionBubble,
  translateSkinName,
  translateSkinTheme,
  translateStyleEffect,
} from '../src/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('PetPet Engine i18n', () => {
  it('resolves locale codes accurately (zh* -> zh-CN, ja* -> ja, default -> en)', () => {
    expect(resolvePetLocale('zh')).toBe('zh-CN');
    expect(resolvePetLocale('zh-CN')).toBe('zh-CN');
    expect(resolvePetLocale('zh-Hans-CN')).toBe('zh-CN');
    expect(resolvePetLocale('zh_TW')).toBe('zh-CN');
    expect(resolvePetLocale('  ZH-HK  ')).toBe('zh-CN');

    expect(resolvePetLocale('ja')).toBe('ja');
    expect(resolvePetLocale('ja-JP')).toBe('ja');
    expect(resolvePetLocale('  JA_jp ')).toBe('ja');

    expect(resolvePetLocale('en')).toBe('en');
    expect(resolvePetLocale('en-US')).toBe('en');
    expect(resolvePetLocale('fr-FR')).toBe('en');
    expect(resolvePetLocale('ko-KR')).toBe('en');
    expect(resolvePetLocale('')).toBe('en');
    expect(resolvePetLocale('   ')).toBe('en');
    expect(resolvePetLocale(null)).toBe('en');
    expect(resolvePetLocale(undefined)).toBe('en');
  });

  it('normalizes and resolves PetLanguageSetting including system preference', () => {
    expect(SUPPORTED_PET_LOCALES).toEqual(['zh-CN', 'en', 'ja']);
    expect(SUPPORTED_LANGUAGE_SETTINGS).toEqual(['system', 'zh-CN', 'en', 'ja']);

    expect(normalizePetLanguageSetting(undefined)).toBe('system');
    expect(normalizePetLanguageSetting('system')).toBe('system');
    expect(normalizePetLanguageSetting('zh-Hans')).toBe('zh-CN');
    expect(normalizePetLanguageSetting('ja-JP')).toBe('ja');
    expect(normalizePetLanguageSetting('en-GB')).toBe('en');
    expect(normalizePetLanguageSetting('unknown')).toBe('system');

    expect(resolvePetLanguageSetting('system', 'zh-Hans-CN')).toBe('zh-CN');
    expect(resolvePetLanguageSetting('system', 'ja-JP')).toBe('ja');
    expect(resolvePetLanguageSetting('system', 'de-DE')).toBe('en');
    expect(resolvePetLanguageSetting('ja', 'zh-CN')).toBe('ja');
    expect(resolvePetLanguageSetting('en', 'ja-JP')).toBe('en');
  });

  it('provides complete trilingual translations for all 10 skin themes (True 3D + 9 registry themes)', () => {
    const registryPath = path.resolve(__dirname, '../../../skins/registry.json');
    const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8')) as {
      skins: Array<{ id: string; theme: string }>;
    };
    const registryThemes = Array.from(new Set(registry.skins.map((s) => s.theme)));
    expect(registryThemes.length).toBe(9);
    expect(CANONICAL_SKIN_THEMES.length).toBe(10);
    expect(CANONICAL_SKIN_THEMES[0]).toBe('原生真 3D 精选');
    for (const theme of registryThemes) {
      expect(CANONICAL_SKIN_THEMES).toContain(theme);
    }

    const zhKeys = Object.keys(SKIN_THEME_TRANSLATIONS['zh-CN']).sort();
    const enKeys = Object.keys(SKIN_THEME_TRANSLATIONS.en).sort();
    const jaKeys = Object.keys(SKIN_THEME_TRANSLATIONS.ja).sort();
    expect(enKeys).toEqual(zhKeys);
    expect(jaKeys).toEqual(zhKeys);
    expect(zhKeys.length).toBe(10);

    for (const locale of SUPPORTED_PET_LOCALES) {
      for (const theme of CANONICAL_SKIN_THEMES) {
        const label = translateSkinTheme(theme, locale);
        expect(label.trim().length).toBeGreaterThan(0);
      }
      expect(translateSkinTheme('全部', locale).length).toBeGreaterThan(0);
      expect(translateSkinTheme('Unknown Custom Theme', locale)).toBe('Unknown Custom Theme');
    }

    // All 54 registry skins + 6 procedural 3D skins have trilingual names
    for (const skin of registry.skins) {
      for (const locale of SUPPORTED_PET_LOCALES) {
        expect(BUILTIN_SKIN_NAMES[locale][skin.id]).toBeTruthy();
        expect(translateSkinName(skin.id, locale)).toBe(BUILTIN_SKIN_NAMES[locale][skin.id]);
      }
    }
    for (const id3d of [
      'clay-slime-3d',
      'voxel-shiba-3d',
      'clay-capy-3d',
      'voxel-cat-3d',
      'clay-bunny-3d',
      'voxel-dragon-3d',
    ]) {
      for (const locale of SUPPORTED_PET_LOCALES) {
        expect(BUILTIN_SKIN_NAMES[locale][id3d]).toBeTruthy();
      }
    }
    expect(translateSkinName('custom-user-cat', 'en', 'Mochi')).toBe('Mochi');
  });

  it('provides complete trilingual labels for OpenPets v2 action rows R0-R10', () => {
    expect(V2_ROW_SPECS.length).toBe(11);
    const zhRows = Object.keys(ACTION_ROW_TRANSLATIONS['zh-CN']).sort();
    const enRows = Object.keys(ACTION_ROW_TRANSLATIONS.en).sort();
    const jaRows = Object.keys(ACTION_ROW_TRANSLATIONS.ja).sort();
    expect(enRows).toEqual(zhRows);
    expect(jaRows).toEqual(zhRows);

    for (const spec of V2_ROW_SPECS) {
      for (const locale of SUPPORTED_PET_LOCALES) {
        const label = translateActionRow(spec.id, locale);
        expect(label, `missing ${locale} label for R${spec.row} (${spec.id})`).toBeTruthy();
      }
    }
  });

  it('provides complete trilingual locomotion labels and shared UI labels with full key parity', () => {
    expect(PET_LOCOMOTION_PROFILES.length).toBe(6);
    for (const profile of PET_LOCOMOTION_PROFILES) {
      for (const locale of SUPPORTED_PET_LOCALES) {
        expect(translateLocomotionProfile(profile, locale).trim().length).toBeGreaterThan(0);
      }
    }
    expect(Object.keys(LOCOMOTION_LABELS.en).sort()).toEqual(
      Object.keys(LOCOMOTION_LABELS['zh-CN']).sort(),
    );
    expect(Object.keys(LOCOMOTION_LABELS.ja).sort()).toEqual(
      Object.keys(LOCOMOTION_LABELS['zh-CN']).sort(),
    );

    const baseUiKeys = Object.keys(SHARED_UI_LABELS['zh-CN']).sort();
    expect(Object.keys(SHARED_UI_LABELS.en).sort()).toEqual(baseUiKeys);
    expect(Object.keys(SHARED_UI_LABELS.ja).sort()).toEqual(baseUiKeys);

    for (const locale of SUPPORTED_PET_LOCALES) {
      const ui = getSharedUiLabels(locale);
      for (const key of baseUiKeys) {
        expect(ui[key as keyof typeof ui].trim().length).toBeGreaterThan(0);
      }
      expect(translateExpressionSlot('default', locale).label.length).toBeGreaterThan(0);
      expect(translateMotionIntensity('bouncy', locale).length).toBeGreaterThan(0);
      expect(translateStyleEffect('sticker', locale).length).toBeGreaterThan(0);
      expect(translateReactionBubble('done', locale).length).toBeGreaterThan(0);
      expect(formatPhotoQualityReason('low-res', 120, 120, locale)).toContain('120×120');
    }
  });
});
