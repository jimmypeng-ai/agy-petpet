/* PetPet Landing Site — Interactive 3D Soft-Clay/Voxel Renderer, 8x11 Sprite Animator, Capsule Demo & Trilingual UI */
(function () {
  'use strict';

  var DATA = window.PETPET_SITE_DATA;
  if (!DATA) return;

  var LOCALES = DATA.locales;
  var THEMES = DATA.themes;
  var PETS = DATA.pets;
  var SHEET_SPEC = DATA.sheetSpec || { cellWidth: 96, cellHeight: 96, cols: 8, rows: 11 };

  var reducedMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  var state = {
    locale: resolveInitialLocale(),
    theme: document.documentElement.getAttribute('data-theme') || 'dark',
    stageMode: '3d', // '3d' | '2d'
    activePetId: 'clay-slime-3d',
    custom2dPetId: null,
    petAction: 'idle', // 'idle' | 'working' | 'celebrate' | 'sleep'
    paused: Boolean(reducedMotionQuery.matches),
    heroVisible: true,
    yawOffset: -0.34,
    targetYawOffset: -0.34,
    pointerX: 0,
    pointerY: 0,
    smoothPointerX: 0,
    smoothPointerY: 0,
    jumpTimer: 0,
    particles: [],
    capsuleState: 'ready', // 'ready' | 'working' | 'done'
    capsuleTimer: null,
    promptTouched: false,
    activeOs: detectInitialOs(),
    galleryTheme: 'all',
    galleryQuery: '',
    rescueMode: 'pixel',
  };

  var imageCache = Object.create(null);

  function resolveLocaleCode(raw) {
    if (!raw) return null;
    var lower = String(raw).toLowerCase();
    if (lower.indexOf('zh') === 0) return 'zh-CN';
    if (lower.indexOf('ja') === 0) return 'ja';
    if (lower.indexOf('en') === 0) return 'en';
    return null;
  }

  function resolveInitialLocale() {
    try {
      var params = new URLSearchParams(window.location.search);
      var fromUrl = resolveLocaleCode(params.get('lang'));
      if (fromUrl) return fromUrl;
    } catch (e) {}
    try {
      var saved = resolveLocaleCode(localStorage.getItem('petpet.site.locale'));
      if (saved) return saved;
    } catch (e) {}
    var navLangs = (navigator.languages && navigator.languages.length)
      ? navigator.languages
      : [navigator.language || 'zh-CN'];
    for (var i = 0; i < navLangs.length; i++) {
      var matched = resolveLocaleCode(navLangs[i]);
      if (matched) return matched;
    }
    return 'en';
  }

  function detectInitialOs() {
    var ua = (navigator.userAgent || '').toLowerCase();
    return ua.indexOf('win') !== -1 ? 'win' : 'mac';
  }

  function getNested(obj, path) {
    var parts = path.split('.');
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return '';
      cur = cur[parts[i]];
    }
    return typeof cur === 'string' ? cur : '';
  }

  function t(key) {
    var dict = LOCALES[state.locale] || LOCALES['zh-CN'];
    return getNested(dict, key) || getNested(LOCALES.en, key) || key;
  }

  function getPetById(id) {
    for (var i = 0; i < PETS.length; i++) {
      if (PETS[i].id === id) return PETS[i];
    }
    return PETS[0];
  }

  function getThemeById(themeId) {
    for (var i = 0; i < THEMES.length; i++) {
      if (THEMES[i].id === themeId) return THEMES[i];
    }
    return THEMES[0];
  }

  function getPetName(pet) {
    if (!pet || !pet.name) return '';
    return pet.name[state.locale] || pet.name.en || pet.name['zh-CN'] || pet.id;
  }

  function getThemeName(themeId) {
    var th = getThemeById(themeId);
    return (th && th.name && (th.name[state.locale] || th.name.en)) || themeId;
  }

  function loadImg(src) {
    if (imageCache[src]) return imageCache[src];
    var img = new Image();
    var record = { img: img, loaded: false, failed: false };
    img.onload = function () {
      record.loaded = true;
      requestSingleDraw();
    };
    img.onerror = function () {
      record.failed = true;
    };
    img.src = src;
    imageCache[src] = record;
    return record;
  }

  // -------------------- Localization & Theme --------------------

  function applyLocalization() {
    document.documentElement.lang = state.locale;
    document.title = t('meta.title');
    var metaDesc = document.getElementById('meta-description');
    if (metaDesc) metaDesc.setAttribute('content', t('meta.description'));

    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      var val = t(key);
      if (val) nodes[i].textContent = val;
    }

    var ariaNodes = document.querySelectorAll('[data-i18n-aria]');
    for (var j = 0; j < ariaNodes.length; j++) {
      var aKey = ariaNodes[j].getAttribute('data-i18n-aria');
      var aVal = t(aKey);
      if (aVal) ariaNodes[j].setAttribute('aria-label', aVal);
    }

    var langBtns = document.querySelectorAll('.lang-btn');
    for (var k = 0; k < langBtns.length; k++) {
      var isCur = langBtns[k].getAttribute('data-lang') === state.locale;
      langBtns[k].setAttribute('aria-pressed', isCur ? 'true' : 'false');
    }

    var promptInput = document.getElementById('capsule-prompt-input');
    if (promptInput) {
      promptInput.setAttribute('placeholder', t('hero.capsule.inputPlaceholder'));
      if (!state.promptTouched) {
        promptInput.value = t('hero.capsule.defaultPrompt');
      }
    }

    var searchInput = document.getElementById('gallery-search-input');
    if (searchInput) {
      searchInput.setAttribute('placeholder', t('gallery.searchPlaceholder'));
    }

    var showcaseImg = document.getElementById('studio-showcase-img');
    if (showcaseImg) {
      showcaseImg.setAttribute('alt', t('studio.preview.showcaseAlt'));
    }

    updateMotionToggleUI();
    updateCapsuleStatusUI();
    updateStageHud();
    renderHeroRoster();
    renderThemeFilters();
    renderGallery();
    updateRescueCaption();
  }

  function setLocale(nextLocale) {
    if (!LOCALES[nextLocale]) return;
    state.locale = nextLocale;
    try {
      localStorage.setItem('petpet.site.locale', nextLocale);
    } catch (e) {}
    applyLocalization();
    requestSingleDraw();
  }

  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    try {
      localStorage.setItem('petpet.site.theme', state.theme);
    } catch (e) {}
    requestSingleDraw();
  }

  // -------------------- Hero Stage UI & Controls --------------------

  function getRosterPets() {
    if (state.stageMode === '3d') {
      return PETS.filter(function (p) { return p.is3D; });
    }
    var reps = PETS.filter(function (p) { return !p.is3D && p.hasSheet; });
    if (state.custom2dPetId) {
      var exists = reps.some(function (p) { return p.id === state.custom2dPetId; });
      if (!exists) {
        var extra = getPetById(state.custom2dPetId);
        if (extra && !extra.is3D) reps = [extra].concat(reps);
      }
    }
    return reps;
  }

  function renderHeroRoster() {
    var container = document.getElementById('hero-roster-strip');
    if (!container) return;
    var list = getRosterPets();
    container.innerHTML = '';

    for (var i = 0; i < list.length; i++) {
      (function (pet) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'roster-pill';
        btn.setAttribute('aria-pressed', pet.id === state.activePetId ? 'true' : 'false');

        var thumb = document.createElement('img');
        thumb.className = 'roster-thumb';
        thumb.src = pet.previewUrl;
        thumb.alt = '';
        thumb.width = 22;
        thumb.height = 22;
        thumb.setAttribute('aria-hidden', 'true');

        var label = document.createElement('span');
        label.textContent = getPetName(pet);

        btn.appendChild(thumb);
        btn.appendChild(label);
        btn.addEventListener('click', function () {
          selectHeroPet(pet.id, false);
        });
        container.appendChild(btn);
      })(list[i]);
    }
  }

  function selectHeroPet(petId, scrollIntoHero) {
    var pet = getPetById(petId);
    if (!pet) return;
    state.activePetId = pet.id;
    if (pet.is3D) {
      state.stageMode = '3d';
    } else {
      state.stageMode = '2d';
      if (!pet.hasSheet) state.custom2dPetId = pet.id;
      if (pet.hasSheet && pet.sheetUrl) loadImg(pet.sheetUrl);
      loadImg(pet.previewUrl);
    }

    var tab3d = document.getElementById('tab-mode-3d');
    var tab2d = document.getElementById('tab-mode-2d');
    if (tab3d) tab3d.setAttribute('aria-selected', state.stageMode === '3d' ? 'true' : 'false');
    if (tab2d) tab2d.setAttribute('aria-selected', state.stageMode === '2d' ? 'true' : 'false');

    triggerJumpBurst();
    renderHeroRoster();
    updateStageHud();
    syncGalleryActiveCards();

    if (scrollIntoHero) {
      var heroEl = document.getElementById('playground');
      if (heroEl) {
        heroEl.scrollIntoView({ behavior: reducedMotionQuery.matches ? 'auto' : 'smooth' });
      }
    }
    requestSingleDraw();
  }

  function setPetAction(action) {
    state.petAction = action;
    var btns = document.querySelectorAll('[data-pet-state]');
    for (var i = 0; i < btns.length; i++) {
      var match = btns[i].getAttribute('data-pet-state') === action;
      btns[i].setAttribute('aria-pressed', match ? 'true' : 'false');
    }
    if (action === 'celebrate') {
      triggerJumpBurst();
    }
    updateStageHud();
    requestSingleDraw();
  }

  function updateStageHud() {
    var pet = getPetById(state.activePetId);
    var activeIdEl = document.getElementById('stage-active-id');
    if (activeIdEl && pet) activeIdEl.textContent = pet.id;

    var titleEl = document.getElementById('hud-pet-title');
    if (titleEl && pet) titleEl.textContent = getPetName(pet);

    var engineEl = document.getElementById('hud-engine-label');
    if (engineEl && pet) {
      if (pet.is3D) {
        engineEl.textContent = t('hero.stage.hudEngine3d');
      } else if (pet.hasSheet) {
        engineEl.textContent = t('hero.stage.hudEngineSheet');
      } else {
        engineEl.textContent = t('hero.stage.hudEngineRelief');
      }
    }

    var stripEl = document.getElementById('sheet-mini-strip');
    if (stripEl && pet) {
      stripEl.hidden = Boolean(pet.is3D || !pet.hasSheet);
    }

    var bubbleEl = document.getElementById('pet-bubble-text');
    if (bubbleEl) {
      var bubbleKey =
        state.petAction === 'working'
          ? 'hero.stage.bubbleWorking'
          : state.petAction === 'celebrate'
          ? 'hero.stage.bubbleCelebrate'
          : state.petAction === 'sleep'
          ? 'hero.stage.bubbleSleep'
          : 'hero.stage.bubbleIdle';
      bubbleEl.textContent = t(bubbleKey);
    }
  }

  function updateMotionToggleUI() {
    var btn = document.getElementById('btn-toggle-motion');
    var lbl = document.getElementById('motion-toggle-label');
    if (!btn || !lbl) return;
    btn.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
    btn.setAttribute('aria-label', state.paused ? t('a11y.resumeMotion') : t('a11y.pauseMotion'));
    lbl.textContent = state.paused ? t('hero.stage.playBtn') : t('hero.stage.pauseBtn');
  }

  function triggerJumpBurst() {
    if (reducedMotionQuery.matches && state.paused) return;
    state.jumpTimer = 1.0;
    var colors = ['#34d399', '#38bdf8', '#fbbf24', '#fb7185'];
    for (var i = 0; i < 12; i++) {
      var angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.25;
      var speed = 1.4 + Math.random() * 1.8;
      state.particles.push({
        x: 0,
        y: -18,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.1,
        life: 1.0,
        size: 4 + Math.random() * 3,
        color: colors[i % colors.length],
        kind: i % 2 === 0 ? 'star' : 'diamond',
      });
    }
  }

  // -------------------- 3D Soft-Clay & Voxel Software Engine --------------------

  function hexToRgb(hex) {
    var clean = hex.replace('#', '');
    var num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255,
    };
  }

  function shadeHex(hex, factor) {
    var c = hexToRgb(hex);
    var r = Math.max(0, Math.min(255, Math.round(c.r * factor)));
    var g = Math.max(0, Math.min(255, Math.round(c.g * factor)));
    var b = Math.max(0, Math.min(255, Math.round(c.b * factor)));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function tintLightHex(hex, mixWhite) {
    var c = hexToRgb(hex);
    var r = Math.round(c.r + (255 - c.r) * mixWhite);
    var g = Math.round(c.g + (255 - c.g) * mixWhite);
    var b = Math.round(c.b + (255 - c.b) * mixWhite);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function rotateX(p, a) {
    var c = Math.cos(a);
    var s = Math.sin(a);
    return { x: p.x, y: p.y * c - p.z * s, z: p.y * s + p.z * c };
  }

  function rotateY(p, a) {
    var c = Math.cos(a);
    var s = Math.sin(a);
    return { x: p.x * c + p.z * s, y: p.y, z: -p.x * s + p.z * c };
  }

  function rotateZ(p, a) {
    var c = Math.cos(a);
    var s = Math.sin(a);
    return { x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z };
  }

  function transformPoint(pt, pose) {
    var p = {
      x: pt.x * (pose.sx || 1),
      y: pt.y * (pose.sy || 1),
      z: pt.z * (pose.sz || 1),
    };
    if (pose.rz) p = rotateZ(p, pose.rz);
    if (pose.rx) p = rotateX(p, pose.rx);
    if (pose.ry) p = rotateY(p, pose.ry);
    p.x += pose.tx || 0;
    p.y += pose.ty || 0;
    p.z += pose.tz || 0;
    return p;
  }

  function projectPoint(p, cx, cy, scale) {
    var camDist = 3.8;
    var z = camDist - p.z;
    var f = camDist / Math.max(0.8, z);
    return {
      x: cx + p.x * scale * f,
      y: cy - p.y * scale * f,
      z: p.z,
      f: f,
    };
  }

  function createSceneBuilder(rootPose) {
    var items = [];

    function toWorld(pt, localPose) {
      var p = localPose ? transformPoint(pt, localPose) : { x: pt.x, y: pt.y, z: pt.z };
      return transformPoint(p, rootPose);
    }

    function addClaySphere(x, y, z, rx, ry, rz, color, localPose, opts) {
      var center = toWorld({ x: x, y: y, z: z }, localPose);
      items.push({
        kind: 'sphere',
        zDepth: center.z,
        center: center,
        rx: rx * (rootPose.sx || 1),
        ry: ry * (rootPose.sy || 1),
        rz: rz,
        color: color,
        gloss: opts && opts.gloss != null ? opts.gloss : 0.35,
        emissive: Boolean(opts && opts.emissive),
      });
    }

    function addVoxelBox(x, y, z, w, h, d, color, localPose) {
      var hw = w * 0.5;
      var hh = h * 0.5;
      var hd = d * 0.5;
      var corners = [
        { x: x - hw, y: y - hh, z: z - hd },
        { x: x + hw, y: y - hh, z: z - hd },
        { x: x + hw, y: y + hh, z: z - hd },
        { x: x - hw, y: y + hh, z: z - hd },
        { x: x - hw, y: y - hh, z: z + hd },
        { x: x + hw, y: y - hh, z: z + hd },
        { x: x + hw, y: y + hh, z: z + hd },
        { x: x - hw, y: y + hh, z: z + hd },
      ].map(function (c) {
        return toWorld(c, localPose);
      });

      var faces = [
        { idx: [4, 5, 6, 7], shade: 1.02 }, // front +Z
        { idx: [1, 0, 3, 2], shade: 0.68 }, // back -Z
        { idx: [3, 7, 6, 2], shade: 1.14 }, // top +Y
        { idx: [0, 1, 5, 4], shade: 0.58 }, // bottom -Y
        { idx: [5, 1, 2, 6], shade: 0.88 }, // right +X
        { idx: [0, 4, 7, 3], shade: 0.80 }, // left -X
      ];

      for (var i = 0; i < faces.length; i++) {
        var f = faces[i];
        var v0 = corners[f.idx[0]];
        var v1 = corners[f.idx[1]];
        var v2 = corners[f.idx[2]];
        var v3 = corners[f.idx[3]];
        // Backface culling in view space (camera looks toward -Z from +Z)
        var ux = v1.x - v0.x;
        var uy = v1.y - v0.y;
        var vx = v2.x - v0.x;
        var vy = v2.y - v0.y;
        var crossZ = ux * vy - uy * vx;
        if (crossZ <= 0) continue;

        var avgZ = (v0.z + v1.z + v2.z + v3.z) * 0.25;
        items.push({
          kind: 'poly',
          zDepth: avgZ,
          verts: [v0, v1, v2, v3],
          fill: f.shade > 1 ? tintLightHex(color, (f.shade - 1) * 0.75) : shadeHex(color, f.shade),
          stroke: shadeHex(color, Math.max(0.45, f.shade - 0.14)),
        });
      }
    }

    function addOctahedron(x, y, z, r, color, localPose) {
      var rawVerts = [
        { x: x, y: y + r * 1.3, z: z },
        { x: x + r, y: y, z: z },
        { x: x, y: y, z: z + r },
        { x: x - r, y: y, z: z },
        { x: x, y: y, z: z - r },
        { x: x, y: y - r * 1.3, z: z },
      ].map(function (v) {
        return toWorld(v, localPose);
      });

      var tris = [
        { idx: [0, 1, 2], shade: 1.15 },
        { idx: [0, 2, 3], shade: 0.96 },
        { idx: [0, 3, 4], shade: 0.78 },
        { idx: [0, 4, 1], shade: 0.92 },
        { idx: [5, 2, 1], shade: 0.88 },
        { idx: [5, 3, 2], shade: 0.74 },
        { idx: [5, 4, 3], shade: 0.62 },
        { idx: [5, 1, 4], shade: 0.72 },
      ];

      for (var i = 0; i < tris.length; i++) {
        var tTri = tris[i];
        var a = rawVerts[tTri.idx[0]];
        var b = rawVerts[tTri.idx[1]];
        var c = rawVerts[tTri.idx[2]];
        var cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
        if (cross <= 0) continue;
        items.push({
          kind: 'poly',
          zDepth: (a.z + b.z + c.z) / 3,
          verts: [a, b, c],
          fill: tTri.shade > 1 ? tintLightHex(color, 0.25) : shadeHex(color, tTri.shade),
          stroke: shadeHex(color, 0.65),
        });
      }
    }

    return {
      items: items,
      addClaySphere: addClaySphere,
      addVoxelBox: addVoxelBox,
      addOctahedron: addOctahedron,
    };
  }

  function buildRigGeometry(petId, clock) {
    var isWorking = state.petAction === 'working';
    var isCelebrate = state.petAction === 'celebrate';
    var isSleep = state.petAction === 'sleep';

    var breathFreq = isWorking ? 5.6 : isSleep ? 1.5 : 2.5;
    var breath = Math.sin(clock * breathFreq);
    var jumpArc = state.jumpTimer > 0 ? Math.sin(state.jumpTimer * Math.PI) : 0;
    var celebHop = isCelebrate ? Math.abs(Math.sin(clock * 5.2)) * 0.22 : 0;

    var spinYaw = state.jumpTimer > 0 ? (1 - state.jumpTimer) * Math.PI * 2 : 0;
    if (isCelebrate && state.jumpTimer <= 0) {
      spinYaw = Math.sin(clock * 2.6) * 0.45;
    }

    var rootPose = {
      tx: 0,
      ty: -0.05 + celebHop + jumpArc * 0.36 + (isSleep ? -0.04 : Math.max(0, breath) * 0.025),
      tz: 0,
      sx: 1 - breath * (isWorking ? 0.03 : 0.018),
      sy: 1 + breath * (isWorking ? 0.038 : 0.024),
      sz: 1,
      rx: (isSleep ? 0.16 : 0.08) - state.smoothPointerY * 0.28,
      ry: state.yawOffset + state.smoothPointerX * 0.52 + spinYaw,
      rz: isWorking ? Math.sin(clock * 9) * 0.04 : 0,
    };

    var headPose = {
      tx: 0,
      ty: 0.24,
      tz: 0.03,
      rx: isSleep ? 0.22 : isWorking ? -0.1 + Math.sin(clock * 11) * 0.05 : Math.sin(clock * 1.6) * 0.06,
      ry: isSleep ? 0.08 : Math.sin(clock * (isWorking ? 3.2 : 1.1)) * 0.22,
      rz: isCelebrate ? Math.sin(clock * 6) * 0.12 : 0,
    };

    var sb = createSceneBuilder(rootPose);
    var pawTap = isWorking ? Math.sin(clock * 15) * 0.055 : 0;
    var tailWag = Math.sin(clock * (isCelebrate || isWorking ? 9 : isSleep ? 1.5 : 4.0)) * (isSleep ? 0.08 : 0.28);
    var earTwitch = isSleep ? 0 : Math.pow(Math.max(0, Math.sin(clock * 2.4)), 6) * 0.12;

    if (petId === 'clay-slime-3d') {
      sb.addClaySphere(0, -0.04, 0, 0.56, 0.44, 0.52, '#3dd9ad', null, { gloss: 0.46 });
      var slimeFace = { tx: 0, ty: 0.0, tz: 0, rx: headPose.rx * 0.5, ry: headPose.ry * 0.5 };
      for (var s = -1; s <= 1; s += 2) {
        sb.addClaySphere(s * 0.18, 0.04, 0.46, 0.068, isSleep ? 0.022 : 0.08, 0.05, '#171a26', slimeFace, { gloss: 0.6 });
        if (!isSleep) {
          sb.addClaySphere(s * 0.18 - 0.02, 0.07, 0.51, 0.023, 0.023, 0.02, '#ffffff', slimeFace, { emissive: true });
        }
        sb.addClaySphere(s * 0.29, -0.07, 0.40, 0.085, 0.045, 0.04, '#fa8aa3', slimeFace, { gloss: 0.2 });
      }
      sb.addClaySphere(0, -0.03, 0.46, 0.055, 0.022, 0.02, '#171a26', slimeFace, { gloss: 0.2 });
      // Cloud puff crown
      sb.addClaySphere(0, 0.42, 0.02, 0.15, 0.13, 0.13, '#fcfbf9', slimeFace, { gloss: 0.25 });
      sb.addClaySphere(-0.13, 0.38, 0.02, 0.11, 0.10, 0.10, '#f8fafc', slimeFace, { gloss: 0.25 });
      sb.addClaySphere(0.13, 0.38, 0.02, 0.11, 0.10, 0.10, '#f8fafc', slimeFace, { gloss: 0.25 });
      // Orbiting 3D gold star octahedron
      var orbAngle = clock * (isWorking ? 3.0 : 1.6);
      sb.addOctahedron(
        Math.cos(orbAngle) * 0.72,
        0.34 + Math.sin(orbAngle * 2) * 0.07,
        Math.sin(orbAngle) * 0.56,
        0.10,
        '#fbbf24',
        { ry: orbAngle * 1.5, rz: 0.22 }
      );
    } else if (petId === 'voxel-shiba-3d') {
      sb.addVoxelBox(0, -0.20, -0.02, 0.46, 0.38, 0.48, '#f59e33', null);
      sb.addVoxelBox(0, -0.21, 0.21, 0.30, 0.26, 0.08, '#fdf5e3', null);
      sb.addVoxelBox(0, -0.01, -0.01, 0.50, 0.08, 0.52, '#eb3d3d', null);
      sb.addVoxelBox(-0.15, -0.35 + Math.max(0, pawTap), 0.17, 0.14, 0.15, 0.16, '#fdf5e3', null);
      sb.addVoxelBox(0.15, -0.35 + Math.max(0, -pawTap), 0.17, 0.14, 0.15, 0.16, '#fdf5e3', null);
      sb.addVoxelBox(-0.15, -0.35, -0.16, 0.14, 0.15, 0.16, '#fdf5e3', null);
      sb.addVoxelBox(0.15, -0.35, -0.16, 0.14, 0.15, 0.16, '#fdf5e3', null);
      // Curled tail
      var shibaTail = { tx: 0, ty: -0.14, tz: -0.26, rz: tailWag, rx: -0.45 };
      sb.addVoxelBox(0, 0.12, -0.04, 0.13, 0.26, 0.13, '#f59e33', shibaTail);
      sb.addVoxelBox(0, 0.24, 0.04, 0.12, 0.12, 0.12, '#fdf5e3', shibaTail);
      // Head
      sb.addVoxelBox(0, 0, 0, 0.60, 0.48, 0.52, '#f59e33', headPose);
      sb.addVoxelBox(0, -0.09, 0.23, 0.52, 0.22, 0.10, '#fdf5e3', headPose);
      sb.addVoxelBox(0, -0.08, 0.30, 0.22, 0.14, 0.15, '#fdf5e3', headPose);
      sb.addVoxelBox(0, -0.03, 0.38, 0.09, 0.06, 0.05, '#1c1c26', headPose);
      for (var sd = -1; sd <= 1; sd += 2) {
        sb.addVoxelBox(sd * 0.15, 0.04, 0.27, 0.085, isSleep ? 0.025 : 0.10, 0.04, '#1c1c26', headPose);
        if (!isSleep) sb.addVoxelBox(sd * 0.15 - 0.018, 0.065, 0.295, 0.03, 0.03, 0.02, '#ffffff', headPose);
        sb.addVoxelBox(sd * 0.15, 0.13, 0.27, 0.08, 0.042, 0.03, '#fdf5e3', headPose);
        sb.addVoxelBox(sd * 0.22, -0.07, 0.27, 0.09, 0.048, 0.03, '#fa8594', headPose);
        sb.addVoxelBox(sd * 0.21, 0.30 + earTwitch, -0.02, 0.15, 0.18, 0.12, '#f59e33', headPose);
        sb.addVoxelBox(sd * 0.21, 0.29 + earTwitch, 0.03, 0.08, 0.11, 0.05, '#fdf5e3', headPose);
      }
    } else if (petId === 'clay-capy-3d') {
      sb.addClaySphere(0, -0.18, -0.02, 0.48, 0.38, 0.52, '#9e704d', null, { gloss: 0.22 });
      sb.addClaySphere(-0.20, -0.43 + Math.max(0, pawTap), 0.22, 0.10, 0.075, 0.12, '#704d36', null, { gloss: 0.2 });
      sb.addClaySphere(0.20, -0.43 + Math.max(0, -pawTap), 0.22, 0.10, 0.075, 0.12, '#704d36', null, { gloss: 0.2 });
      sb.addClaySphere(-0.20, -0.43, -0.20, 0.10, 0.075, 0.12, '#704d36', null, { gloss: 0.2 });
      sb.addClaySphere(0.20, -0.43, -0.20, 0.10, 0.075, 0.12, '#704d36', null, { gloss: 0.2 });
      var capyHead = { tx: 0, ty: 0.21, tz: 0.10, rx: headPose.rx, ry: headPose.ry, rz: headPose.rz };
      sb.addClaySphere(0, 0, 0, 0.34, 0.30, 0.35, '#9e704d', capyHead, { gloss: 0.24 });
      sb.addClaySphere(0, -0.03, 0.22, 0.20, 0.15, 0.18, '#704d36', capyHead, { gloss: 0.2 });
      sb.addClaySphere(0, 0.02, 0.39, 0.048, 0.034, 0.03, '#1c1714', capyHead, { gloss: 0.4 });
      for (var sc = -1; sc <= 1; sc += 2) {
        sb.addVoxelBox(sc * 0.15, 0.08, 0.30, 0.095, 0.028, 0.04, '#1c1714', capyHead);
        sb.addClaySphere(sc * 0.22, -0.02, 0.27, 0.065, 0.038, 0.03, '#f58f94', capyHead, { gloss: 0.2 });
        sb.addClaySphere(sc * 0.22, 0.23 + earTwitch, -0.04, 0.075, 0.085, 0.06, '#704d36', capyHead, { gloss: 0.2 });
      }
      // Yuzu orange + green leaf on head
      sb.addClaySphere(0, 0.35, 0.03, 0.125, 0.11, 0.125, '#fa941f', capyHead, { gloss: 0.42 });
      sb.addClaySphere(0.05, 0.46, 0.03, 0.065, 0.025, 0.04, '#38bd5c', capyHead, { gloss: 0.35 });
    } else if (petId === 'voxel-cat-3d') {
      sb.addVoxelBox(0, -0.20, -0.02, 0.44, 0.38, 0.44, '#21293b', null);
      sb.addVoxelBox(0, -0.19, 0.20, 0.26, 0.16, 0.06, '#3d4761', null);
      sb.addVoxelBox(0, -0.19, 0.23, 0.18, 0.09, 0.03, '#38bdf8', null);
      sb.addVoxelBox(-0.14, -0.35 + Math.max(0, pawTap), 0.16, 0.13, 0.14, 0.15, '#3d4761', null);
      sb.addVoxelBox(0.14, -0.35 + Math.max(0, -pawTap), 0.16, 0.13, 0.14, 0.15, '#3d4761', null);
      sb.addVoxelBox(-0.14, -0.35, -0.16, 0.13, 0.14, 0.15, '#3d4761', null);
      sb.addVoxelBox(0.14, -0.35, -0.16, 0.13, 0.14, 0.15, '#3d4761', null);
      var catTail = { tx: 0, ty: -0.18, tz: -0.23, rz: tailWag * 1.2, rx: -0.5 };
      sb.addVoxelBox(0, 0.16, -0.04, 0.10, 0.34, 0.10, '#21293b', catTail);
      sb.addVoxelBox(0, 0, 0, 0.56, 0.45, 0.48, '#21293b', headPose);
      sb.addVoxelBox(0, -0.05, 0.25, 0.065, 0.045, 0.04, '#fa94ad', headPose);
      for (var sk = -1; sk <= 1; sk += 2) {
        sb.addVoxelBox(sk * 0.14, 0.03, 0.25, 0.105, isSleep ? 0.026 : 0.11, 0.04, '#33e09e', headPose);
        if (!isSleep) sb.addVoxelBox(sk * 0.14 - 0.02, 0.055, 0.275, 0.032, 0.032, 0.02, '#ffffff', headPose);
        sb.addVoxelBox(sk * 0.19, 0.29 + earTwitch, 0, 0.14, 0.18, 0.11, '#21293b', headPose);
        sb.addVoxelBox(sk * 0.19, 0.28 + earTwitch, 0.04, 0.075, 0.11, 0.05, '#fa94ad', headPose);
      }
    } else if (petId === 'clay-bunny-3d') {
      sb.addClaySphere(0, -0.22, 0, 0.39, 0.35, 0.37, '#fcf5f7', null, { gloss: 0.3 });
      sb.addClaySphere(0, -0.26, -0.36, 0.11, 0.11, 0.11, '#ffffff', null, { gloss: 0.25 });
      sb.addClaySphere(-0.15, -0.25 + Math.max(0, pawTap), 0.33, 0.095, 0.09, 0.095, '#fcf5f7', null, { gloss: 0.3 });
      sb.addClaySphere(0.15, -0.25 + Math.max(0, -pawTap), 0.33, 0.095, 0.09, 0.095, '#fcf5f7', null, { gloss: 0.3 });
      // Mini carrot in front
      sb.addClaySphere(0, -0.22, 0.38, 0.065, 0.13, 0.065, '#fa7524', null, { gloss: 0.36 });
      sb.addClaySphere(0.02, -0.10, 0.39, 0.05, 0.045, 0.045, '#3dc761', null, { gloss: 0.3 });
      var bunHead = { tx: 0, ty: 0.20, tz: 0.02, rx: headPose.rx, ry: headPose.ry, rz: headPose.rz };
      sb.addClaySphere(0, 0, 0, 0.36, 0.31, 0.33, '#fcf5f7', bunHead, { gloss: 0.32 });
      sb.addClaySphere(0, -0.02, 0.34, 0.03, 0.026, 0.025, '#fa8fad', bunHead, { gloss: 0.35 });
      for (var sbun = -1; sbun <= 1; sbun += 2) {
        sb.addClaySphere(sbun * 0.14, 0.03, 0.31, 0.056, isSleep ? 0.02 : 0.06, 0.04, '#191926', bunHead, { gloss: 0.55 });
        if (!isSleep) sb.addClaySphere(sbun * 0.14 - 0.016, 0.055, 0.35, 0.02, 0.02, 0.015, '#ffffff', bunHead, { emissive: true });
        sb.addClaySphere(sbun * 0.21, -0.05, 0.28, 0.072, 0.04, 0.03, '#fa8fad', bunHead, { gloss: 0.2 });
        // Floppy drooping clay ears
        var flopSway = Math.sin(clock * 2.4 + sbun) * 0.04;
        sb.addClaySphere(sbun * (0.34 + flopSway), 0.06, 0.02, 0.095, 0.22, 0.08, '#fcf5f7', bunHead, { gloss: 0.28 });
        sb.addClaySphere(sbun * (0.34 + flopSway), 0.05, 0.07, 0.055, 0.14, 0.04, '#fa8fad', bunHead, { gloss: 0.22 });
      }
    } else {
      // voxel-dragon-3d
      sb.addVoxelBox(0, -0.20, -0.02, 0.46, 0.40, 0.46, '#17b885', null);
      sb.addVoxelBox(0, -0.21, 0.20, 0.30, 0.27, 0.08, '#dbf7e8', null);
      sb.addVoxelBox(-0.15, -0.35 + Math.max(0, pawTap), 0.17, 0.13, 0.15, 0.15, '#17b885', null);
      sb.addVoxelBox(0.15, -0.35 + Math.max(0, -pawTap), 0.17, 0.13, 0.15, 0.15, '#17b885', null);
      var wingSpeed = isWorking || isCelebrate ? 11.0 : isSleep ? 1.4 : 4.2;
      var wingAmp = isSleep ? 0.06 : isWorking || isCelebrate ? 0.42 : 0.22;
      var flap = Math.sin(clock * wingSpeed) * wingAmp;
      for (var sw = -1; sw <= 1; sw += 2) {
        var wingPose = { tx: sw * 0.22, ty: -0.07, tz: -0.18, ry: -sw * (0.28 + flap), rz: sw * (0.22 + flap * 0.4) };
        sb.addVoxelBox(sw * 0.15, 0.08, -0.03, 0.28, 0.22, 0.05, '#dbf7e8', wingPose);
      }
      var drgTail = { tx: 0, ty: -0.23, tz: -0.24, ry: tailWag * 0.9 };
      sb.addVoxelBox(0, 0.05, -0.13, 0.16, 0.16, 0.28, '#17b885', drgTail);
      sb.addVoxelBox(0, 0.15, -0.19, 0.08, 0.10, 0.10, '#fac733', drgTail);
      sb.addVoxelBox(0, 0, 0.02, 0.55, 0.44, 0.48, '#17b885', headPose);
      sb.addVoxelBox(0, -0.10, 0.25, 0.36, 0.18, 0.18, '#dbf7e8', headPose);
      for (var sdr = -1; sdr <= 1; sdr += 2) {
        sb.addVoxelBox(sdr * 0.145, 0.04, 0.27, 0.088, isSleep ? 0.026 : 0.105, 0.04, '#171c29', headPose);
        if (!isSleep) sb.addVoxelBox(sdr * 0.145 - 0.018, 0.066, 0.295, 0.03, 0.03, 0.02, '#ffffff', headPose);
        sb.addVoxelBox(sdr * 0.16, 0.30, -0.01, 0.09, 0.19, 0.09, '#fac733', headPose);
      }
    }

    return sb.items;
  }

  function drawVectorStar(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = color;
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var rad = i % 2 === 0 ? r : r * 0.42;
      var ang = (i * Math.PI) / 4;
      var px = x + Math.cos(ang) * rad;
      var py = y + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawStateAmbientVectors(ctx, cx, cy, clock) {
    if (state.petAction === 'working') {
      ctx.save();
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillStyle = state.theme === 'dark' ? '#38bdf8' : '#0369a1';
      var glyphs = ['< >', '{ }', '[ok]'];
      for (var i = 0; i < glyphs.length; i++) {
        var phase = (clock * 0.85 + i * 0.33) % 1;
        var gx = cx + (i - 1) * 76 + Math.sin(clock * 2 + i) * 8;
        var gy = cy - 42 - phase * 42;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.85;
        ctx.fillText(glyphs[i], gx - 14, gy);
      }
      ctx.restore();
    } else if (state.petAction === 'celebrate') {
      for (var j = 0; j < 4; j++) {
        var cPhase = (clock * 0.9 + j * 0.25) % 1;
        var sx = cx + (j - 1.5) * 58;
        var sy = cy - 35 - cPhase * 52;
        drawVectorStar(ctx, sx, sy, 6 + (j % 2) * 2, '#fbbf24', Math.sin(cPhase * Math.PI));
      }
    } else if (state.petAction === 'sleep') {
      ctx.save();
      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.fillStyle = state.theme === 'dark' ? '#94a3b8' : '#475569';
      for (var z = 0; z < 3; z++) {
        var zPhase = (clock * 0.45 + z * 0.33) % 1;
        var zx = cx + 46 + zPhase * 28;
        var zy = cy - 36 - zPhase * 46;
        ctx.globalAlpha = Math.sin(zPhase * Math.PI) * 0.85;
        ctx.fillText('Z', zx, zy);
      }
      ctx.restore();
    }
  }

  function renderHeroFrame(ctx, w, h, clock, dt) {
    ctx.clearRect(0, 0, w, h);

    var cx = w * 0.5;
    var cy = h * 0.58;
    var pet = getPetById(state.activePetId);
    if (!pet) return;

    // Ground contact shadow
    var shadowScale = state.jumpTimer > 0 ? 1 - Math.sin(state.jumpTimer * Math.PI) * 0.32 : 1;
    ctx.save();
    ctx.fillStyle = state.theme === 'dark' ? 'rgba(2, 6, 23, 0.55)' : 'rgba(15, 23, 42, 0.14)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 72, 68 * shadowScale, 16 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (pet.is3D) {
      var unitScale = Math.min(w, h) * 0.46;
      var items = buildRigGeometry(pet.id, clock);
      items.sort(function (a, b) {
        return a.zDepth - b.zDepth;
      });

      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        if (item.kind === 'poly') {
          var pts = item.verts.map(function (v) {
            return projectPoint(v, cx, cy, unitScale);
          });
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (var pIdx = 1; pIdx < pts.length; pIdx++) {
            ctx.lineTo(pts[pIdx].x, pts[pIdx].y);
          }
          ctx.closePath();
          ctx.fillStyle = item.fill;
          ctx.fill();
          ctx.strokeStyle = item.stroke;
          ctx.lineWidth = 1.1;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (item.kind === 'sphere') {
          var pr = projectPoint(item.center, cx, cy, unitScale);
          var rx = Math.max(1.5, item.rx * unitScale * pr.f);
          var ry = Math.max(1.5, item.ry * unitScale * pr.f);
          ctx.save();
          if (item.emissive) {
            ctx.fillStyle = item.color;
          } else {
            var grad = ctx.createRadialGradient(
              pr.x - rx * 0.32,
              pr.y - ry * 0.35,
              Math.min(rx, ry) * 0.08,
              pr.x,
              pr.y,
              Math.max(rx, ry) * 1.05
            );
            grad.addColorStop(0, tintLightHex(item.color, item.gloss));
            grad.addColorStop(0.62, item.color);
            grad.addColorStop(1, shadeHex(item.color, 0.72));
            ctx.fillStyle = grad;
          }
          ctx.beginPath();
          ctx.ellipse(pr.x, pr.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    } else if (pet.hasSheet && pet.sheetUrl) {
      var rec = loadImg(pet.sheetUrl);
      var rowMap = {
        idle: { row: 0, frames: 6, fps: 6, tag: 'R0' },
        working: { row: 7, frames: 6, fps: 8, tag: 'R7' },
        celebrate: { row: 4, frames: 5, fps: 8, tag: 'R4' },
        sleep: { row: 6, frames: 6, fps: 4, tag: 'R6' },
      };
      var spec = rowMap[state.petAction] || rowMap.idle;
      var col = state.paused ? 0 : Math.floor(clock * spec.fps) % spec.frames;

      var cellReadout = document.getElementById('sheet-cell-readout');
      if (cellReadout) {
        cellReadout.textContent =
          '8x11 · ' + spec.tag + ' ' + t('hero.stage.hudFramePrefix') + ' [' + col + ',' + spec.row + ']';
      }

      if (rec.loaded) {
        var cw = SHEET_SPEC.cellWidth;
        var ch = SHEET_SPEC.cellHeight;
        var drawSize = 158;
        var jumpOff = state.jumpTimer > 0 ? -Math.sin(state.jumpTimer * Math.PI) * 34 : 0;
        var tiltX = state.smoothPointerX * 10;
        var tiltY = state.smoothPointerY * 6;

        ctx.save();
        ctx.imageSmoothingEnabled = pet.renderMode !== 'pixel';
        ctx.translate(cx + tiltX, cy - 6 + tiltY + jumpOff);
        ctx.rotate(state.smoothPointerX * 0.06);
        ctx.drawImage(
          rec.img,
          col * cw,
          spec.row * ch,
          cw,
          ch,
          -drawSize * 0.5,
          -drawSize * 0.5,
          drawSize,
          drawSize
        );
        ctx.restore();
      }
    } else {
      // Any of the 48 other 2.5D CC0-1.0 gallery skins rendered live with procedural 2.5D relief motion
      var pRec = loadImg(pet.previewUrl);
      if (pRec.loaded) {
        var bPhase = Math.sin(clock * (state.petAction === 'working' ? 7 : state.petAction === 'sleep' ? 1.6 : 2.8));
        var hopY =
          state.petAction === 'celebrate'
            ? -Math.abs(Math.sin(clock * 5.2)) * 22
            : state.petAction === 'working'
            ? -Math.abs(bPhase) * 9
            : -Math.max(0, bPhase) * 4;
        var clickY = state.jumpTimer > 0 ? -Math.sin(state.jumpTimer * Math.PI) * 34 : 0;
        var sx = 1 - bPhase * 0.025;
        var sy = 1 + bPhase * 0.03;
        var size = 148;

        ctx.save();
        ctx.imageSmoothingEnabled = pet.renderMode !== 'pixel';
        ctx.translate(cx + state.smoothPointerX * 12, cy - 6 + state.smoothPointerY * 7 + hopY + clickY);
        ctx.rotate(state.smoothPointerX * 0.08 + (state.petAction === 'working' ? Math.sin(clock * 10) * 0.04 : 0));
        ctx.scale(sx, sy);
        ctx.drawImage(pRec.img, -size * 0.5, -size * 0.5, size, size);
        ctx.restore();
      }
    }

    drawStateAmbientVectors(ctx, cx, cy, clock);

    // Click burst vector particles
    for (var k = state.particles.length - 1; k >= 0; k--) {
      var pt = state.particles[k];
      pt.x += pt.vx * (dt * 60);
      pt.y += pt.vy * (dt * 60);
      pt.vy += 0.06 * (dt * 60);
      pt.life -= dt * 1.45;
      if (pt.life <= 0) {
        state.particles.splice(k, 1);
        continue;
      }
      drawVectorStar(ctx, cx + pt.x, cy + pt.y, pt.size, pt.color, pt.life);
    }
  }

  var canvasEl = document.getElementById('hero-pet-canvas');
  var rafId = null;
  var lastTime = performance.now();
  var animClock = 0;

  function tick(now) {
    rafId = null;
    var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (!state.paused) {
      animClock += dt;
    }
    if (state.jumpTimer > 0) {
      state.jumpTimer = Math.max(0, state.jumpTimer - dt * 1.45);
    }

    state.yawOffset += (state.targetYawOffset - state.yawOffset) * Math.min(1, dt * 10);
    state.smoothPointerX += (state.pointerX - state.smoothPointerX) * Math.min(1, dt * 10);
    state.smoothPointerY += (state.pointerY - state.smoothPointerY) * Math.min(1, dt * 10);

    if (canvasEl) {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var rect = canvasEl.getBoundingClientRect();
      var targetW = Math.max(300, Math.round(rect.width * dpr));
      var targetH = Math.max(220, Math.round(rect.height * dpr));
      if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
        canvasEl.width = targetW;
        canvasEl.height = targetH;
      }
      var ctx = canvasEl.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);
        renderHeroFrame(ctx, rect.width || 540, rect.height || 290, animClock, dt);
        ctx.restore();
      }
    }

    var needsNext =
      state.heroVisible &&
      (!state.paused ||
        state.jumpTimer > 0 ||
        state.particles.length > 0 ||
        Math.abs(state.targetYawOffset - state.yawOffset) > 0.004);

    if (needsNext) {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function requestSingleDraw() {
    if (rafId == null) {
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }
  }

  // -------------------- Codex-Style Floating Capsule Demo --------------------

  function updateCapsuleStatusUI() {
    var pill = document.getElementById('capsule-status-pill');
    if (!pill) return;
    pill.setAttribute('data-state', state.capsuleState);
    var key =
      state.capsuleState === 'working'
        ? 'hero.capsule.statusWorking'
        : state.capsuleState === 'done'
        ? 'hero.capsule.statusDone'
        : 'hero.capsule.statusReady';
    pill.textContent = t(key);
  }

  function toggleCapsuleToken(token, btnEl) {
    var input = document.getElementById('capsule-prompt-input');
    if (!input) return;
    state.promptTouched = true;
    var val = input.value.trim();
    var hasToken = val.indexOf(token) !== -1;
    if (hasToken) {
      input.value = val.replace(token, '').replace(/\s{2,}/g, ' ').trim();
      if (btnEl) btnEl.setAttribute('aria-pressed', 'false');
    } else {
      input.value = (token + ' ' + val).trim();
      if (btnEl) btnEl.setAttribute('aria-pressed', 'true');
    }
    input.focus();
  }

  function runCapsulePromptDemo() {
    if (state.capsuleTimer) {
      clearTimeout(state.capsuleTimer);
      state.capsuleTimer = null;
    }
    var sendBtn = document.getElementById('capsule-send-btn');
    var resultCard = document.getElementById('capsule-result-card');
    if (resultCard) resultCard.hidden = true;
    if (sendBtn) sendBtn.disabled = true;

    state.capsuleState = 'working';
    updateCapsuleStatusUI();
    setPetAction('working');

    state.capsuleTimer = window.setTimeout(function () {
      state.capsuleTimer = null;
      state.capsuleState = 'done';
      updateCapsuleStatusUI();
      setPetAction('celebrate');
      if (resultCard) resultCard.hidden = false;
      if (sendBtn) sendBtn.disabled = false;
    }, 1350);
  }

  // -------------------- Dual-OS Install Tabs & Copy --------------------

  function setOsTab(os) {
    state.activeOs = os;
    var macTab = document.getElementById('os-tab-mac');
    var winTab = document.getElementById('os-tab-win');
    var macPanel = document.getElementById('os-panel-mac');
    var winPanel = document.getElementById('os-panel-win');
    var isMac = os === 'mac';

    if (macTab) macTab.setAttribute('aria-selected', isMac ? 'true' : 'false');
    if (winTab) winTab.setAttribute('aria-selected', !isMac ? 'true' : 'false');
    if (macPanel) macPanel.hidden = !isMac;
    if (winPanel) winPanel.hidden = isMac;
  }

  function copyCommandText(targetId, btn) {
    var codeEl = document.getElementById(targetId);
    if (!codeEl) return;
    var text = codeEl.textContent || '';

    function markCopied() {
      btn.setAttribute('data-copied', 'true');
      var lbl = btn.querySelector('.copy-label');
      if (lbl) lbl.textContent = t('install.copiedBtn');
      window.setTimeout(function () {
        btn.removeAttribute('data-copied');
        if (lbl) lbl.textContent = t('install.copyBtn');
      }, 1800);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(markCopied).catch(function () {
        fallbackCopy(text, markCopied);
      });
    } else {
      fallbackCopy(text, markCopied);
    }
  }

  function fallbackCopy(text, onDone) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      onDone();
    } catch (e) {}
    document.body.removeChild(ta);
  }

  // -------------------- 60 Built-in Pets Filterable Gallery --------------------

  function renderThemeFilters() {
    var bar = document.getElementById('theme-filter-bar');
    if (!bar) return;
    bar.innerHTML = '';

    function makeChip(id, label, count) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-chip';
      btn.setAttribute('aria-pressed', state.galleryTheme === id ? 'true' : 'false');

      var txt = document.createElement('span');
      txt.textContent = label;
      var cnt = document.createElement('span');
      cnt.className = 'chip-count';
      cnt.textContent = '(' + count + ')';

      btn.appendChild(txt);
      btn.appendChild(cnt);
      btn.addEventListener('click', function () {
        state.galleryTheme = id;
        renderThemeFilters();
        renderGallery();
      });
      return btn;
    }

    bar.appendChild(makeChip('all', t('gallery.filterAll'), PETS.length));

    for (var i = 0; i < THEMES.length; i++) {
      var th = THEMES[i];
      var count = 0;
      for (var j = 0; j < PETS.length; j++) {
        if (PETS[j].themeId === th.id) count++;
      }
      bar.appendChild(makeChip(th.id, getThemeName(th.id), count));
    }
  }

  function getModeBadgeText(pet) {
    if (pet.renderMode === '3d-clay') return t('gallery.badge3dClay');
    if (pet.renderMode === '3d-voxel') return t('gallery.badge3dVoxel');
    if (pet.renderMode === 'pixel') return t('gallery.badgePixel');
    return t('gallery.badgeRelief');
  }

  function renderGallery() {
    var grid = document.getElementById('pets-gallery-grid');
    var countEl = document.getElementById('gallery-count-label');
    var emptyEl = document.getElementById('gallery-empty-state');
    if (!grid) return;

    var q = state.galleryQuery.trim().toLowerCase();
    var filtered = PETS.filter(function (pet) {
      if (state.galleryTheme !== 'all' && pet.themeId !== state.galleryTheme) return false;
      if (!q) return true;
      var hay = [
        pet.id,
        pet.name['zh-CN'] || '',
        pet.name.en || '',
        pet.name.ja || '',
        getThemeName(pet.themeId),
      ]
        .join(' ')
        .toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    if (countEl) {
      countEl.textContent = t('gallery.showingCount').replace('{count}', String(filtered.length));
    }
    if (emptyEl) {
      emptyEl.hidden = filtered.length > 0;
    }

    grid.innerHTML = '';
    var frag = document.createDocumentFragment();

    for (var i = 0; i < filtered.length; i++) {
      (function (pet) {
        var isActive = pet.id === state.activePetId;
        var card = document.createElement('article');
        card.className = 'pet-card';
        card.setAttribute('data-pet-card-id', pet.id);
        card.setAttribute('data-active', isActive ? 'true' : 'false');

        var frame = document.createElement('div');
        frame.className = 'pet-preview-frame';

        var img = document.createElement('img');
        img.className = 'pet-preview-img';
        img.src = pet.previewUrl;
        img.alt = getPetName(pet);
        img.width = 96;
        img.height = 96;
        img.loading = 'lazy';
        img.decoding = 'async';
        if (pet.renderMode === 'pixel') img.setAttribute('data-pixel', 'true');
        frame.appendChild(img);

        var modeTag = document.createElement('span');
        modeTag.className = 'pet-mode-tag';
        modeTag.textContent = getModeBadgeText(pet);
        frame.appendChild(modeTag);

        if (pet.hasSheet) {
          var sheetTag = document.createElement('span');
          sheetTag.className = 'pet-sheet-tag';
          sheetTag.textContent = t('gallery.badgeLiveSheet');
          frame.appendChild(sheetTag);
        }

        var h3 = document.createElement('h3');
        h3.className = 'pet-card-name';
        h3.textContent = getPetName(pet);

        var idSpan = document.createElement('div');
        idSpan.className = 'pet-card-id';
        idSpan.textContent = pet.id + ' · ' + pet.license;

        var themeBadge = document.createElement('span');
        themeBadge.className = 'pet-card-theme';
        themeBadge.textContent = getThemeName(pet.themeId);

        var tryBtn = document.createElement('button');
        tryBtn.type = 'button';
        tryBtn.className = 'pet-try-btn';
        tryBtn.textContent = isActive ? t('gallery.activeInHero') : t('gallery.tryInHero');
        tryBtn.addEventListener('click', function () {
          selectHeroPet(pet.id, true);
        });

        card.appendChild(frame);
        card.appendChild(h3);
        card.appendChild(idSpan);
        card.appendChild(themeBadge);
        card.appendChild(tryBtn);
        frag.appendChild(card);
      })(filtered[i]);
    }

    grid.appendChild(frag);
  }

  function syncGalleryActiveCards() {
    var cards = document.querySelectorAll('[data-pet-card-id]');
    for (var i = 0; i < cards.length; i++) {
      var id = cards[i].getAttribute('data-pet-card-id');
      var isAct = id === state.activePetId;
      cards[i].setAttribute('data-active', isAct ? 'true' : 'false');
      var btn = cards[i].querySelector('.pet-try-btn');
      if (btn) btn.textContent = isAct ? t('gallery.activeInHero') : t('gallery.tryInHero');
    }
  }

  // -------------------- Rescue Showcase Tabs --------------------

  function setRescueMode(mode) {
    state.rescueMode = mode;
    var tabs = document.querySelectorAll('[data-rescue-mode]');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].setAttribute('aria-selected', tabs[i].getAttribute('data-rescue-mode') === mode ? 'true' : 'false');
    }
    var pBox = document.getElementById('rescue-trio-pixel');
    var sBox = document.getElementById('rescue-trio-sticker');
    var gBox = document.getElementById('rescue-sheet-box');
    if (pBox) pBox.hidden = mode !== 'pixel';
    if (sBox) sBox.hidden = mode !== 'sticker';
    if (gBox) gBox.hidden = mode !== 'sheet';
    updateRescueCaption();
  }

  function updateRescueCaption() {
    var cap = document.getElementById('rescue-mode-caption');
    if (!cap) return;
    var key =
      state.rescueMode === 'sticker'
        ? 'studio.preview.stickerCaption'
        : state.rescueMode === 'sheet'
        ? 'studio.preview.sheetCaption'
        : 'studio.preview.pixelCaption';
    cap.textContent = t(key);
  }

  // -------------------- Event Wiring --------------------

  function bindEvents() {
    var langBtns = document.querySelectorAll('.lang-btn');
    for (var i = 0; i < langBtns.length; i++) {
      langBtns[i].addEventListener('click', function (e) {
        setLocale(e.currentTarget.getAttribute('data-lang'));
      });
    }

    var themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

    var tab3d = document.getElementById('tab-mode-3d');
    var tab2d = document.getElementById('tab-mode-2d');
    if (tab3d) {
      tab3d.addEventListener('click', function () {
        if (state.stageMode !== '3d') {
          selectHeroPet('clay-slime-3d', false);
        }
      });
    }
    if (tab2d) {
      tab2d.addEventListener('click', function () {
        if (state.stageMode !== '2d') {
          selectHeroPet('ember-sprite', false);
        }
      });
    }

    var stateBtns = document.querySelectorAll('[data-pet-state]');
    for (var j = 0; j < stateBtns.length; j++) {
      stateBtns[j].addEventListener('click', function (e) {
        setPetAction(e.currentTarget.getAttribute('data-pet-state'));
      });
    }

    var rotLeft = document.getElementById('btn-rot-left');
    var rotRight = document.getElementById('btn-rot-right');
    if (rotLeft) {
      rotLeft.addEventListener('click', function () {
        state.targetYawOffset -= 0.45;
        requestSingleDraw();
      });
    }
    if (rotRight) {
      rotRight.addEventListener('click', function () {
        state.targetYawOffset += 0.45;
        requestSingleDraw();
      });
    }

    var motionBtn = document.getElementById('btn-toggle-motion');
    if (motionBtn) {
      motionBtn.addEventListener('click', function () {
        state.paused = !state.paused;
        updateMotionToggleUI();
        requestSingleDraw();
      });
    }

    var viewport = document.getElementById('canvas-viewport');
    if (viewport) {
      viewport.addEventListener('pointermove', function (e) {
        var r = viewport.getBoundingClientRect();
        if (!r.width || !r.height) return;
        state.pointerX = ((e.clientX - r.left) / r.width - 0.5) * 2;
        state.pointerY = ((e.clientY - r.top) / r.height - 0.5) * 2;
        requestSingleDraw();
      });
      viewport.addEventListener('pointerleave', function () {
        state.pointerX = 0;
        state.pointerY = 0;
        requestSingleDraw();
      });
    }

    if (canvasEl) {
      canvasEl.addEventListener('click', function () {
        if (state.petAction === 'sleep') {
          setPetAction('idle');
        }
        triggerJumpBurst();
        requestSingleDraw();
      });
      canvasEl.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          state.targetYawOffset -= 0.4;
          requestSingleDraw();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          state.targetYawOffset += 0.4;
          requestSingleDraw();
        } else if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          triggerJumpBurst();
          requestSingleDraw();
        }
      });
    }

    // Capsule Demo
    var chipFile = document.getElementById('capsule-chip-file');
    var chipPlan = document.getElementById('capsule-chip-plan');
    var sendBtn = document.getElementById('capsule-send-btn');
    var promptInput = document.getElementById('capsule-prompt-input');
    var dismissBtn = document.getElementById('capsule-dismiss-btn');

    if (chipFile) {
      chipFile.addEventListener('click', function () {
        toggleCapsuleToken(t('hero.capsule.fileToken'), chipFile);
      });
    }
    if (chipPlan) {
      chipPlan.addEventListener('click', function () {
        toggleCapsuleToken(t('hero.capsule.planToken'), chipPlan);
      });
    }
    if (promptInput) {
      promptInput.addEventListener('input', function () {
        state.promptTouched = true;
      });
      promptInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          runCapsulePromptDemo();
        }
      });
    }
    if (sendBtn) sendBtn.addEventListener('click', runCapsulePromptDemo);
    if (dismissBtn) {
      dismissBtn.addEventListener('click', function () {
        var card = document.getElementById('capsule-result-card');
        if (card) card.hidden = true;
        state.capsuleState = 'ready';
        updateCapsuleStatusUI();
        setPetAction('idle');
      });
    }

    // OS Switcher & Copy
    var osTabs = document.querySelectorAll('[data-os]');
    for (var m = 0; m < osTabs.length; m++) {
      osTabs[m].addEventListener('click', function (e) {
        setOsTab(e.currentTarget.getAttribute('data-os'));
      });
      osTabs[m].addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          var next = state.activeOs === 'mac' ? 'win' : 'mac';
          setOsTab(next);
          var focusTarget = document.getElementById(next === 'mac' ? 'os-tab-mac' : 'os-tab-win');
          if (focusTarget) focusTarget.focus();
        }
      });
    }

    var copyBtns = document.querySelectorAll('[data-copy-target]');
    for (var n = 0; n < copyBtns.length; n++) {
      copyBtns[n].addEventListener('click', function (e) {
        var btn = e.currentTarget;
        copyCommandText(btn.getAttribute('data-copy-target'), btn);
      });
    }

    // Gallery Search & Reset
    var searchInput = document.getElementById('gallery-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function (e) {
        state.galleryQuery = e.target.value || '';
        renderGallery();
      });
    }
    var resetBtn = document.getElementById('gallery-reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.galleryTheme = 'all';
        state.galleryQuery = '';
        if (searchInput) searchInput.value = '';
        renderThemeFilters();
        renderGallery();
      });
    }

    // Rescue Mode Tabs
    var rescueTabs = document.querySelectorAll('[data-rescue-mode]');
    for (var r = 0; r < rescueTabs.length; r++) {
      rescueTabs[r].addEventListener('click', function (e) {
        setRescueMode(e.currentTarget.getAttribute('data-rescue-mode'));
      });
    }

    // Offscreen IntersectionObserver to save CPU/battery when scrolled away
    if ('IntersectionObserver' in window && viewport) {
      var obs = new IntersectionObserver(
        function (entries) {
          for (var idx = 0; idx < entries.length; idx++) {
            state.heroVisible = entries[idx].isIntersecting;
            if (state.heroVisible) requestSingleDraw();
          }
        },
        { threshold: 0.05 }
      );
      obs.observe(viewport);
    }
  }

  // Boot
  setOsTab(state.activeOs);
  bindEvents();
  applyLocalization();
  requestSingleDraw();
})();
