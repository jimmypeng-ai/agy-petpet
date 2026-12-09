---
name: hatch-pet
description: >-
  Generate high-appeal custom desktop pet skins from a short text prompt or
  rescue a low-quality pet photo/sketch into a crisp 2-head chibi or 16-bit
  pixel mascot, automatically clean backgrounds, install to ~/.petpet/local-skins,
  hot-switch PetPetOverlay.app, and export a shareable ZIP pack.
---

# Hatch Pet Skill (一句话孵宠 & 低质实拍照萌化重绘)

Use this skill whenever the user wants to:
1. **Create a desktop pet from a text prompt** ("帮我做一个…像素桌宠 / 柴犬 / 奶龙").
2. **Rescue/stylize a low-quality, dim, blurry, or realistic-proportion pet photo** ("帮我把这张照片变成可爱的像素桌宠 / 这图太糊了帮我重画成宠物").
3. **Create a 5-expression skin pack** (`default`, `running`, `waiting`, `done`, `failed`).

Do **NOT** just downsample or chroma-key a dim, realistic phone photo directly—raw downsampling loses facial features and turns fur muddy. Always stylize/redraw into crisp desktop-pet proportions first.

---

## Visual Style Presets (Pick 1, or use user's choice)

1. **`pixel-game`（16-bit 亮色游戏像素，最推荐、最易传播）**
   - Crisp 16-bit SNES/GBA pixel art sprite mascot, **2-head chibi proportions** (large expressive head ~50% height, stubby paws, short body), **big glossy eyes with bright white pixel specular catchlights**, vibrant well-lit color palette, clean dark pixel outline (`#1A1C2C`) with zero stray pixels, front 3/4 view, centered inside a square `#FFFFFF` frame with 18% empty white margin on all sides.
2. **`chibi-sticker`（二头身 Q 版潮玩白边贴纸）**
   - Cute 2-head chibi vinyl toy / sticker illustration, clean bold cel-shaded dark-brown/slate outline, bright cheerful highlights, big sparkly eyes, full body centered on pure flat `#FFFFFF` background with 18% margin.
3. **`tamago-lcd`（复古掌机点阵宠）**
   - Charming retro handheld virtual pet sprite, bold readable chunky pixel clusters, high-contrast warm pastel or crisp mono-tinted palette, clean 1px dark pixel contour, centered on pure `#FFFFFF` background with 18% margin.
4. **`geek-buddy`（极客赛博桌面搭子）**
   - Cute chibi animal/mascot wearing playful developer gear (mini headphones, mechanical keycap, visor, or coffee mug), vibrant bright colors, crisp clean dark outline, centered on pure `#FFFFFF` background with 18% margin.

**Mandatory Negative Guardrails for EVERY generated image**:
- Pure flat uniform `#FFFFFF` background (NO studio floor gradients, NO cast shadows, NO scenery, NO grass/sofa/room, NO sparkles detached from the character, NO text, NO watermark, NO frame border).
- Single full-body character centered with ~18% blank white margin so ears/tail never clip at edges.

---

## Workflow A: Text-to-Pet (1 句提示词快速生宠)

1. Pick slug `--id` (`[a-z0-9-]{2,48}`, e.g. `shiba-americano`) and short Chinese display name `--name` (e.g. `"冰美式柴犬"`).
2. Expand the user's 1-sentence request using the chosen preset above into a concrete prompt for **`image-generator`** subagent (generate 1 clean PNG in `<Artifact Directory Path>/scratch/<id>-raw.png`).
   - Optionally generate 4 variant expressions (`running` busy/typing, `waiting` tilted head with tiny `?`, `done` happy jump with tiny star/sunglasses, `failed` dizzy/sweatdrop) only when user asks for 5-expression mode.
3. Clean, install, hot-switch, and package in one command:
   ```bash
   node "$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs" \
     --id "<id>" \
     --name "<displayName>" \
     --render pixel \
     --cutout auto \
     --sticker \
     --default "<generated_png_path>"
   ```
   (Use `--render smooth` for `chibi-sticker` / `geek-buddy`; use `--render pixel --sticker` for crisp pixel art with a white outer halo that pops on both dark and light desktops.)

---

## Workflow B: Low-Res / Dim Real Photo Rescue (渣图/真宠实拍萌化重绘)

When the user provides a reference photo (path in workspace, upload, or `~/.petpet/uploads/...`):

1. **Inspect the reference photo first** via `read_file` and extract **5 visual anchors** so the redrawn pet genuinely looks like *their* pet/character:
   - **Species / Breed**: e.g., grey-brown domestic shorthair mackerel tabby, cream Shiba, blue-point Ragdoll, Pikachu-style electric mouse.
   - **Coat Colors & Markings**: exact base fur color, darker stripes (e.g., tabby forehead `"M"` mark, ringed tail, white chest bib/paws), blush spots.
   - **Ear & Tail Shape**: pointed upright ears with pinkish-beige inner ears, floppy ears, curled tail.
   - **Signature Pose & Silhouette**: e.g., tucked front paws `"cat loaf"` crouch (`揣手手蹲姿`), sitting, waving.
   - **Eye Color & Expression**: big bright olive-green/amber eyes with crisp white catchlights.
2. **Delegate Stylization Redraw to `image-generator` Subagent**:
   - Pass BOTH the reference image context/trait breakdown AND the strict 2-head chibi + pure `#FFFFFF` background brief.
   - Brighten dim/muddy lighting from the phone photo into vivid, high-contrast, shareable mascot colors while preserving markings!
   - Save output to `<Artifact Directory Path>/scratch/<id>-raw.png`.
3. **Install & Hot-Switch on Desktop**:
   Run:
   ```bash
   node "$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs" \
     --id "<id>" \
     --name "<displayName>" \
     --render pixel \
     --cutout auto \
     --sticker \
     --default "<generated_png_path>"
   ```
   This automatically:
   - Strips the `#FFFFFF` background + anti-aliased edge halo (`petpet-clean-sprite --mode auto`).
   - Adds a subtle white sticker rim so it reads cleanly against dark code editors and bright wallpapers.
   - Saves into `~/.petpet/local-skins/<id>/` (strictly private, never touches git repo).
   - Hot-switches the live `PetPetOverlay.app` pet immediately via `~/.petpet/overlay.sock`.
   - Exports a flat shareable ZIP to `~/.petpet/exports/<id>-pack.zip`.

---

## Final Report & Optional Studio Handoff

- Optionally call `petpet_studio` `open_studio` with `{ imagePath: "~/.petpet/local-skins/<id>/default.png", id, displayName }` if the user wants to tweak badges/scale/OpenPets sprite sheets.
- Report clearly to the user:
  - Applied skin name & desktop switch status
  - Local private path (`~/.petpet/local-skins/<id>/`)
  - Shareable ZIP path (`~/.petpet/exports/<id>-pack.zip`)
