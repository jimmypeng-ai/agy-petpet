import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { STARTER_TEMPLATES } from '../templates.js';
import { validateFlatZipEntries, validateOpenPetsManifest, validateSimpleManifest } from '../validator.js';
import { buildOpenPetsZip, inspectOpenPetsZip } from '../zip.js';

describe('Validator & ZIP builder', () => {
  it('accepts valid v2 OpenPets manifest and dimensions', () => {
    const res = validateOpenPetsManifest(
      {
        id: 'cloud-slime',
        displayName: 'Cloud Slime',
        description: 'Squishy mint slime',
        spritesheetPath: 'spritesheet.webp',
        spriteVersionNumber: 2,
        gazeAnchor: { x: 0.5, y: 0.45 },
      },
      { width: 1536, height: 2288 },
    );
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it('rejects mismatched spritesheet dimensions and invalid ids', () => {
    const res = validateOpenPetsManifest(
      {
        id: 'Bad_ID',
        displayName: '',
        description: 'desc',
        spritesheetPath: 'spritesheet.webp',
        spriteVersionNumber: 2,
      },
      { width: 1536, height: 1872 },
    );
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('builds and inspects a valid flat OpenPets ZIP', () => {
    const fakeWebp = new Uint8Array([0x52, 0x49, 0x46, 0x46]);
    const zip = buildOpenPetsZip(
      {
        id: 'pixel-bot',
        displayName: 'Pixel Bot',
        description: 'Tiny coding bot',
        spritesheetPath: 'spritesheet.webp',
        spriteVersionNumber: 2,
      },
      fakeWebp,
    );

    const inspected = inspectOpenPetsZip(zip);
    expect(inspected.manifest.id).toBe('pixel-bot');
    expect(inspected.entries.sort()).toEqual(['pet.json', 'spritesheet.webp']);
    expect(Array.from(inspected.spritesheetBytes)).toEqual([0x52, 0x49, 0x46, 0x46]);
  });

  it('rejects nested folder inside ZIP', () => {
    const nestedZip = zipSync({
      'my-pet/pet.json': strToU8(
        JSON.stringify({
          id: 'my-pet',
          displayName: 'My Pet',
          description: 'desc',
          spritesheetPath: 'spritesheet.webp',
        }),
      ),
      'my-pet/spritesheet.webp': new Uint8Array([1, 2, 3]),
    });

    const entryCheck = validateFlatZipEntries(['my-pet/pet.json', 'my-pet/spritesheet.webp'], 'spritesheet.webp');
    expect(entryCheck.valid).toBe(false);
    expect(() => inspectOpenPetsZip(nestedZip)).toThrow();
  });

  it('validates all built-in starter templates', () => {
    expect(STARTER_TEMPLATES.length).toBe(30);
    for (const tpl of STARTER_TEMPLATES) {
      const check = validateSimpleManifest(tpl.manifest);
      expect(check.valid, `${tpl.manifest.id}: ${check.errors.join(', ')}`).toBe(true);
      for (const slot of Object.keys(tpl.manifest.states) as Array<keyof typeof tpl.manifest.states>) {
        if (tpl.manifest.states[slot]) {
          expect(tpl.svgs[slot], `${tpl.manifest.id} missing SVG for ${slot}`).toBeTruthy();
        }
      }
    }
  });
});
