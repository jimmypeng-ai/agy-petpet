import {
  getSheetDimensions,
  type OpenPetsManifest,
  type SimplePackManifest,
  type SpriteVersion,
} from './spec.js';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export const PET_ID_REGEX = /^[a-z0-9][a-z0-9-]{1,47}$/;

export function validateOpenPetsManifest(
  manifest: unknown,
  actualDimensions?: { width: number; height: number },
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!manifest || typeof manifest !== 'object') {
    return { valid: false, errors: ['pet.json must be a JSON object'], warnings };
  }

  const m = manifest as Partial<OpenPetsManifest>;

  if (typeof m.id !== 'string' || !PET_ID_REGEX.test(m.id)) {
    errors.push('id must match /^[a-z0-9][a-z0-9-]{1,47}$/');
  }
  if (typeof m.displayName !== 'string' || m.displayName.trim().length === 0) {
    errors.push('displayName must be a non-empty string');
  }
  if (typeof m.description !== 'string' || m.description.trim().length === 0) {
    errors.push('description must be a non-empty string');
  }
  if (m.spritesheetPath !== 'spritesheet.webp' && m.spritesheetPath !== 'spritesheet.png') {
    errors.push('spritesheetPath must be "spritesheet.webp" or "spritesheet.png"');
  }

  const version: SpriteVersion = m.spriteVersionNumber === 2 ? 2 : 1;
  if (m.spriteVersionNumber !== undefined && m.spriteVersionNumber !== 1 && m.spriteVersionNumber !== 2) {
    errors.push('spriteVersionNumber must be 1 or 2 when provided');
  }

  if (m.gazeAnchor !== undefined) {
    if (
      !m.gazeAnchor ||
      typeof m.gazeAnchor.x !== 'number' ||
      typeof m.gazeAnchor.y !== 'number' ||
      m.gazeAnchor.x < 0 ||
      m.gazeAnchor.x > 1 ||
      m.gazeAnchor.y < 0 ||
      m.gazeAnchor.y > 1
    ) {
      errors.push('gazeAnchor must have numeric x and y in [0, 1]');
    }
  }

  if (actualDimensions) {
    const expected = getSheetDimensions(version);
    if (actualDimensions.width !== expected.width || actualDimensions.height !== expected.height) {
      errors.push(
        `Spritesheet dimensions ${actualDimensions.width}x${actualDimensions.height} do not match v${version} expected ${expected.width}x${expected.height}`,
      );
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateSimpleManifest(manifest: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!manifest || typeof manifest !== 'object') {
    return { valid: false, errors: ['pet.json must be a JSON object'], warnings };
  }

  const m = manifest as Partial<SimplePackManifest>;

  if (typeof m.id !== 'string' || !PET_ID_REGEX.test(m.id)) {
    errors.push('id must match /^[a-z0-9][a-z0-9-]{1,47}$/');
  }
  if (typeof m.displayName !== 'string' || m.displayName.trim().length === 0) {
    errors.push('displayName must be a non-empty string');
  }
  if (typeof m.description !== 'string' || m.description.trim().length === 0) {
    errors.push('description must be a non-empty string');
  }
  if (m.format !== 'simple') {
    errors.push('format must be "simple"');
  }
  if (typeof m.author !== 'string' || m.author.trim().length === 0) {
    errors.push('author is required for open-source skin packs');
  }
  if (typeof m.license !== 'string' || m.license.trim().length === 0) {
    errors.push('license is required (e.g. "CC0-1.0" or "CC-BY-4.0")');
  }
  if (!m.states || typeof m.states.default !== 'string' || m.states.default.trim().length === 0) {
    errors.push('states.default image path is required');
  } else {
    for (const [slot, relPath] of Object.entries(m.states)) {
      if (relPath === undefined) continue;
      if (typeof relPath !== 'string' || relPath.includes('..') || relPath.startsWith('/')) {
        errors.push(`states.${slot} must be a safe relative filename`);
      }
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateFlatZipEntries(entryNames: string[], spritesheetPath: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const name of entryNames) {
    if (name.includes('/') || name.includes('\\') || name.includes('..')) {
      errors.push(`ZIP entry "${name}" must be at archive root without enclosing folder`);
    }
  }

  if (!entryNames.includes('pet.json')) {
    errors.push('ZIP archive missing root "pet.json"');
  }
  if (!entryNames.includes(spritesheetPath)) {
    errors.push(`ZIP archive missing root "${spritesheetPath}"`);
  }

  return { valid: errors.length === 0, errors, warnings };
}
