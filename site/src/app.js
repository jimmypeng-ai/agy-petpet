/* PetPet Website — Hash Router, 60-Pet Directory, Cursor Companion, 3D Rig Engine & Live 8x11 Sheet Tester */
(function () {
  'use strict';

  var DATA = window.PETPET_SITE_DATA;
  if (!DATA) return;

  var LOCALES = DATA.locales;
  var THEMES = DATA.themes;
  var PETS = DATA.pets;
  var SHEET_SPEC = DATA.sheetSpec || { cellWidth: 192, cellHeight: 208, cols: 8, rows: 11 };
  var ASSET_ROOT = document.documentElement.getAttribute('data-asset-root') || '.';

  var ROW_SPECS = [
    { row: 0, id: 'idle', label: 'R0 Idle', frames: 6 },
    { row: 1, id: 'running-right', label: 'R1 Run R', frames: 8 },
    { row: 2, id: 'running-left', label: 'R2 Run L', frames: 8 },
    { row: 3, id: 'waving', label: 'R3 Wave', frames: 4 },
    { row: 4, id: 'jumping', label: 'R4 Jump', frames: 5 },
    { row: 5, id: 'failed', label: 'R5 Failed', frames: 8 },
    { row: 6, id: 'waiting', label: 'R6 Wait', frames: 6 },
    { row: 7, id: 'running', label: 'R7 Working', frames: 6 },
    { row: 8, id: 'review', label: 'R8 Review', frames: 6 },
    { row: 9, id: 'look-1', label: 'R9 Gaze A', frames: 8 },
    { row: 10, id: 'look-2', label: 'R10 Gaze B', frames: 8 },
  ];

  var ACTION_TO_ROW = {
    idle: 0,
    working: 7,
    celebrate: 4,
    sleep: 6,
  };

  var INSTALL_CMDS = {
    mac: 'bash <(curl -fsSL https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh)',
    win: 'irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex',
  };

  function getStripInstallText() {
    if (state.os === 'prompt') {
      return t('installBar.promptCmd');
    }
    return INSTALL_CMDS[state.os] || INSTALL_CMDS.mac;
  }

  var reducedMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;

  var state = {
    locale: resolveInitialLocale(),
    theme: document.documentElement.getAttribute('data-theme') || 'light',
    route: 'pets', // 'pets' | 'creators' | 'install'
    os: 'prompt',
    galleryTheme: 'all',
    galleryQuery: '',
    globalMotion: 'idle', // 'idle' | 'working' | 'celebrate' | 'sleep'
    hoveredPetId: null,

    // Cursor follower companion
    cursorPetId: null,
    mouseX: window.innerWidth * 0.5,
    mouseY: window.innerHeight * 0.5,
    cursorX: window.innerWidth * 0.5,
    cursorY: window.innerHeight * 0.5,

    // 3D / Motion Inspector Modal
    modalOpen: false,
    modalPetId: 'voxel-shiba-3d',
    modalMotion: 'idle',
    modalYaw: -0.35,
    modalDragging: false,
    modalDragStartX: 0,
    modalDragBaseYaw: -0.35,

    // Creator Live Sheet & Photo Tester
    tester: {
      sourceType: 'sheet', // 'sheet' | 'photo'
      sampleId: 'ember-sprite',
      slug: 'ember-sprite',
      displayName: 'Ember Flame Sprite',
      imgUrl: assetUrl('./skins/ember-sprite/sheet.png'),
      rawPngBytes: null,
      naturalW: 1536,
      naturalH: 2288,
      cellW: SHEET_SPEC.cellWidth,
      cellH: SHEET_SPEC.cellHeight,
      pixelMode: true,
      stickerRim: true,
      stripWhiteBg: false,
      showGrid: true,
      atlasView: false,
      fps: 8,
      activeRow: 0,
      processedCanvas: null,
      processedKey: '',
    },

    activeRecipeTab: 'pixel',

    // Install Page Capsule Demo
    capsulePetId: 'voxel-shiba-3d',
    capsuleMotion: 'idle',
    capsuleStatus: 'idle',
    capsuleTimerA: null,
    capsuleTimerB: null,
  };

  var imageCache = Object.create(null);
  var cardCanvases = [];
  var toastTimer = null;

  function assetUrl(rel) {
    if (!rel) return '';
    if (rel.indexOf('http://') === 0 || rel.indexOf('https://') === 0 || rel.indexOf('blob:') === 0 || rel.indexOf('data:') === 0) {
      return rel;
    }
    if (rel.indexOf('./') === 0) {
      return ASSET_ROOT + rel.slice(1);
    }
    return rel;
  }

  function resolveLocaleCode(raw) {
    if (!raw) return null;
    var s = String(raw).toLowerCase();
    if (s.indexOf('zh') === 0) return 'zh-CN';
    if (s.indexOf('ja') === 0) return 'ja';
    if (s.indexOf('en') === 0) return 'en';
    return null;
  }

  function resolveInitialLocale() {
    try {
      var params = new URLSearchParams(window.location.search);
      var fromQuery = resolveLocaleCode(params.get('lang'));
      if (fromQuery && LOCALES[fromQuery]) return fromQuery;
    } catch (e) {}
    var ssgAttr = resolveLocaleCode(document.documentElement.getAttribute('data-ssg-locale'));
    if (ssgAttr && LOCALES[ssgAttr]) return ssgAttr;
    return 'en';
  }

  function getNested(obj, keyPath) {
    var parts = keyPath.split('.');
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return '';
      cur = cur[parts[i]];
    }
    return typeof cur === 'string' ? cur : '';
  }

  function t(key) {
    var dict = LOCALES[state.locale] || LOCALES.en;
    return getNested(dict, key) || getNested(LOCALES.en, key) || key;
  }

  function getPetById(id) {
    for (var i = 0; i < PETS.length; i++) {
      if (PETS[i].id === id) return PETS[i];
    }
    return PETS[0];
  }

  function getThemeById(id) {
    for (var i = 0; i < THEMES.length; i++) {
      if (THEMES[i].id === id) return THEMES[i];
    }
    return THEMES[0];
  }

  function getPetName(pet) {
    if (!pet || !pet.name) return '';
    return pet.name[state.locale] || pet.name.en || pet.id;
  }

  function getPetDesc(pet) {
    if (!pet || !pet.desc) return '';
    return pet.desc[state.locale] || pet.desc.en || '';
  }

  function loadImg(src) {
    if (!src) return null;
    if (imageCache[src]) return imageCache[src];
    var img = new Image();
    var rec = { img: img, loaded: false, failed: false };
    img.onload = function () {
      rec.loaded = true;
    };
    img.onerror = function () {
      rec.failed = true;
    };
    img.src = src;
    imageCache[src] = rec;
    return rec;
  }

  function showToast(msg) {
    var el = document.getElementById('site-toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.hidden = true;
    }, 4500);
  }

  function resetCopyFeedback(button) {
    if (!button || !button._copyTimer) return;
    clearTimeout(button._copyTimer);
    (button.querySelector('[data-copy-label]') || button).textContent = button._copyLabel;
    button._copyTimer = null;
  }

  function copyText(text, labelMsg, button) {
    function report(success) {
      showToast(success ? (labelMsg || t('installBar.copied')) : t('installBar.copyFailed'));
      resetCopyFeedback(button);
      if (success && button) {
        var label = button.querySelector('[data-copy-label]') || button;
        if (!button._copyLabel) button._copyLabel = label.textContent;
        label.textContent = t('installBar.copied');
        button._copyTimer = setTimeout(function () {
          resetCopyFeedback(button);
        }, 3000);
      }
      return success;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        function () {
          return report(true);
        },
        function () {
          return report(fallbackCopy(text));
        }
      );
    }
    return Promise.resolve(report(fallbackCopy(text)));
  }

  function fallbackCopy(text) {
    var previousFocus = document.activeElement;
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var copied = false;
    try { copied = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    if (previousFocus && previousFocus.focus) previousFocus.focus({ preventScroll: true });
    return copied;
  }

  function buildPetAgyPrompt(pet) {
    if (!pet) return '';
    var name = getPetName(pet).replace(/"/g, '');
    if (state.locale === 'zh-CN') {
      return '请使用 PetPet 的 select_skin 工具，把我的 Antigravity 桌面宠物切换为「' + name + '」（ID: ' + pet.id + '）。';
    }
    if (state.locale === 'ja') {
      return 'PetPet の select_skin を使って、Antigravity のデスクトップペットを「' + name + '」（' + pet.id + '）に切り替えてください。';
    }
    return 'Use PetPet (select_skin) to switch my Antigravity desktop pet to "' + name + '" (' + pet.id + ').';
  }

  function buildLocalStudioUrl(pet) {
    if (!pet) return 'http://127.0.0.1:19823/studio';
    return 'http://127.0.0.1:19823/studio?templateId=' + encodeURIComponent(pet.id) + '&lang=' + encodeURIComponent(state.locale);
  }

  function buildLocalBridgeCli(pet) {
    if (!pet) return '';
    return 'curl -sX POST http://127.0.0.1:19823/select-skin -H "Content-Type: application/json" -d \'{"skinId":"' + pet.id + '"}\'';
  }

  // -------------------- Hash Router (#/, #/creators, #/install) --------------------

  function parseRouteFromHash() {
    var h = (window.location.hash || '#/').toLowerCase();
    if (h.indexOf('#/creators') === 0) return 'creators';
    if (h.indexOf('#/install') === 0) return 'install';
    return 'pets';
  }

  function syncRouteFromHash() {
    var next = parseRouteFromHash();
    state.route = next;

    var views = document.querySelectorAll('[data-route-view]');
    for (var i = 0; i < views.length; i++) {
      var isMatch = views[i].getAttribute('data-route-view') === next;
      views[i].hidden = !isMatch;
    }

    var navLinks = document.querySelectorAll('[data-route-link]');
    for (var j = 0; j < navLinks.length; j++) {
      var active = navLinks[j].getAttribute('data-route-link') === next;
      if (active) {
        navLinks[j].setAttribute('aria-current', 'page');
      } else {
        navLinks[j].removeAttribute('aria-current');
      }
    }

    // Keep language switcher links preserving current hash route
    var localeLinks = document.querySelectorAll('[data-locale-link]');
    var hashSuffix = window.location.hash || '#/';
    for (var k = 0; k < localeLinks.length; k++) {
      var baseHref = localeLinks[k].getAttribute('data-base-href');
      if (!baseHref) {
        baseHref = localeLinks[k].getAttribute('href').split('#')[0];
        localeLinks[k].setAttribute('data-base-href', baseHref);
      }
      localeLinks[k].setAttribute('href', baseHref + hashSuffix);
    }
  }

  // -------------------- Localization (for ?lang= override & dynamic labels) --------------------

  function applyDomTranslations() {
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

    var phNodes = document.querySelectorAll('[data-i18n-placeholder]');
    for (var p = 0; p < phNodes.length; p++) {
      var pVal = t(phNodes[p].getAttribute('data-i18n-placeholder'));
      if (pVal) phNodes[p].setAttribute('placeholder', pVal);
    }

    var ariaNodes = document.querySelectorAll('[data-i18n-aria]');
    for (var a = 0; a < ariaNodes.length; a++) {
      var aVal = t(ariaNodes[a].getAttribute('data-i18n-aria'));
      if (aVal) ariaNodes[a].setAttribute('aria-label', aVal);
    }

    var tipNodes = document.querySelectorAll('[data-i18n-tooltip]');
    for (var q = 0; q < tipNodes.length; q++) {
      var qVal = t(tipNodes[q].getAttribute('data-i18n-tooltip'));
      if (qVal) tipNodes[q].setAttribute('data-tooltip', qVal);
    }

    var codeMap = { en: 'EN', 'zh-CN': '中', ja: '日' };
    var railCode = document.getElementById('rail-lang-code');
    if (railCode) railCode.textContent = codeMap[state.locale] || 'EN';
  }

  // -------------------- Gallery Filtering, Install Bar & Cursor Companion --------------------

  function updateInstallStripUI() {
    resetCopyFeedback(document.getElementById('btn-strip-copy'));
    var tabs = document.querySelectorAll('[data-os-tab]');
    for (var i = 0; i < tabs.length; i++) {
      var isSel = tabs[i].getAttribute('data-os-tab') === state.os;
      tabs[i].setAttribute('aria-selected', isSel ? 'true' : 'false');
      tabs[i].tabIndex = isSel ? 0 : -1;
    }
    var codeEl = document.getElementById('strip-install-code');
    if (codeEl) codeEl.textContent = getStripInstallText();
    var panel = document.getElementById('install-strip-panel');
    if (panel) panel.setAttribute('aria-labelledby', 'install-tab-' + state.os);
  }

  function applyGalleryFilters() {
    var query = state.galleryQuery.trim().toLowerCase();
    var themeId = state.galleryTheme;
    var cards = document.querySelectorAll('#gallery-grid .petCard');
    var shown = 0;

    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var pid = card.getAttribute('data-pet-id');
      var pet = getPetById(pid);
      var cTheme = card.getAttribute('data-theme-id');

      var themeOk = themeId === 'all' || cTheme === themeId;
      var queryOk = true;
      if (query) {
        var hay = (
          pid +
          ' ' +
          (pet ? pet.name.en + ' ' + pet.name['zh-CN'] + ' ' + pet.name.ja + ' ' + getPetDesc(pet) + ' ' + pet.renderMode : '')
        ).toLowerCase();
        queryOk = hay.indexOf(query) !== -1;
      }

      var visible = themeOk && queryOk;
      card.hidden = !visible;
      if (visible) shown++;
    }

    var filterBtns = document.querySelectorAll('#theme-filter-track [data-filter-theme]');
    for (var j = 0; j < filterBtns.length; j++) {
      var bTheme = filterBtns[j].getAttribute('data-filter-theme');
      filterBtns[j].setAttribute('aria-pressed', bTheme === themeId ? 'true' : 'false');
    }

    var countEl = document.getElementById('gallery-result-count');
    if (countEl) {
      if (themeId === 'all' && !query) {
        countEl.textContent = t('gallery.resultAll');
      } else {
        var label = shown + ' ' + t('gallery.resultFilteredSuffix');
        if (themeId !== 'all') {
          var th = getThemeById(themeId);
          var thName = (th && th.name && (th.name[state.locale] || th.name.en)) || themeId;
          label += ' · ' + thName;
        }
        countEl.textContent = label;
      }
    }

    var emptyBox = document.getElementById('gallery-empty');
    if (emptyBox) emptyBox.hidden = shown > 0;
  }

  function toggleCursorCompanion(petId) {
    if (state.cursorPetId === petId) {
      state.cursorPetId = null;
    } else {
      state.cursorPetId = petId;
      var pet = getPetById(petId);
      if (pet && !pet.is3D) {
        if (pet.hasSheet && pet.sheetUrl) loadImg(assetUrl(pet.sheetUrl));
        loadImg(assetUrl(pet.previewUrl));
      }
    }
    syncCursorCompanionUI();
  }

  function syncCursorCompanionUI() {
    var cursorCanvas = document.getElementById('cursor-companion');
    var statusWrap = document.getElementById('cursor-status-wrap');
    var activeNameEl = document.getElementById('cursor-active-name');
    var engineNote = document.getElementById('gallery-engine-note');

    if (state.cursorPetId) {
      var pet = getPetById(state.cursorPetId);
      if (cursorCanvas) cursorCanvas.hidden = false;
      if (statusWrap) statusWrap.hidden = false;
      if (engineNote) engineNote.hidden = true;
      if (activeNameEl && pet) activeNameEl.textContent = getPetName(pet);
    } else {
      if (cursorCanvas) cursorCanvas.hidden = true;
      if (statusWrap) statusWrap.hidden = true;
      if (engineNote) engineNote.hidden = false;
    }

    var cards = document.querySelectorAll('#gallery-grid .petCard');
    for (var i = 0; i < cards.length; i++) {
      var cid = cards[i].getAttribute('data-pet-id');
      var isCur = cid === state.cursorPetId;
      cards[i].classList.toggle('isCursorActive', isCur);
      var qBtn = cards[i].querySelector('[data-card-action="cursor"]');
      if (qBtn) {
        qBtn.classList.toggle('activeSoft', isCur);
        qBtn.setAttribute('aria-pressed', isCur ? 'true' : 'false');
      }
    }
  }

  // Upgrade True-3D and baked 8x11 sheet cards with live canvases + hover canvas on all 54 2.5D cards
  function initGalleryLiveCanvases() {
    var cards = document.querySelectorAll('#gallery-grid .petCard');
    cardCanvases = [];

    for (var i = 0; i < cards.length; i++) {
      (function (card) {
        var pid = card.getAttribute('data-pet-id');
        var pet = getPetById(pid);
        if (!pet) return;

        var stage = card.querySelector('.petCardPreview');
        var staticImg = card.querySelector('.petSpriteImg');
        if (!stage) return;

        card.addEventListener('mouseenter', function () {
          state.hoveredPetId = pid;
          if (!pet.is3D && !card._hasCanvas) {
            mountCardCanvas(card, pet, stage, staticImg);
          }
        });
        card.addEventListener('mouseleave', function () {
          if (state.hoveredPetId === pid) state.hoveredPetId = null;
        });

        if (pet.is3D || pet.hasSheet) {
          mountCardCanvas(card, pet, stage, staticImg);
        }
      })(cards[i]);
    }
  }

  function prepareHiDpiCanvas(canvas, fallbackW, fallbackH) {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var rect = canvas.getBoundingClientRect();
    var cssW = rect.width > 8 ? rect.width : fallbackW;
    var cssH = rect.height > 8 ? rect.height : fallbackH;
    var targetW = Math.round(cssW * dpr);
    var targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: cssW, h: cssH, dpr: dpr };
  }

  function mountCardCanvas(card, pet, stage, staticImg) {
    if (card._hasCanvas) return;
    card._hasCanvas = true;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var canvas = document.createElement('canvas');
    canvas.className = 'petLiveCanvas';
    canvas.width = Math.round(128 * dpr);
    canvas.height = Math.round(128 * dpr);
    canvas.setAttribute('aria-hidden', 'true');
    if (staticImg) staticImg.hidden = true;
    stage.appendChild(canvas);

    if (!pet.is3D) {
      if (pet.hasSheet && pet.sheetUrl) loadImg(assetUrl(pet.sheetUrl));
      loadImg(assetUrl(pet.previewUrl));
    }

    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cardCanvases.push({
      card: card,
      pet: pet,
      canvas: canvas,
      ctx: ctx,
      cssW: 128,
      cssH: 128,
    });
  }

  // -------------------- 3D Soft-Clay & Voxel Software Renderer --------------------

  function hexToRgb(hex) {
    var clean = hex.replace('#', '');
    var num = parseInt(clean, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  function shadeHex(hex, factor) {
    var c = hexToRgb(hex);
    return (
      'rgb(' +
      Math.max(0, Math.min(255, Math.round(c.r * factor))) +
      ',' +
      Math.max(0, Math.min(255, Math.round(c.g * factor))) +
      ',' +
      Math.max(0, Math.min(255, Math.round(c.b * factor))) +
      ')'
    );
  }

  function tintLightHex(hex, mixWhite) {
    var c = hexToRgb(hex);
    return (
      'rgb(' +
      Math.round(c.r + (255 - c.r) * mixWhite) +
      ',' +
      Math.round(c.g + (255 - c.g) * mixWhite) +
      ',' +
      Math.round(c.b + (255 - c.b) * mixWhite) +
      ')'
    );
  }

  function rotateX(p, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return { x: p.x, y: p.y * c - p.z * s, z: p.y * s + p.z * c };
  }
  function rotateY(p, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return { x: p.x * c + p.z * s, y: p.y, z: -p.x * s + p.z * c };
  }
  function rotateZ(p, a) {
    var c = Math.cos(a), s = Math.sin(a);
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
    return { x: cx + p.x * scale * f, y: cy - p.y * scale * f, z: p.z, f: f };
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
        color: color,
        gloss: opts && opts.gloss != null ? opts.gloss : 0.35,
        emissive: Boolean(opts && opts.emissive),
      });
    }
    function addVoxelBox(x, y, z, w, h, d, color, localPose) {
      var hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;
      var corners = [
        { x: x - hw, y: y - hh, z: z - hd },
        { x: x + hw, y: y - hh, z: z - hd },
        { x: x + hw, y: y + hh, z: z - hd },
        { x: x - hw, y: y + hh, z: z - hd },
        { x: x - hw, y: y - hh, z: z + hd },
        { x: x + hw, y: y - hh, z: z + hd },
        { x: x + hw, y: y + hh, z: z + hd },
        { x: x - hw, y: y + hh, z: z + hd },
      ].map(function (c) { return toWorld(c, localPose); });

      var faces = [
        { idx: [4, 5, 6, 7], shade: 1.02 },
        { idx: [1, 0, 3, 2], shade: 0.68 },
        { idx: [3, 7, 6, 2], shade: 1.14 },
        { idx: [0, 1, 5, 4], shade: 0.58 },
        { idx: [5, 1, 2, 6], shade: 0.88 },
        { idx: [0, 4, 7, 3], shade: 0.80 },
      ];
      for (var i = 0; i < faces.length; i++) {
        var f = faces[i];
        var v0 = corners[f.idx[0]], v1 = corners[f.idx[1]], v2 = corners[f.idx[2]], v3 = corners[f.idx[3]];
        var crossZ = (v1.x - v0.x) * (v2.y - v0.y) - (v1.y - v0.y) * (v2.x - v0.x);
        if (crossZ <= 0) continue;
        items.push({
          kind: 'poly',
          zDepth: (v0.z + v1.z + v2.z + v3.z) * 0.25,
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
      ].map(function (v) { return toWorld(v, localPose); });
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
        var tr = tris[i];
        var a = rawVerts[tr.idx[0]], b = rawVerts[tr.idx[1]], c = rawVerts[tr.idx[2]];
        if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) <= 0) continue;
        items.push({
          kind: 'poly',
          zDepth: (a.z + b.z + c.z) / 3,
          verts: [a, b, c],
          fill: tr.shade > 1 ? tintLightHex(color, 0.25) : shadeHex(color, tr.shade),
          stroke: shadeHex(color, 0.65),
        });
      }
    }
    return { items: items, addClaySphere: addClaySphere, addVoxelBox: addVoxelBox, addOctahedron: addOctahedron };
  }

  function buildRigGeometry(petId, clock, action, yaw) {
    var isWorking = action === 'working';
    var isCelebrate = action === 'celebrate';
    var isSleep = action === 'sleep';

    var breathFreq = isWorking ? 5.6 : isSleep ? 1.5 : 2.5;
    var breath = Math.sin(clock * breathFreq);
    var celebHop = isCelebrate ? Math.abs(Math.sin(clock * 5.2)) * 0.22 : 0;
    var spinYaw = isCelebrate ? Math.sin(clock * 2.6) * 0.35 : 0;

    var rootPose = {
      tx: 0,
      ty: -0.04 + celebHop + (isSleep ? -0.04 : Math.max(0, breath) * 0.025),
      tz: 0,
      sx: 1 - breath * (isWorking ? 0.03 : 0.018),
      sy: 1 + breath * (isWorking ? 0.038 : 0.024),
      sz: 1,
      rx: isSleep ? 0.16 : 0.08,
      ry: (yaw != null ? yaw : -0.34) + spinYaw,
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
      var slimeFace = { tx: 0, ty: 0, tz: 0, rx: headPose.rx * 0.5, ry: headPose.ry * 0.5 };
      for (var s = -1; s <= 1; s += 2) {
        sb.addClaySphere(s * 0.18, 0.04, 0.46, 0.068, isSleep ? 0.022 : 0.08, 0.05, '#171a26', slimeFace, { gloss: 0.6 });
        if (!isSleep) sb.addClaySphere(s * 0.18 - 0.02, 0.07, 0.51, 0.023, 0.023, 0.02, '#ffffff', slimeFace, { emissive: true });
        sb.addClaySphere(s * 0.29, -0.07, 0.40, 0.085, 0.045, 0.04, '#fa8aa3', slimeFace, { gloss: 0.2 });
      }
      sb.addClaySphere(0, -0.03, 0.46, 0.055, 0.022, 0.02, '#171a26', slimeFace, { gloss: 0.2 });
      sb.addClaySphere(0, 0.42, 0.02, 0.15, 0.13, 0.13, '#fcfbf9', slimeFace, { gloss: 0.25 });
      sb.addClaySphere(-0.13, 0.38, 0.02, 0.11, 0.10, 0.10, '#f8fafc', slimeFace, { gloss: 0.25 });
      sb.addClaySphere(0.13, 0.38, 0.02, 0.11, 0.10, 0.10, '#f8fafc', slimeFace, { gloss: 0.25 });
      var orbAngle = clock * (isWorking ? 3.0 : 1.6);
      sb.addOctahedron(Math.cos(orbAngle) * 0.72, 0.34 + Math.sin(orbAngle * 2) * 0.07, Math.sin(orbAngle) * 0.56, 0.10, '#fbbf24', { ry: orbAngle * 1.5, rz: 0.22 });
    } else if (petId === 'voxel-shiba-3d') {
      sb.addVoxelBox(0, -0.20, -0.02, 0.46, 0.38, 0.48, '#f59e33', null);
      sb.addVoxelBox(0, -0.21, 0.21, 0.30, 0.26, 0.08, '#fdf5e3', null);
      sb.addVoxelBox(0, -0.01, -0.01, 0.50, 0.08, 0.52, '#eb3d3d', null);
      sb.addVoxelBox(-0.15, -0.35 + Math.max(0, pawTap), 0.17, 0.14, 0.15, 0.16, '#fdf5e3', null);
      sb.addVoxelBox(0.15, -0.35 + Math.max(0, -pawTap), 0.17, 0.14, 0.15, 0.16, '#fdf5e3', null);
      sb.addVoxelBox(-0.15, -0.35, -0.16, 0.14, 0.15, 0.16, '#fdf5e3', null);
      sb.addVoxelBox(0.15, -0.35, -0.16, 0.14, 0.15, 0.16, '#fdf5e3', null);
      var shibaTail = { tx: 0, ty: -0.14, tz: -0.26, rz: tailWag, rx: -0.45 };
      sb.addVoxelBox(0, 0.12, -0.04, 0.13, 0.26, 0.13, '#f59e33', shibaTail);
      sb.addVoxelBox(0, 0.24, 0.04, 0.12, 0.12, 0.12, '#fdf5e3', shibaTail);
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
      sb.addClaySphere(0, -0.22, 0.38, 0.065, 0.13, 0.065, '#fa7524', null, { gloss: 0.36 });
      sb.addClaySphere(0.02, -0.10, 0.39, 0.05, 0.045, 0.045, '#3dc761', null, { gloss: 0.3 });
      var bunHead = { tx: 0, ty: 0.20, tz: 0.02, rx: headPose.rx, ry: headPose.ry, rz: headPose.rz };
      sb.addClaySphere(0, 0, 0, 0.36, 0.31, 0.33, '#fcf5f7', bunHead, { gloss: 0.32 });
      sb.addClaySphere(0, -0.02, 0.34, 0.03, 0.026, 0.025, '#fa8fad', bunHead, { gloss: 0.35 });
      for (var sbun = -1; sbun <= 1; sbun += 2) {
        sb.addClaySphere(sbun * 0.14, 0.03, 0.31, 0.056, isSleep ? 0.02 : 0.06, 0.04, '#191926', bunHead, { gloss: 0.55 });
        if (!isSleep) sb.addClaySphere(sbun * 0.14 - 0.016, 0.055, 0.35, 0.02, 0.02, 0.015, '#ffffff', bunHead, { emissive: true });
        sb.addClaySphere(sbun * 0.21, -0.05, 0.28, 0.072, 0.04, 0.03, '#fa8fad', bunHead, { gloss: 0.2 });
        var flopSway = Math.sin(clock * 2.4 + sbun) * 0.04;
        sb.addClaySphere(sbun * (0.34 + flopSway), 0.06, 0.02, 0.095, 0.22, 0.08, '#fcf5f7', bunHead, { gloss: 0.28 });
        sb.addClaySphere(sbun * (0.34 + flopSway), 0.05, 0.07, 0.055, 0.14, 0.04, '#fa8fad', bunHead, { gloss: 0.22 });
      }
    } else {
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

  function drawPetOnCanvas(ctx, w, h, pet, clock, action, yaw) {
    ctx.clearRect(0, 0, w, h);
    if (!pet) return;

    var cx = w * 0.5;
    var cy = h * 0.56;

    if (pet.is3D) {
      var unitScale = Math.min(w, h) * 0.56;
      var items = buildRigGeometry(pet.id, clock, action, yaw);
      items.sort(function (a, b) { return a.zDepth - b.zDepth; });

      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        if (item.kind === 'poly') {
          var pts = item.verts.map(function (v) { return projectPoint(v, cx, cy, unitScale); });
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (var pIdx = 1; pIdx < pts.length; pIdx++) ctx.lineTo(pts[pIdx].x, pts[pIdx].y);
          ctx.closePath();
          ctx.fillStyle = item.fill;
          ctx.fill();
          ctx.strokeStyle = item.stroke;
          ctx.lineWidth = 1.05;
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
      return;
    }

    var rowIdx = ACTION_TO_ROW[action] != null ? ACTION_TO_ROW[action] : 0;
    var rowSpec = ROW_SPECS[rowIdx] || ROW_SPECS[0];

    if (pet.hasSheet && pet.sheetUrl) {
      var sRec = loadImg(assetUrl(pet.sheetUrl));
      if (sRec && sRec.loaded) {
        var cw = Math.floor(sRec.img.naturalWidth / 8) || SHEET_SPEC.cellWidth;
        var ch = Math.floor(sRec.img.naturalHeight / 11) || SHEET_SPEC.cellHeight;
        var col = reducedMotion ? 0 : Math.floor(clock * 7) % rowSpec.frames;
        var drawH = Math.min(w, h) * 0.94;
        var drawW = drawH * (cw / ch);
        ctx.save();
        ctx.imageSmoothingEnabled = pet.renderMode !== 'pixel';
        ctx.drawImage(
          sRec.img,
          col * cw,
          rowSpec.row * ch,
          cw,
          ch,
          cx - drawW * 0.5,
          cy - drawH * 0.53,
          drawW,
          drawH
        );
        ctx.restore();
        return;
      }
    }

    var pRec = loadImg(assetUrl(pet.previewUrl));
    if (pRec && pRec.loaded) {
      var colIdx = reducedMotion ? 0 : Math.floor(clock * 7) % rowSpec.frames;
      var m = computeSynthMotion(rowSpec.id, colIdx, rowSpec.frames);
      var size = Math.min(w, h) * 0.84;
      ctx.save();
      ctx.imageSmoothingEnabled = pet.renderMode !== 'pixel';
      ctx.translate(cx + m.ox, cy - 4 + m.oy);
      if (m.flipX) ctx.scale(-1, 1);
      ctx.scale(m.sx, m.sy);
      ctx.drawImage(pRec.img, -size * 0.5, -size * 0.5, size, size);
      ctx.restore();
    }
  }

  function computeSynthMotion(rowId, frameIdx, frameCount) {
    var phase = (frameIdx / Math.max(1, frameCount)) * Math.PI * 2;
    var m = { ox: 0, oy: 0, sx: 1, sy: 1, flipX: false };
    if (rowId === 'idle') {
      var b = Math.sin(phase);
      m.sx = 1 - b * 0.03;
      m.sy = 1 + b * 0.04;
      m.oy = -Math.max(0, b) * 3;
    } else if (rowId === 'running-right' || rowId === 'running-left') {
      var hop = Math.abs(Math.sin(phase * 2));
      m.flipX = rowId === 'running-left';
      m.ox = (m.flipX ? -1 : 1) * Math.sin(phase) * 5;
      m.oy = -hop * 8;
      m.sy = 1 + (hop - 0.5) * 0.07;
      m.sx = 1 - (hop - 0.5) * 0.05;
    } else if (rowId === 'waving') {
      var sw = Math.sin(phase);
      m.ox = sw * 4;
      m.oy = -Math.abs(sw) * 4;
    } else if (rowId === 'jumping') {
      var arc = Math.sin(((frameIdx + 0.5) / frameCount) * Math.PI);
      m.oy = -arc * 15;
      m.sx = 1 - arc * 0.06;
      m.sy = 1 + arc * 0.08;
    } else if (rowId === 'failed') {
      m.ox = (frameIdx % 2 === 0 ? 1 : -1) * (1 - frameIdx / 10) * 6;
      m.sy = 0.95;
      m.sx = 1.04;
    } else if (rowId === 'waiting') {
      var nod = Math.sin(phase);
      m.oy = nod * 2.5 + 2;
      m.sy = 0.97 - nod * 0.02;
    } else if (rowId === 'running') {
      var pulse = Math.abs(Math.sin(phase * 2));
      m.oy = -pulse * 7;
      m.ox = Math.sin(phase) * 2.5;
      m.sy = 1 + (pulse - 0.4) * 0.07;
    } else if (rowId === 'review') {
      m.ox = Math.sin(phase) * 4;
    } else {
      var ang = ((frameIdx % 8) * 45 * Math.PI) / 180;
      m.ox = Math.cos(ang) * 3.5;
      m.oy = Math.sin(ang) * 2.5;
    }
    return m;
  }

  // -------------------- 3D / Motion Inspector Modal --------------------

  function openInspectorModal(petId) {
    var pet = getPetById(petId);
    if (!pet) return;
    state.modalOpen = true;
    state.modalPetId = pet.id;
    state.modalMotion = state.globalMotion;
    state.modalYaw = -0.35;

    var backdrop = document.getElementById('pet-inspector-backdrop');
    var kicker = document.getElementById('modal-pet-kicker');
    var title = document.getElementById('modal-pet-title');
    var desc = document.getElementById('modal-pet-desc');
    var promptEl = document.getElementById('modal-agy-prompt');
    var studioBtn = document.getElementById('btn-modal-studio');
    var studioUrlEl = document.getElementById('modal-studio-url');
    var cli = document.getElementById('modal-cli-code');
    var hintCaption = document.getElementById('modal-hint-caption');
    var testerBtn = document.getElementById('btn-modal-tester');
    var stageBox = document.getElementById('modal-stage-box');

    var studioUrl = buildLocalStudioUrl(pet);
    if (kicker) kicker.textContent = pet.is3D ? t('modal.kicker3d') : t('modal.kicker2d');
    if (title) title.textContent = getPetName(pet);
    if (desc) desc.textContent = getPetDesc(pet);
    if (promptEl) promptEl.textContent = buildPetAgyPrompt(pet);
    if (studioBtn) studioBtn.setAttribute('href', studioUrl);
    if (studioUrlEl) studioUrlEl.textContent = studioUrl;
    if (cli) cli.textContent = buildLocalBridgeCli(pet);
    if (hintCaption) hintCaption.textContent = pet.is3D ? t('modal.dragHint3d') : t('modal.hint2d');
    if (testerBtn) testerBtn.hidden = Boolean(pet.is3D);
    if (stageBox) stageBox.style.cursor = pet.is3D ? 'grab' : 'default';

    var mBtns = document.querySelectorAll('[data-modal-motion]');
    for (var i = 0; i < mBtns.length; i++) {
      var act = mBtns[i].getAttribute('data-modal-motion') === state.modalMotion;
      mBtns[i].setAttribute('aria-pressed', act ? 'true' : 'false');
    }

    if (!pet.is3D) {
      if (pet.hasSheet && pet.sheetUrl) loadImg(assetUrl(pet.sheetUrl));
      loadImg(assetUrl(pet.previewUrl));
    }

    if (backdrop) backdrop.hidden = false;
  }

  function closeInspectorModal() {
    state.modalOpen = false;
    var backdrop = document.getElementById('pet-inspector-backdrop');
    if (backdrop) backdrop.hidden = true;
  }

  // -------------------- Creator Live Sprite Sheet & 1-Photo Workbench --------------------

  function loadSampleIntoTester(petId) {
    var pet = getPetById(petId);
    if (!pet) return;

    var useSheet = Boolean(pet.hasSheet && pet.sheetUrl);
    var url = assetUrl(useSheet ? pet.sheetUrl : pet.previewUrl);

    state.tester.sampleId = pet.id;
    state.tester.slug = pet.id;
    state.tester.displayName = getPetName(pet);
    state.tester.pixelMode = pet.renderMode === 'pixel';
    state.tester.stripWhiteBg = false;
    state.tester.rawPngBytes = null;
    state.tester.processedCanvas = null;

    var slugIn = document.getElementById('tester-slug-input');
    var nameIn = document.getElementById('tester-name-input');
    if (slugIn) slugIn.value = state.tester.slug;
    if (nameIn) nameIn.value = state.tester.displayName;

    var chips = document.querySelectorAll('[data-tester-sample]');
    for (var i = 0; i < chips.length; i++) {
      var match = chips[i].getAttribute('data-tester-sample') === pet.id;
      chips[i].setAttribute('aria-pressed', match ? 'true' : 'false');
    }

    loadTesterImageFromUrl(url, useSheet ? 'sheet' : 'photo');
    syncTesterToggleUI();
    updateRecipeCode();
  }

  function loadTesterImageFromUrl(url, forcedMode) {
    var img = new Image();
    img.onload = function () {
      var w = img.naturalWidth || 512;
      var h = img.naturalHeight || 512;
      var ratio = w / h;
      var isSheet =
        forcedMode === 'sheet' ||
        (!forcedMode &&
          ((w % 8 === 0 && h % 11 === 0 && w >= 256) || (ratio >= 0.58 && ratio <= 0.78 && h >= 550)));

      state.tester.imgUrl = url;
      state.tester.sourceType = isSheet ? 'sheet' : 'photo';
      state.tester.naturalW = w;
      state.tester.naturalH = h;
      state.tester.cellW = isSheet ? Math.floor(w / 8) : 192;
      state.tester.cellH = isSheet ? Math.floor(h / 11) : 208;
      state.tester.processedCanvas = null;
      state.tester.loadedImg = img;
    };
    img.src = url;
  }

  function handleTesterFile(file) {
    if (!file) return;
    var baseName = file.name.replace(/\.[^.]+$/, '');
    var cleanSlug = baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'custom-pet';

    state.tester.sampleId = '';
    state.tester.slug = cleanSlug;
    state.tester.displayName = baseName.slice(0, 36) || 'Custom Pet';

    var slugIn = document.getElementById('tester-slug-input');
    var nameIn = document.getElementById('tester-name-input');
    if (slugIn) slugIn.value = state.tester.slug;
    if (nameIn) nameIn.value = state.tester.displayName;

    var chips = document.querySelectorAll('[data-tester-sample]');
    for (var i = 0; i < chips.length; i++) {
      chips[i].setAttribute('aria-pressed', 'false');
    }

    var reader = new FileReader();
    reader.onload = function () {
      state.tester.rawPngBytes = new Uint8Array(reader.result);
    };
    reader.readAsArrayBuffer(file);

    var objUrl = URL.createObjectURL(file);
    loadTesterImageFromUrl(objUrl, null);
    updateRecipeCode();
  }

  function getTesterProcessedSource() {
    var img = state.tester.loadedImg;
    if (!img) return null;
    if (!state.tester.stripWhiteBg) return img;

    var key = state.tester.imgUrl + '|cutout';
    if (state.tester.processedCanvas && state.tester.processedKey === key) {
      return state.tester.processedCanvas;
    }

    var off = document.createElement('canvas');
    off.width = img.naturalWidth;
    off.height = img.naturalHeight;
    var octx = off.getContext('2d');
    octx.drawImage(img, 0, 0);
    try {
      var imgData = octx.getImageData(0, 0, off.width, off.height);
      var d = imgData.data;
      for (var i = 0; i < d.length; i += 4) {
        if (d[i] >= 242 && d[i + 1] >= 242 && d[i + 2] >= 242) {
          d[i + 3] = 0;
        }
      }
      octx.putImageData(imgData, 0, 0);
    } catch (e) {}

    state.tester.processedCanvas = off;
    state.tester.processedKey = key;
    return off;
  }

  function renderTesterStage(clock) {
    var canvas = document.getElementById('tester-stage-canvas');
    if (!canvas) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var rect = canvas.getBoundingClientRect();
    if (rect.width < 10) return;

    var tw = Math.round(rect.width * dpr);
    var th = Math.round(rect.height * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }

    var ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    var w = rect.width;
    var h = rect.height;
    ctx.clearRect(0, 0, w, h);

    var src = getTesterProcessedSource();
    var rowSpec = ROW_SPECS[state.tester.activeRow] || ROW_SPECS[0];
    var col = reducedMotion ? 0 : Math.floor(clock * state.tester.fps) % rowSpec.frames;
    var rowTitle = t('creators.rows.r' + rowSpec.row) || rowSpec.label;

    var teleEl = document.getElementById('tester-telemetry-text');
    if (teleEl) {
      var dimLabel =
        state.tester.sourceType === 'sheet'
          ? state.tester.naturalW + 'x' + state.tester.naturalH + ' · 8x11 · ' + t('creators.tester.teleCellWord') + ' ' + state.tester.cellW + 'x' + state.tester.cellH
          : state.tester.naturalW + 'x' + state.tester.naturalH + ' · ' + t('creators.tester.telePhotoPrefix');
      teleEl.textContent = dimLabel + ' · ' + rowTitle + ' [' + (col + 1) + '/' + rowSpec.frames + ']';
    }

    if (!src) {
      ctx.restore();
      return;
    }

    if (state.tester.atlasView) {
      var padTop = 14;
      var padLeft = 36;
      var availW = w - padLeft - 14;
      var availH = h - padTop * 2;
      var atlasAspect = (8 * 192) / (11 * 208);
      var dh = availH;
      var dw = dh * atlasAspect;
      if (dw > availW) {
        dw = availW;
        dh = dw / atlasAspect;
      }
      var ox = padLeft + (availW - dw) * 0.5;
      var oy = (h - dh) * 0.5;
      var cellDw = dw / 8;
      var cellDh = dh / 11;

      ctx.imageSmoothingEnabled = !state.tester.pixelMode;

      if (state.tester.sourceType === 'sheet') {
        ctx.drawImage(src, ox, oy, dw, dh);
      } else {
        for (var rIdx = 0; rIdx < ROW_SPECS.length; rIdx++) {
          var rs = ROW_SPECS[rIdx];
          for (var cIdx = 0; cIdx < rs.frames; cIdx++) {
            var cOff = renderTesterSingleCellOffscreen(src, rs, cIdx);
            ctx.drawImage(cOff, ox + cIdx * cellDw, oy + rs.row * cellDh, cellDw, cellDh);
          }
        }
      }

      // Subtle 8x11 grid lines & left-margin R0..R10 labels
      ctx.strokeStyle = state.theme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 19, 14, 0.09)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox, oy, dw, dh);
      for (var gc = 1; gc < 8; gc++) {
        ctx.beginPath();
        ctx.moveTo(ox + gc * cellDw, oy);
        ctx.lineTo(ox + gc * cellDw, oy + dh);
        ctx.stroke();
      }
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.textBaseline = 'middle';
      for (var gr = 0; gr < 11; gr++) {
        if (gr > 0) {
          ctx.beginPath();
          ctx.moveTo(ox, oy + gr * cellDh);
          ctx.lineTo(ox + dw, oy + gr * cellDh);
          ctx.stroke();
        }
        ctx.fillStyle = gr === rowSpec.row ? '#c76a04' : (state.theme === 'dark' ? '#a39f95' : '#6e685d');
        ctx.fillText('R' + gr, ox - 24, oy + (gr + 0.5) * cellDh);
      }

      // Active row wash & active frame cell highlight
      ctx.fillStyle = 'rgba(199, 106, 4, 0.07)';
      ctx.fillRect(ox, oy + rowSpec.row * cellDh, dw, cellDh);
      ctx.strokeStyle = 'rgba(199, 106, 4, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox, oy + rowSpec.row * cellDh, dw, cellDh);

      ctx.strokeStyle = '#c76a04';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + col * cellDw, oy + rowSpec.row * cellDh, cellDw, cellDh);
      ctx.restore();
      return;
    }

    // Single Cell Stage View (192x208 proportion box)
    var boxH = Math.min(208, h - 26);
    var boxW = boxH * (192 / 208);
    var bx = (w - boxW) * 0.5;
    var by = (h - boxH) * 0.5;

    // Frame extraction into offscreen cell so we can apply crisp white sticker outline cleanly
    var cellOff = renderTesterSingleCellOffscreen(src, rowSpec, col);
    if (cellOff) {
      ctx.save();
      ctx.imageSmoothingEnabled = !state.tester.pixelMode;

      if (state.tester.stickerRim) {
        var rimOff = createWhiteSilhouette(cellOff);
        var offsets = [
          [-2, 0], [2, 0], [0, -2], [0, 2],
          [-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5],
        ];
        for (var r = 0; r < offsets.length; r++) {
          ctx.drawImage(rimOff, bx + offsets[r][0], by + offsets[r][1], boxW, boxH);
        }
      }
      ctx.drawImage(cellOff, bx, by, boxW, boxH);
      ctx.restore();
    }

    if (state.tester.showGrid) {
      ctx.save();
      ctx.strokeStyle = 'rgba(199, 106, 4, 0.72)';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(bx) + 0.5, Math.round(by) + 0.5, Math.round(boxW), Math.round(boxH));

      // 18% inner safe margin guide
      var mx = boxW * 0.14;
      var my = boxH * 0.14;
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(199, 106, 4, 0.38)';
      ctx.strokeRect(bx + mx, by + my, boxW - mx * 2, boxH - my * 2);
      ctx.setLineDash([]);

      ctx.font = '500 10.5px "JetBrains Mono", monospace';
      ctx.fillStyle = '#8c4a02';
      ctx.fillText('192x208', bx + 6, by + 13);
      ctx.restore();
    }

    ctx.restore();
  }

  var scratchCellCanvas = document.createElement('canvas');
  var scratchRimCanvas = document.createElement('canvas');

  function renderTesterSingleCellOffscreen(src, rowSpec, col) {
    var cw = 192;
    var ch = 208;
    scratchCellCanvas.width = cw;
    scratchCellCanvas.height = ch;
    var cctx = scratchCellCanvas.getContext('2d');
    cctx.clearRect(0, 0, cw, ch);
    cctx.imageSmoothingEnabled = !state.tester.pixelMode;

    if (state.tester.sourceType === 'sheet') {
      var scw = state.tester.cellW;
      var sch = state.tester.cellH;
      cctx.drawImage(src, col * scw, rowSpec.row * sch, scw, sch, 0, 0, cw, ch);
    } else {
      var m = computeSynthMotion(rowSpec.id, col, rowSpec.frames);
      var drawSize = 148;
      cctx.save();
      cctx.translate(cw * 0.5 + m.ox, ch * 0.54 + m.oy);
      if (m.flipX) cctx.scale(-1, 1);
      cctx.scale(m.sx, m.sy);
      cctx.drawImage(src, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
      cctx.restore();
    }
    return scratchCellCanvas;
  }

  function createWhiteSilhouette(srcCanvas) {
    scratchRimCanvas.width = srcCanvas.width;
    scratchRimCanvas.height = srcCanvas.height;
    var rctx = scratchRimCanvas.getContext('2d');
    rctx.clearRect(0, 0, scratchRimCanvas.width, scratchRimCanvas.height);
    rctx.drawImage(srcCanvas, 0, 0);
    rctx.globalCompositeOperation = 'source-in';
    rctx.fillStyle = '#ffffff';
    rctx.fillRect(0, 0, scratchRimCanvas.width, scratchRimCanvas.height);
    rctx.globalCompositeOperation = 'source-over';
    return scratchRimCanvas;
  }

  function syncTesterToggleUI() {
    var pBtn = document.getElementById('toggle-tester-pixel');
    var sBtn = document.getElementById('toggle-tester-sticker');
    var cBtn = document.getElementById('toggle-tester-cutout');
    var gBtn = document.getElementById('toggle-tester-grid');
    var wrap = document.getElementById('tester-canvas-wrap');

    if (pBtn) pBtn.setAttribute('aria-pressed', state.tester.pixelMode ? 'true' : 'false');
    if (sBtn) sBtn.setAttribute('aria-pressed', state.tester.stickerRim ? 'true' : 'false');
    if (cBtn) cBtn.setAttribute('aria-pressed', state.tester.stripWhiteBg ? 'true' : 'false');
    if (gBtn) gBtn.setAttribute('aria-pressed', state.tester.showGrid ? 'true' : 'false');
    if (wrap) wrap.classList.toggle('isAtlasView', Boolean(state.tester.atlasView));

    var viewBtns = document.querySelectorAll('[data-tester-view]');
    for (var i = 0; i < viewBtns.length; i++) {
      var mode = viewBtns[i].getAttribute('data-tester-view');
      var active = (mode === 'atlas' && state.tester.atlasView) || (mode === 'cell' && !state.tester.atlasView);
      viewBtns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  // -------------------- Pure-JS PKZIP & pet.json Starter Pack Generator --------------------

  var ZIP_CRC_TABLE = (function () {
    var tbl = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      tbl[n] = c >>> 0;
    }
    return tbl;
  })();

  function crc32Bytes(u8) {
    var c = 0xffffffff;
    for (var i = 0; i < u8.length; i++) {
      c = ZIP_CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function buildStoredZipBlob(entries) {
    var enc = new TextEncoder();
    var localParts = [];
    var centralParts = [];
    var offset = 0;

    for (var i = 0; i < entries.length; i++) {
      var nameBytes = enc.encode(entries[i].name);
      var dataBytes = entries[i].data instanceof Uint8Array ? entries[i].data : enc.encode(String(entries[i].data));
      var crc = crc32Bytes(dataBytes);

      var localHdr = new Uint8Array(30 + nameBytes.length);
      var lv = new DataView(localHdr.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(8, 0, true); // store
      lv.setUint32(14, crc, true);
      lv.setUint32(18, dataBytes.length, true);
      lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      localHdr.set(nameBytes, 30);

      var centHdr = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(centHdr.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, dataBytes.length, true);
      cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      centHdr.set(nameBytes, 46);

      localParts.push(localHdr, dataBytes);
      centralParts.push(centHdr);
      offset += localHdr.length + dataBytes.length;
    }

    var centralSize = 0;
    for (var cIdx = 0; cIdx < centralParts.length; cIdx++) centralSize += centralParts[cIdx].length;

    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    return new Blob(localParts.concat(centralParts, [eocd]), { type: 'application/zip' });
  }

  function buildTesterManifestObject() {
    var slug = (state.tester.slug || 'custom-pet').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    var isSheet = state.tester.sourceType === 'sheet';
    return {
      id: slug,
      displayName: state.tester.displayName || slug,
      description: 'Custom desktop companion exported from PetPet Creator Workbench.',
      author: 'creator',
      license: 'CC0-1.0',
      format: isSheet ? 'openpets-v2' : 'simple',
      renderMode: state.tester.pixelMode ? 'pixel' : 'smooth',
      intensity: 'bouncy',
      showBadges: true,
      sheet: isSheet
        ? {
            file: 'sheet.png',
            cols: 8,
            rows: 11,
            cellWidth: state.tester.cellW,
            cellHeight: state.tester.cellH,
            fps: state.tester.fps,
          }
        : undefined,
      states: isSheet ? undefined : { default: 'default.png' },
    };
  }

  function triggerBlobDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function exportTesterJson() {
    var manifest = buildTesterManifestObject();
    var blob = new Blob([JSON.stringify(manifest, null, 2) + '\n'], { type: 'application/json' });
    triggerBlobDownload(blob, 'pet.json');
  }

  function exportTesterStarterZip() {
    var manifest = buildTesterManifestObject();
    var jsonStr = JSON.stringify(manifest, null, 2) + '\n';
    var imgFileName = state.tester.sourceType === 'sheet' ? 'sheet.png' : 'default.png';
    var readmeStr =
      'PetPet Starter Skin Pack (' + manifest.id + ')\n\n' +
      '1. Local Private Install:\n' +
      '   Copy this folder to ~/.petpet/local-skins/' + manifest.id + '/\n\n' +
      '2. CC0-1.0 Open Collection PR:\n' +
      '   Copy to skins/' + manifest.id + '/, register in skins/registry.json, and run pnpm validate:skins.\n';

    var src = getTesterProcessedSource();
    if (!src) {
      var fallbackZip = buildStoredZipBlob([
        { name: 'pet.json', data: jsonStr },
        { name: 'README.txt', data: readmeStr },
      ]);
      triggerBlobDownload(fallbackZip, manifest.id + '-starter-pack.zip');
      return;
    }

    var expCanvas = document.createElement('canvas');
    expCanvas.width = src.naturalWidth || src.width;
    expCanvas.height = src.naturalHeight || src.height;
    expCanvas.getContext('2d').drawImage(src, 0, 0);
    expCanvas.toBlob(function (pngBlob) {
      if (!pngBlob) return;
      pngBlob.arrayBuffer().then(function (buf) {
        var zipBlob = buildStoredZipBlob([
          { name: 'pet.json', data: jsonStr },
          { name: imgFileName, data: new Uint8Array(buf) },
          { name: 'README.txt', data: readmeStr },
        ]);
        triggerBlobDownload(zipBlob, manifest.id + '-starter-pack.zip');
      });
    }, 'image/png');
  }

  // -------------------- Prompt & CLI Recipes Switcher --------------------

  function getRecipeText(tab) {
    var slug = (state.tester.slug || 'my-shiba').replace(/"/g, '');
    var dName = (state.tester.displayName || 'My Shiba').replace(/"/g, '');
    if (tab === 'sticker') {
      return t('creators.spec.recipeStickerPrefix') + dName + t('creators.spec.recipeStickerSuffix');
    }
    if (tab === 'rescue') {
      return t('creators.spec.recipeRescue');
    }
    if (tab === 'cli') {
      var renderMode = state.tester.pixelMode ? 'pixel' : 'smooth';
      var stickerFlag = state.tester.stickerRim ? ' --sticker' : '';
      return (
        'node "$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs" \\\n' +
        '  --id "' + slug + '" \\\n' +
        '  --name "' + dName + '" \\\n' +
        '  --render ' + renderMode + ' \\\n' +
        '  --cutout auto' + stickerFlag + ' \\\n' +
        '  --default "./' + slug + '-raw.png"'
      );
    }
    return t('creators.spec.recipePixel');
  }

  function updateRecipeCode() {
    var pre = document.getElementById('recipe-code-pre');
    if (pre) pre.textContent = getRecipeText(state.activeRecipeTab);

    var tabs = document.querySelectorAll('[data-recipe-tab]');
    for (var i = 0; i < tabs.length; i++) {
      var isSel = tabs[i].getAttribute('data-recipe-tab') === state.activeRecipeTab;
      tabs[i].setAttribute('aria-selected', isSel ? 'true' : 'false');
    }
  }

  // -------------------- Install Route Floating Capsule Demo --------------------

  function runCapsuleSimulation() {
    if (state.capsuleTimerA) clearTimeout(state.capsuleTimerA);
    if (state.capsuleTimerB) clearTimeout(state.capsuleTimerB);

    var tag = document.getElementById('capsule-status-tag');
    var bubble = document.getElementById('capsule-speech-bubble');

    state.capsuleMotion = 'working';
    if (tag) tag.textContent = t('installPage.capsuleStatusWorking');
    if (bubble) bubble.textContent = t('installPage.bubbleWorking');

    state.capsuleTimerA = setTimeout(function () {
      state.capsuleMotion = 'celebrate';
      if (tag) tag.textContent = t('installPage.capsuleStatusDone');
      if (bubble) bubble.textContent = t('installPage.bubbleCelebrate');

      state.capsuleTimerB = setTimeout(function () {
        state.capsuleMotion = 'idle';
        if (tag) tag.textContent = t('installPage.capsuleStatusIdle');
        if (bubble) bubble.textContent = t('installPage.bubbleIdle');
      }, 2600);
    }, 1800);
  }

  // -------------------- Main Animation Loop --------------------

  var startClock = performance.now();

  function frameLoop(now) {
    var clock = reducedMotion ? 0 : (now - startClock) / 1000;

    // 1. Visible gallery pet canvases
    if (state.route === 'pets') {
      var vh = window.innerHeight || 900;
      for (var i = 0; i < cardCanvases.length; i++) {
        var entry = cardCanvases[i];
        if (entry.card.hidden) continue;
        var rect = entry.card.getBoundingClientRect();
        if (rect.bottom < -60 || rect.top > vh + 60) continue;
        var act = state.hoveredPetId === entry.pet.id && state.globalMotion === 'idle' ? 'working' : state.globalMotion;
        drawPetOnCanvas(entry.ctx, entry.cssW, entry.cssH, entry.pet, clock, act, -0.34);
      }
    }

    // 2. Creator Live Sheet & Photo Tester canvas
    if (state.route === 'creators') {
      renderTesterStage(clock);
    }

    // 3. Install Route Floating Capsule Companion canvas
    if (state.route === 'install') {
      var capCanvas = document.getElementById('capsule-pet-canvas');
      if (capCanvas) {
        var capSurface = prepareHiDpiCanvas(capCanvas, 164, 152);
        var capPet = getPetById(state.capsulePetId);
        drawPetOnCanvas(capSurface.ctx, capSurface.w, capSurface.h, capPet, clock, state.capsuleMotion, -0.32);
      }
    }

    // 4. 3D / Motion Inspector Modal canvas
    if (state.modalOpen) {
      var modCanvas = document.getElementById('modal-stage-canvas');
      if (modCanvas) {
        var modSurface = prepareHiDpiCanvas(modCanvas, 520, 230);
        var modPet = getPetById(state.modalPetId);
        drawPetOnCanvas(modSurface.ctx, modSurface.w, modSurface.h, modPet, clock, state.modalMotion, state.modalYaw);
      }
    }

    // 5. Floating Cursor Companion
    if (state.cursorPetId) {
      state.cursorX += (state.mouseX - state.cursorX) * 0.22;
      state.cursorY += (state.mouseY - state.cursorY) * 0.22;
      var curCanvas = document.getElementById('cursor-companion');
      if (curCanvas && !curCanvas.hidden) {
        curCanvas.style.transform =
          'translate3d(' + Math.round(state.cursorX + 14) + 'px, ' + Math.round(state.cursorY + 12) + 'px, 0)';
        var curSurface = prepareHiDpiCanvas(curCanvas, 68, 68);
        var curPet = getPetById(state.cursorPetId);
        drawPetOnCanvas(curSurface.ctx, curSurface.w, curSurface.h, curPet, clock, state.globalMotion, -0.34);
      }
    }

    requestAnimationFrame(frameLoop);
  }

  // -------------------- Event Listeners & Wiring --------------------

  function wireEvents() {
    window.addEventListener('hashchange', function () {
      syncRouteFromHash();
      window.scrollTo(0, 0);
    });

    window.addEventListener('pointermove', function (e) {
      state.mouseX = e.clientX;
      state.mouseY = e.clientY;
      if (state.modalDragging) {
        var dx = e.clientX - state.modalDragStartX;
        state.modalYaw = state.modalDragBaseYaw + dx * 0.012;
      }
    });

    window.addEventListener('pointerup', function () {
      state.modalDragging = false;
    });

    // Theme toggle
    var themeBtn = document.getElementById('btn-theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', state.theme);
        try {
          localStorage.setItem('petpet.site.theme', state.theme);
        } catch (e) {}
      });
    }

    // Language menu popover
    var langBtn = document.getElementById('btn-lang-menu');
    var langPop = document.getElementById('lang-popover');
    if (langBtn && langPop) {
      langBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var nextOpen = langPop.hidden;
        langPop.hidden = !nextOpen;
        langBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
      });
      document.addEventListener('click', function () {
        langPop.hidden = true;
        langBtn.setAttribute('aria-expanded', 'false');
      });
    }

    // Install strip OS tabs & copy
    document.addEventListener('click', function (e) {
      var osTab = e.target.closest('[data-os-tab]');
      if (osTab) {
        state.os = osTab.getAttribute('data-os-tab');
        updateInstallStripUI();
        return;
      }

      var copyTargetBtn = e.target.closest('[data-copy-target]');
      if (copyTargetBtn) {
        var targetEl = document.getElementById(copyTargetBtn.getAttribute('data-copy-target'));
        if (targetEl) {
          var copyHint = targetEl.id === 'cmd-agy-prompt' ? t('installBar.setupCopied')
            : /cmd-(macos|windows)-full/.test(targetEl.id) ? t('installBar.commandCopied') : '';
          copyText(targetEl.textContent.trim(), copyHint, copyTargetBtn);
        }
        return;
      }

      // Global motion switcher
      var motionBtn = e.target.closest('[data-global-motion]');
      if (motionBtn) {
        state.globalMotion = motionBtn.getAttribute('data-global-motion');
        var allM = document.querySelectorAll('[data-global-motion]');
        for (var m = 0; m < allM.length; m++) {
          allM[m].setAttribute('aria-pressed', allM[m] === motionBtn ? 'true' : 'false');
        }
        return;
      }

      // Gallery theme filter buttons
      var filterBtn = e.target.closest('[data-filter-theme]');
      if (filterBtn) {
        state.galleryTheme = filterBtn.getAttribute('data-filter-theme');
        if (state.route !== 'pets') {
          window.location.hash = '#/';
        }
        applyGalleryFilters();
        return;
      }

      // Pet card quick actions & footer actions
      var cardAct = e.target.closest('[data-card-action]');
      if (cardAct) {
        e.stopPropagation();
        var actType = cardAct.getAttribute('data-card-action');
        var cardEl = cardAct.closest('.petCard');
        var pid = (cardEl && cardEl.getAttribute('data-pet-id')) || cardAct.getAttribute('data-pet-id');
        if (!pid) return;
        if (actType === 'cursor') {
          toggleCursorCompanion(pid);
        } else if (actType === 'inspect') {
          openInspectorModal(pid);
        } else if (actType === 'copy') {
          var p = getPetById(pid);
          copyText(buildPetAgyPrompt(p), t('gallery.copiedToast') + ' ' + getPetName(p));
        }
        return;
      }

      // Clicking pet preview stage opens inspector
      var stagePreview = e.target.closest('.petCardPreview');
      if (stagePreview) {
        var parentCard = stagePreview.closest('.petCard');
        if (parentCard) openInspectorModal(parentCard.getAttribute('data-pet-id'));
        return;
      }

      // Creator spotlight tiles -> load into tester & scroll to workbench
      var spotTile = e.target.closest('[data-load-tester]');
      if (spotTile) {
        var tid = spotTile.getAttribute('data-load-tester');
        var tPet = getPetById(tid);
        if (tPet && tPet.is3D) {
          openInspectorModal(tid);
        } else {
          loadSampleIntoTester(tid);
          var wb = document.getElementById('creator-workbench');
          if (wb) wb.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
        }
        return;
      }

      // Creator section jump capsule
      var jumpBtn = e.target.closest('[data-creator-jump]');
      if (jumpBtn) {
        var jId = jumpBtn.getAttribute('data-creator-jump');
        var jTarget = document.getElementById(jId);
        var jBtns = document.querySelectorAll('[data-creator-jump]');
        for (var jb = 0; jb < jBtns.length; jb++) {
          jBtns[jb].classList.toggle('isActive', jBtns[jb] === jumpBtn);
        }
        if (jTarget) jTarget.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
        return;
      }

      // Tester sample chips
      var sampleChip = e.target.closest('[data-tester-sample]');
      if (sampleChip) {
        loadSampleIntoTester(sampleChip.getAttribute('data-tester-sample'));
        return;
      }

      // Tester Cell Stage | 8x11 Atlas segmented view switcher
      var viewBtn = e.target.closest('[data-tester-view]');
      if (viewBtn) {
        state.tester.atlasView = viewBtn.getAttribute('data-tester-view') === 'atlas';
        syncTesterToggleUI();
        return;
      }

      // Tester row R0-R10 selector
      var rowBtn = e.target.closest('[data-tester-row]');
      if (rowBtn) {
        state.tester.activeRow = parseInt(rowBtn.getAttribute('data-tester-row'), 10) || 0;
        var rBtns = document.querySelectorAll('[data-tester-row]');
        for (var rb = 0; rb < rBtns.length; rb++) {
          rBtns[rb].setAttribute('aria-pressed', rBtns[rb] === rowBtn ? 'true' : 'false');
        }
        return;
      }

      // Tester FPS buttons
      var fpsBtn = e.target.closest('[data-fps]');
      if (fpsBtn) {
        state.tester.fps = parseInt(fpsBtn.getAttribute('data-fps'), 10) || 8;
        var fBtns = document.querySelectorAll('[data-fps]');
        for (var fb = 0; fb < fBtns.length; fb++) {
          fBtns[fb].setAttribute('aria-pressed', fBtns[fb] === fpsBtn ? 'true' : 'false');
        }
        return;
      }

      // Recipe tabs
      var rTab = e.target.closest('[data-recipe-tab]');
      if (rTab) {
        state.activeRecipeTab = rTab.getAttribute('data-recipe-tab');
        updateRecipeCode();
        return;
      }

      // Modal motion buttons
      var mMot = e.target.closest('[data-modal-motion]');
      if (mMot) {
        state.modalMotion = mMot.getAttribute('data-modal-motion');
        var mmBtns = document.querySelectorAll('[data-modal-motion]');
        for (var mb = 0; mb < mmBtns.length; mb++) {
          mmBtns[mb].setAttribute('aria-pressed', mmBtns[mb] === mMot ? 'true' : 'false');
        }
        return;
      }

      // Capsule preset buttons
      var capPreset = e.target.closest('[data-capsule-preset]');
      if (capPreset) {
        runCapsuleSimulation();
      }
    });

    var stripCopy = document.getElementById('btn-strip-copy');
    if (stripCopy) {
      stripCopy.addEventListener('click', function () {
        copyText(getStripInstallText(), t(state.os === 'prompt' ? 'installBar.setupCopied' : 'installBar.commandCopied'), stripCopy);
      });
    }

    document.addEventListener('keydown', function (e) {
      var tab = e.target.closest('[data-os-tab]');
      if (!tab || ['ArrowLeft', 'ArrowRight', 'Home', 'End'].indexOf(e.key) === -1) return;
      var tabs = Array.prototype.slice.call(document.querySelectorAll('[data-os-tab]'));
      var index = tabs.indexOf(tab);
      var next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1
        : (index + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      e.preventDefault();
      state.os = tabs[next].getAttribute('data-os-tab');
      updateInstallStripUI();
      tabs[next].focus();
    });

    var detachBtn = document.getElementById('btn-cursor-detach');
    if (detachBtn) {
      detachBtn.addEventListener('click', function () {
        state.cursorPetId = null;
        syncCursorCompanionUI();
      });
    }

    // Search form
    var searchForm = document.getElementById('gallery-search-form');
    var searchInput = document.getElementById('gallery-search-input');
    if (searchForm && searchInput) {
      searchForm.addEventListener('submit', function (e) {
        e.preventDefault();
        state.galleryQuery = searchInput.value;
        applyGalleryFilters();
      });
      searchInput.addEventListener('input', function () {
        state.galleryQuery = searchInput.value;
        applyGalleryFilters();
      });
    }

    var resetBtn = document.getElementById('btn-reset-gallery');
    if (resetBtn && searchInput) {
      resetBtn.addEventListener('click', function () {
        state.galleryQuery = '';
        state.galleryTheme = 'all';
        searchInput.value = '';
        applyGalleryFilters();
      });
    }

    // Tester toggles & inputs
    var tPixel = document.getElementById('toggle-tester-pixel');
    if (tPixel) {
      tPixel.addEventListener('click', function () {
        state.tester.pixelMode = !state.tester.pixelMode;
        syncTesterToggleUI();
        updateRecipeCode();
      });
    }
    var tSticker = document.getElementById('toggle-tester-sticker');
    if (tSticker) {
      tSticker.addEventListener('click', function () {
        state.tester.stickerRim = !state.tester.stickerRim;
        syncTesterToggleUI();
        updateRecipeCode();
      });
    }
    var tCutout = document.getElementById('toggle-tester-cutout');
    if (tCutout) {
      tCutout.addEventListener('click', function () {
        state.tester.stripWhiteBg = !state.tester.stripWhiteBg;
        syncTesterToggleUI();
      });
    }
    var tGrid = document.getElementById('toggle-tester-grid');
    if (tGrid) {
      tGrid.addEventListener('click', function () {
        state.tester.showGrid = !state.tester.showGrid;
        syncTesterToggleUI();
      });
    }

    var slugIn = document.getElementById('tester-slug-input');
    if (slugIn) {
      slugIn.addEventListener('input', function () {
        state.tester.slug = slugIn.value.trim() || 'custom-pet';
        updateRecipeCode();
      });
    }
    var nameIn = document.getElementById('tester-name-input');
    if (nameIn) {
      nameIn.addEventListener('input', function () {
        state.tester.displayName = nameIn.value.trim() || 'Custom Pet';
        updateRecipeCode();
      });
    }

    // Drag & drop + file picker
    var dropzone = document.getElementById('tester-dropzone');
    var fileInput = document.getElementById('tester-file-input');
    if (fileInput) {
      fileInput.addEventListener('change', function () {
        if (fileInput.files && fileInput.files[0]) {
          handleTesterFile(fileInput.files[0]);
        }
      });
    }
    if (dropzone) {
      dropzone.addEventListener('dragover', function (e) {
        e.preventDefault();
        dropzone.classList.add('isDragOver');
      });
      dropzone.addEventListener('dragleave', function () {
        dropzone.classList.remove('isDragOver');
      });
      dropzone.addEventListener('drop', function (e) {
        e.preventDefault();
        dropzone.classList.remove('isDragOver');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
          handleTesterFile(e.dataTransfer.files[0]);
        }
      });
    }

    var btnZip = document.getElementById('btn-download-zip');
    if (btnZip) btnZip.addEventListener('click', exportTesterStarterZip);

    var btnJson = document.getElementById('btn-download-json');
    if (btnJson) btnJson.addEventListener('click', exportTesterJson);

    var copyRecipeBtn = document.getElementById('btn-copy-recipe');
    if (copyRecipeBtn) {
      copyRecipeBtn.addEventListener('click', function () {
        copyText(getRecipeText(state.activeRecipeTab));
      });
    }

    // Modal wiring
    var modalBackdrop = document.getElementById('pet-inspector-backdrop');
    var modalClose = document.getElementById('btn-modal-close');
    if (modalClose) modalClose.addEventListener('click', closeInspectorModal);
    if (modalBackdrop) {
      modalBackdrop.addEventListener('click', function (e) {
        if (e.target === modalBackdrop) closeInspectorModal();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.modalOpen) closeInspectorModal();
    });

    var modalStageBox = document.getElementById('modal-stage-box');
    if (modalStageBox) {
      modalStageBox.addEventListener('pointerdown', function (e) {
        var curModPet = getPetById(state.modalPetId);
        if (!curModPet || !curModPet.is3D) return;
        state.modalDragging = true;
        state.modalDragStartX = e.clientX;
        state.modalDragBaseYaw = state.modalYaw;
      });
    }

    var modalCopy = document.getElementById('btn-modal-copy');
    if (modalCopy) {
      modalCopy.addEventListener('click', function () {
        var pet = getPetById(state.modalPetId);
        copyText(buildPetAgyPrompt(pet), t('gallery.copiedToast') + ' ' + getPetName(pet));
      });
    }

    var modalInstallLink = document.getElementById('btn-modal-install-link');
    if (modalInstallLink) {
      modalInstallLink.addEventListener('click', function () {
        closeInspectorModal();
      });
    }

    var modalCursor = document.getElementById('btn-modal-cursor');
    if (modalCursor) {
      modalCursor.addEventListener('click', function () {
        toggleCursorCompanion(state.modalPetId);
        closeInspectorModal();
      });
    }

    var modalTester = document.getElementById('btn-modal-tester');
    if (modalTester) {
      modalTester.addEventListener('click', function () {
        var pet = getPetById(state.modalPetId);
        closeInspectorModal();
        window.location.hash = '#/creators';
        if (pet && !pet.is3D) {
          loadSampleIntoTester(pet.id);
        }
        setTimeout(function () {
          var wb = document.getElementById('creator-workbench');
          if (wb) wb.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
        }, 60);
      });
    }

    // Capsule demo submit
    var capForm = document.getElementById('capsule-demo-form');
    if (capForm) {
      capForm.addEventListener('submit', function (e) {
        e.preventDefault();
        runCapsuleSimulation();
      });
    }
  }

  // -------------------- Boot --------------------

  var ssgLocale = document.documentElement.getAttribute('data-ssg-locale');
  if (ssgLocale !== state.locale) {
    applyDomTranslations();
  }

  updateInstallStripUI();
  syncRouteFromHash();
  initGalleryLiveCanvases();
  loadSampleIntoTester('ember-sprite');
  updateRecipeCode();
  wireEvents();
  requestAnimationFrame(frameLoop);
})();
