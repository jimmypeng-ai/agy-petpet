# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `0.1.x` | Yes       |

## Local Security Boundaries

PetPet runs locally on macOS and follows strict least-privilege defaults:

1. **Loopback HTTP Studio Bridge (`127.0.0.1:19823`)**:
   - Binds strictly to `127.0.0.1` (not `0.0.0.0`).
   - Enforces `Origin` validation and requires `X-PetPet-Studio: 1` on `POST` endpoints (`/ai-cutout`, `/apply-local-skin`, `/ai-hatch`).
2. **Local IPC Sockets (`~/.petpet/*.sock`)**:
   - User-owned Unix domain sockets created under `~/.petpet/` for Antigravity hooks and sidecar status updates.
3. **Archive & Path Safety**:
   - Skin ZIP imports inspect entries via `zipinfo` prior to extraction and reject absolute paths or `..` traversal segments.
   - Personal photos and custom user skins stay inside `~/.petpet/local-skins/` and `~/.petpet/exports/` rather than entering the source tree.

## Reporting a Vulnerability

Please report security issues privately through GitHub Security Advisories rather than opening a public issue:

- https://github.com/jimmypeng-ai/agy-petpet/security/advisories/new
