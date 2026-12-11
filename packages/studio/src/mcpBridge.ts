import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
  type McpUiHostContext,
} from '@modelcontextprotocol/ext-apps';

export interface StudioPreloadPayload {
  templateId?: string;
  displayName?: string;
  id?: string;
  preloadedImage?: string;
  dataDir?: string;
  lang?: string;
}

export interface SavePackParams {
  id: string;
  format: 'openpets-v1' | 'openpets-v2' | 'simple';
  zipBase64: string;
  manifest: unknown;
}

export interface SavePackResponse {
  savedZipPath?: string;
  extractedDir?: string;
  message?: string;
}

export interface ApplyLocalSkinParams {
  id: string;
  displayName: string;
  renderMode: 'pixel' | 'smooth';
  slots: Record<string, string>;
}

export interface ApplyLocalSkinResponse {
  skinId?: string;
  localDir?: string;
}

export interface SelectSkinResponse {
  ok: boolean;
  activeSkinId?: string;
  via?: 'mcp' | 'http';
  offline?: boolean;
  notFound?: boolean;
  error?: string;
}

export interface AiHatchParams {
  prompt: string;
  stylePreset: string;
  skinName: string;
  fiveStates: boolean;
  referenceImageDataUrl?: string;
  lang?: string;
}

export interface AiHatchResponse {
  ok: boolean;
  started: boolean;
  skinId?: string;
  copiedPrompt?: string;
  refPath?: string;
  error?: string;
}

export interface RegistrySkinEntry {
  id: string;
  displayName: string;
  description: string;
  author?: string;
  license?: string;
  theme?: string;
  renderMode?: 'pixel' | 'smooth';
  path: string;
  previewImage?: string;
}

export interface BridgeHandlers {
  onPreload: (payload: StudioPreloadPayload) => void;
  onThemeChange: (theme: 'light' | 'dark') => void;
  onDaemonStatus?: (status: { overlayConnected: boolean; agyConnected: boolean }) => void;
}

const LOCAL_DAEMON_BASE = 'http://127.0.0.1:19823';

export class StudioBridge {
  readonly isEmbedded: boolean;
  private app: App | null = null;
  private connected = false;
  private localDaemonReady = false;
  private agyConnected = false;

  constructor() {
    this.isEmbedded = typeof window !== 'undefined' && window.self !== window.top;
  }

