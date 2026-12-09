import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { OpenPetsManifest, SimplePackManifest } from './spec.js';
import { validateFlatZipEntries, validateOpenPetsManifest, validateSimpleManifest } from './validator.js';

export function buildOpenPetsZip(manifest: OpenPetsManifest, spritesheetBytes: Uint8Array): Uint8Array {
  const manifestValidation = validateOpenPetsManifest(manifest);
  if (!manifestValidation.valid) {
    throw new Error(`Invalid OpenPets manifest: ${manifestValidation.errors.join('; ')}`);
  }
  if (spritesheetBytes.byteLength === 0) {
    throw new Error('Spritesheet bytes cannot be empty');
  }

  const files: Record<string, Uint8Array> = {
    'pet.json': strToU8(JSON.stringify(manifest, null, 2) + '\n'),
    [manifest.spritesheetPath]: spritesheetBytes,
  };

  return zipSync(files, { level: 6 });
}

export function buildSimpleSourceZip(
  manifest: SimplePackManifest,
  assetFiles: Record<string, Uint8Array>,
): Uint8Array {
  const validation = validateSimpleManifest(manifest);
  if (!validation.valid) {
    throw new Error(`Invalid Simple manifest: ${validation.errors.join('; ')}`);
  }

  const files: Record<string, Uint8Array> = {
    'pet.json': strToU8(JSON.stringify(manifest, null, 2) + '\n'),
  };

  for (const [name, bytes] of Object.entries(assetFiles)) {
    if (name.includes('..') || name.startsWith('/')) {
      throw new Error(`Unsafe asset path: ${name}`);
    }
    files[name] = bytes;
  }

  return zipSync(files, { level: 6 });
}

export function unzipPackEntries(zipBytes: Uint8Array): Record<string, Uint8Array> {
  return unzipSync(zipBytes);
}

export function inspectOpenPetsZip(zipBytes: Uint8Array): {
  manifest: OpenPetsManifest;
  spritesheetBytes: Uint8Array;
  entries: string[];
} {
  const unpacked = unzipSync(zipBytes);
  const entries = Object.keys(unpacked);
  if (!unpacked['pet.json']) {
    throw new Error('ZIP archive missing pet.json');
  }
  const manifest = JSON.parse(strFromU8(unpacked['pet.json'])) as OpenPetsManifest;
  const manifestCheck = validateOpenPetsManifest(manifest);
  if (!manifestCheck.valid) {
    throw new Error(`Invalid pet.json: ${manifestCheck.errors.join('; ')}`);
  }
  const zipCheck = validateFlatZipEntries(entries, manifest.spritesheetPath);
  if (!zipCheck.valid) {
    throw new Error(`Invalid flat ZIP layout: ${zipCheck.errors.join('; ')}`);
  }
  return {
    manifest,
    spritesheetBytes: unpacked[manifest.spritesheetPath],
    entries,
  };
}