  async probeLocalDaemon(): Promise<{ overlayConnected: boolean; agyConnected: boolean }> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1400);
    try {
      const res = await fetch(`${LOCAL_DAEMON_BASE}/health`, {
        method: 'GET',
        headers: { 'X-PetPet-Studio': '1' },
        signal: controller.signal,
      });
      if (res.ok) {
        const json = (await res.json()) as { ok?: boolean; agyConnected?: boolean };
        this.localDaemonReady = json.ok === true;
        this.agyConnected = Boolean(json.agyConnected);
        return { overlayConnected: this.localDaemonReady, agyConnected: this.agyConnected };
      }
    } catch {
      // Overlay HTTP bridge unavailable
    } finally {
      window.clearTimeout(timer);
    }
    this.localDaemonReady = false;
    this.agyConnected = false;
    return { overlayConnected: false, agyConnected: false };
  }

  async init(handlers: BridgeHandlers): Promise<void> {
    const statusPromise = this.probeLocalDaemon().then((st) => {
      handlers.onDaemonStatus?.(st);
    });

    if (!this.isEmbedded) {
      await statusPromise;
      return;
    }

    const app = new App({ name: 'PetPet Studio', version: '0.1.0' }, {});
    this.app = app;

    app.ontoolinput = ({ arguments: args }) => {
      if (args && typeof args === 'object') {
        const a = args as Record<string, unknown>;
        handlers.onPreload({
          templateId: typeof a.templateId === 'string' ? a.templateId : undefined,
          displayName: typeof a.displayName === 'string' ? a.displayName : undefined,
          id: typeof a.id === 'string' ? a.id : undefined,
          lang: typeof a.lang === 'string' ? a.lang : undefined,
        });
      }
    };

    app.ontoolresult = (result) => {
      const sc = result?.structuredContent as Record<string, unknown> | undefined;
      if (!sc) return;
      handlers.onPreload({
        templateId: typeof sc.templateId === 'string' ? sc.templateId : undefined,
        displayName: typeof sc.displayName === 'string' ? sc.displayName : undefined,
        id: typeof sc.id === 'string' ? sc.id : undefined,
        preloadedImage: typeof sc.preloadedImage === 'string' ? sc.preloadedImage : undefined,
        dataDir: typeof sc.dataDir === 'string' ? sc.dataDir : undefined,
        lang: typeof sc.lang === 'string' ? sc.lang : undefined,
      });
    };

    const applyHostCtx = (ctx?: McpUiHostContext) => {
      if (!ctx) return;
      if (ctx.theme) {
        applyDocumentTheme(ctx.theme);
        if (ctx.theme === 'light' || ctx.theme === 'dark') {
          handlers.onThemeChange(ctx.theme);
        }
      }
      if (ctx.styles?.variables) {
        applyHostStyleVariables(ctx.styles.variables);
      }
    };

    app.onhostcontextchanged = (ctx) => applyHostCtx(ctx);

    try {
      await Promise.all([app.connect(), statusPromise]);
      this.connected = true;
      applyHostCtx(app.getHostContext());
    } catch {
      await statusPromise;
      this.connected = false;
    }
  }

  canSaveToDisk(): boolean {
    if (!this.app || !this.connected) return false;
    const caps = this.app.getHostCapabilities();
    return Boolean(caps?.serverTools);
  }

  canUseOverlayBridge(): boolean {
    return this.localDaemonReady;
  }

  isAgyReady(): boolean {
    return this.agyConnected;
  }

  private async postLocalDaemon<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`${LOCAL_DAEMON_BASE}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-PetPet-Studio': '1',
      },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as T & { error?: string };
    if (!res.ok) {
      throw new Error(json.error || `HTTP ${res.status}`);
    }
    return json;
  }

  async savePetPack(params: SavePackParams): Promise<SavePackResponse | null> {
    if (!this.app || !this.connected || !this.canSaveToDisk()) {
      return null;
    }
    const result = await this.app.callServerTool({
      name: 'save_pet_pack',
      arguments: params as unknown as Record<string, unknown>,
    });
    return (result.structuredContent as SavePackResponse | undefined) ?? null;
  }

  async aiCutoutImage(imageDataUrl: string): Promise<string | null> {
    if (this.canSaveToDisk() && this.app && this.connected) {
      try {
        const result = await this.app.callServerTool({
          name: 'ai_cutout_image',
          arguments: { imageDataUrl },
        });
        const sc = result.structuredContent as { cutoutDataUrl?: string } | undefined;
        if (sc?.cutoutDataUrl) return sc.cutoutDataUrl;
      } catch {
        // Fall back to loopback overlay HTTP bridge
      }
    }

    if (!this.localDaemonReady) {
      await this.probeLocalDaemon();
    }
    if (!this.localDaemonReady) {
      return null;
    }
    const data = await this.postLocalDaemon<{ cutoutDataUrl?: string }>('/ai-cutout', { imageDataUrl });
    return data.cutoutDataUrl ?? null;
  }

  async applyLocalSkin(params: ApplyLocalSkinParams): Promise<ApplyLocalSkinResponse | null> {
    if (this.canSaveToDisk() && this.app && this.connected) {
      let result;
      try {
        result = await this.app.callServerTool({
          name: 'apply_local_skin',
          arguments: params as unknown as Record<string, unknown>,
        });
      } catch {
        // A missing MCP transport can still use the local HTTP bridge.
      }
      if (result) {
        const data = result.structuredContent as (ApplyLocalSkinResponse & { ok?: boolean; error?: string }) | undefined;
        if (result.isError || data?.ok === false || !data?.skinId) {
          throw new Error(data?.error || 'Desktop did not confirm applying the skin.');
        }
        return data;
      }
    }

    if (!this.localDaemonReady) await this.probeLocalDaemon();
    if (!this.localDaemonReady) return null;
    const data = await this.postLocalDaemon<ApplyLocalSkinResponse & { ok?: boolean; error?: string }>('/apply-local-skin', params);
    if (data.ok === false || !data.skinId) {
      throw new Error(data.error || 'Desktop did not confirm applying the skin.');
    }
    return data;
  }

  async selectBuiltInSkin(skinId: string, lang?: string): Promise<SelectSkinResponse> {
    if (this.canSaveToDisk() && this.app && this.connected) {
      try {
        const result = await this.app.callServerTool({
          name: 'select_skin',
          arguments: lang ? { skinId, lang } : { skinId },
        });
        const sc = result.structuredContent as
          | { ok?: boolean; activeSkinId?: string; overlayConnected?: boolean; error?: string }
          | undefined;
        if (sc?.ok === true) {
          if (result.isError || (sc.activeSkinId && sc.activeSkinId !== skinId)) {
            return { ok: false, error: sc.error || 'Desktop did not confirm the requested pet.' };
          }
          return {
            ok: true,
            activeSkinId: sc.activeSkinId ?? skinId,
            via: 'mcp',
          };
        }
        if (sc?.overlayConnected === false) {
          return { ok: false, offline: true, error: sc.error };
        }
        if (sc?.ok === false) {
          return { ok: false, error: sc.error || 'Desktop could not switch the requested pet.' };
        }
      } catch {
        // Fall back to loopback overlay HTTP bridge
      }
    }

    if (!this.localDaemonReady) {
      await this.probeLocalDaemon();
    }
    if (!this.localDaemonReady) {
      return { ok: false, offline: true };
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1400);
    try {
      const res = await fetch(`${LOCAL_DAEMON_BASE}/select-skin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-PetPet-Studio': '1',
        },
        body: JSON.stringify({ skinId }),
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        activeSkinId?: string;
        error?: string;
      };
      if (res.ok && json.ok === true && (!json.activeSkinId || json.activeSkinId === skinId)) {
        return {
          ok: true,
          activeSkinId: json.activeSkinId ?? skinId,
          via: 'http',
        };
      }
      if (res.status === 404) {
        return { ok: false, notFound: true, error: json.error || `Skin not found: ${skinId}` };
      }
      return { ok: false, error: json.error || (res.ok ? 'Desktop did not confirm the requested pet.' : `HTTP ${res.status}`) };
    } catch (err) {
      this.localDaemonReady = false;
      return {
        ok: false,
        offline: true,
        error: err instanceof Error ? err.message : String(err),
      };
    } finally {
      window.clearTimeout(timer);
    }
  }

  async fetchRegistrySkins(): Promise<Array<RegistrySkinEntry & { previewUrl: string }>> {
    try {
      const res = await fetch(`${LOCAL_DAEMON_BASE}/skins/registry.json`, { method: 'GET' });
      if (!res.ok) return [];
      const json = (await res.json()) as { skins?: RegistrySkinEntry[] };
      if (!Array.isArray(json.skins)) return [];
      return json.skins.map((s) => ({
        ...s,
        previewUrl: `${LOCAL_DAEMON_BASE}/${s.previewImage || `skins/${s.id}/default.png`}`,
      }));
    } catch {
      return [];
    }
  }

  async triggerAiHatch(params: AiHatchParams): Promise<AiHatchResponse | null> {
    if (!this.localDaemonReady) {
      await this.probeLocalDaemon();
    }
    if (!this.localDaemonReady) {
      return null;
    }
    return this.postLocalDaemon<AiHatchResponse>('/ai-hatch', params);
  }
}
