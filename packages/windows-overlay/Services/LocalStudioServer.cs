using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace PetPetOverlay.Services
{
    public sealed class LocalStudioServer : IDisposable
    {
        public const int DefaultPort = 19823;
        private const int MaxBodyBytes = 12 * 1024 * 1024;

        private static readonly Regex AllowedOriginRegex = new Regex(
            @"^https?://(127\.0\.0\.1|localhost)(:\d{1,5})?$",
            RegexOptions.Compiled | RegexOptions.IgnoreCase);

        private static readonly Regex SafeSkinIdRegex = new Regex(
            @"^[a-z0-9-]{2,48}$",
            RegexOptions.Compiled);

        private static readonly Regex SafeAssetFileRegex = new Regex(
            @"^[a-zA-Z0-9._-]{1,80}$",
            RegexOptions.Compiled);

        private readonly int _port;
        private readonly StateStore _stateStore;
        private readonly AgyClient _agyClient;
        private TcpListener? _listener;
        private CancellationTokenSource? _cts;

        public Func<IReadOnlyList<LoadedSkin>>? SkinsProvider { get; set; }
        public Func<string>? ActiveSkinIdProvider { get; set; }
        public Func<string, bool>? OnSelectSkin { get; set; }
        public Func<string?, int>? OnReloadSkins { get; set; }
        public Func<string, string, bool>? OnTriggerAiHatch { get; set; }

        public LocalStudioServer(StateStore stateStore, AgyClient agyClient, int port = DefaultPort)
        {
            _stateStore = stateStore;
            _agyClient = agyClient;
            _port = port;
        }

        public void Start()
        {
            if (_listener != null)
            {
                return;
            }
            try
            {
                _cts = new CancellationTokenSource();
                _listener = new TcpListener(IPAddress.Loopback, _port);
                _listener.Start();
                _ = AcceptLoopAsync(_cts.Token);
            }
            catch
            {
                // Port 19823 already bound by another local instance; fail softly.
                Stop();
            }
        }

        public void Stop()
        {
            try
            {
                _cts?.Cancel();
            }
            catch
            {
                // Ignore cancel error.
            }
            try
            {
                _listener?.Stop();
            }
            catch
            {
                // Ignore listener stop error.
            }
            _listener = null;
            _cts?.Dispose();
            _cts = null;
        }

        public void Dispose()
        {
            Stop();
        }

        private async Task AcceptLoopAsync(CancellationToken token)
        {
            while (!token.IsCancellationRequested && _listener != null)
            {
                TcpClient? client = null;
                try
                {
                    client = await _listener.AcceptTcpClientAsync(token);
                    _ = Task.Run(() => HandleClientAsync(client), CancellationToken.None);
                }
                catch (OperationCanceledException)
                {
                    client?.Dispose();
                    break;
                }
                catch
                {
                    client?.Dispose();
                    await Task.Delay(25, CancellationToken.None);
                }
            }
        }

        private sealed class ParsedRequest
        {
            public string Method { get; init; } = string.Empty;
            public string Path { get; init; } = string.Empty;
            public Dictionary<string, string> Headers { get; init; } = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            public byte[] Body { get; init; } = Array.Empty<byte>();
        }

        private async Task HandleClientAsync(TcpClient client)
        {
            using (client)
            {
                client.ReceiveTimeout = 5000;
                client.SendTimeout = 5000;
                using NetworkStream stream = client.GetStream();

                ParsedRequest? req = await ReadHttpRequestAsync(stream);
                if (req == null)
                {
                    return;
                }

                req.Headers.TryGetValue("origin", out string? origin);
                if (!IsAllowedOrigin(origin))
                {
                    await WriteJsonAsync(stream, 403, null, new Dictionary<string, object>
                    {
                        ["ok"] = false,
                        ["error"] = "Forbidden origin"
                    });
                    return;
                }

                if (req.Method == "OPTIONS")
                {
                    await WritePreflightAsync(stream, origin);
                    return;
                }

                if (req.Method == "POST")
                {
                    bool hasStudioHeader = req.Headers.TryGetValue("x-petpet-studio", out string? sh) && sh == "1";
                    bool hasHookHeader = req.Headers.TryGetValue("x-petpet-hook", out string? hh) && hh == "1";

                    if (req.Path == "/hook-event")
                    {
                        if (!hasHookHeader && !hasStudioHeader)
                        {
                            await WriteJsonAsync(stream, 403, origin, new Dictionary<string, object>
                            {
                                ["ok"] = false,
                                ["error"] = "Missing X-PetPet-Hook header"
                            });
                            return;
                        }
                    }
                    else if (!hasStudioHeader)
                    {
                        await WriteJsonAsync(stream, 403, origin, new Dictionary<string, object>
                        {
                            ["ok"] = false,
                            ["error"] = "Missing X-PetPet-Studio header"
                        });
                        return;
                    }
                }

                switch (req.Method, req.Path)
                {
                    case ("GET", "/health"):
                        await HandleHealthAsync(stream, origin);
                        return;

                    case ("GET", "/skins"):
                        await HandleListSkinsAsync(stream, origin);
                        return;

                    case ("GET", "/studio"):
                    case ("GET", "/studio.html"):
                        await HandleServeStudioHtmlAsync(stream, origin);
                        return;

                    case ("GET", "/skins/registry.json"):
                        await HandleServeSkinAssetAsync(stream, origin, null, "registry.json");
                        return;

                    case ("POST", "/select-skin"):
                        await HandleSelectSkinAsync(stream, origin, req.Body);
                        return;

                    case ("POST", "/reload-skins"):
                        await HandleReloadSkinsAsync(stream, origin, req.Body);
                        return;

                    case ("POST", "/hook-event"):
                        await HandleHookEventAsync(stream, origin, req.Body);
                        return;

                    case ("POST", "/apply-local-skin"):
                        await HandleApplyLocalSkinAsync(stream, origin, req.Body);
                        return;

                    case ("POST", "/ai-cutout"):
                        await HandleAiCutoutAsync(stream, origin, req.Body);
                        return;

                    case ("POST", "/ai-hatch"):
                        await HandleAiHatchAsync(stream, origin, req.Body);
                        return;

                    default:
                        if (req.Method == "GET" && req.Path.StartsWith("/skins/", StringComparison.Ordinal))
                        {
                            string rel = req.Path.Substring("/skins/".Length);
                            string[] segs = rel.Split('/', StringSplitOptions.None);
                            if (segs.Length == 2)
                            {
                                await HandleServeSkinAssetAsync(stream, origin, segs[0], segs[1]);
                                return;
                            }
                        }
                        await WriteJsonAsync(stream, 404, origin, new Dictionary<string, object>
                        {
                            ["ok"] = false,
                            ["error"] = "Not found"
                        });
                        return;
                }
            }
        }

        public static bool IsAllowedOrigin(string? origin)
        {
            if (string.IsNullOrWhiteSpace(origin))
            {
                return true;
            }
            string trimmed = origin.Trim();
            if (string.Equals(trimmed, "null", StringComparison.OrdinalIgnoreCase) ||
                trimmed.StartsWith("vscode-webview://", StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }
            return AllowedOriginRegex.IsMatch(trimmed);
        }

        private async Task HandleHealthAsync(NetworkStream stream, string? origin)
        {
            IReadOnlyList<LoadedSkin> skins = SkinsProvider?.Invoke() ?? Array.Empty<LoadedSkin>();
            await WriteJsonAsync(stream, 200, origin, new Dictionary<string, object>
            {
                ["ok"] = true,
                ["platform"] = "win32",
                ["agyConnected"] = _agyClient.IsVerifiedLive || _agyClient.IsConfigured,
                ["activeSkinId"] = ActiveSkinIdProvider?.Invoke() ?? _stateStore.Config.ActiveSkinId,
                ["skinCount"] = skins.Count
            });
        }

        private async Task HandleListSkinsAsync(NetworkStream stream, string? origin)
        {
            IReadOnlyList<LoadedSkin> skins = SkinsProvider?.Invoke() ?? Array.Empty<LoadedSkin>();
            var items = skins.Select(s => new Dictionary<string, object?>
            {
                ["id"] = s.Id,
                ["displayName"] = s.DisplayName,
                ["theme"] = s.Theme,
                ["sourceLabel"] = s.SourceLabel,
                ["is3D"] = s.Is3D,
                ["prefersPixelCrisp"] = s.PrefersPixelCrisp
            }).ToList();

            await WriteJsonAsync(stream, 200, origin, new Dictionary<string, object>
            {
                ["ok"] = true,
                ["activeSkinId"] = ActiveSkinIdProvider?.Invoke() ?? _stateStore.Config.ActiveSkinId,
                ["skins"] = items
            });
        }

        private async Task HandleSelectSkinAsync(NetworkStream stream, string? origin, byte[] body)
        {
            try
            {
                using JsonDocument doc = JsonDocument.Parse(body);
                string skinId = StateStore.GetJsonString(doc.RootElement, "skinId");
                if (string.IsNullOrWhiteSpace(skinId))
                {
                    skinId = StateStore.GetJsonString(doc.RootElement, "id");
                }
                if (string.IsNullOrWhiteSpace(skinId))
                {
                    await WriteJsonAsync(stream, 400, origin, new Dictionary<string, object>
                    {
                        ["ok"] = false,
                        ["error"] = "Missing skinId"
                    });
                    return;
                }

                string targetSkinId = skinId.Trim();
                bool skinExists = (SkinsProvider?.Invoke() ?? Array.Empty<LoadedSkin>())
                    .Any(s => string.Equals(s.Id, targetSkinId, StringComparison.OrdinalIgnoreCase));
                if (!skinExists)
                {
                    await WriteJsonAsync(stream, 404, origin, new Dictionary<string, object>
                    {
                        ["ok"] = false,
                        ["error"] = $"Skin not found: {targetSkinId}"
                    });
                    return;
                }

                bool selected = OnSelectSkin?.Invoke(targetSkinId) ?? false;
                string activeSkinId = ActiveSkinIdProvider?.Invoke() ?? string.Empty;
                if (!selected || !string.Equals(activeSkinId, targetSkinId, StringComparison.OrdinalIgnoreCase))
                {
                    await WriteJsonAsync(stream, 409, origin, new Dictionary<string, object>
                    {
                        ["ok"] = false,
                        ["error"] = $"Skin selection was not confirmed: {targetSkinId}",
                        ["activeSkinId"] = activeSkinId
                    });
                    return;
                }

                await WriteJsonAsync(stream, 200, origin, new Dictionary<string, object>
                {
                    ["ok"] = true,
                    ["activeSkinId"] = activeSkinId
                });
            }
            catch
            {
                await WriteJsonAsync(stream, 400, origin, new Dictionary<string, object>
                {
                    ["ok"] = false,
                    ["error"] = "Invalid JSON body"
                });
            }
        }

        private async Task HandleReloadSkinsAsync(NetworkStream stream, string? origin, byte[] body)
        {
            string? targetSkinId = null;
            if (body.Length > 0)
            {
                try
                {
                    using JsonDocument doc = JsonDocument.Parse(body);
                    string sid = StateStore.GetJsonString(doc.RootElement, "skinId");
                    if (!string.IsNullOrWhiteSpace(sid))
                    {
                        targetSkinId = sid.Trim();
                    }
                }
                catch
                {
                    // Optional body on /reload-skins.
                }
            }

            int count = OnReloadSkins?.Invoke(targetSkinId) ?? 0;
            await WriteJsonAsync(stream, 200, origin, new Dictionary<string, object>
            {
                ["ok"] = true,
                ["count"] = count,
                ["activeSkinId"] = ActiveSkinIdProvider?.Invoke() ?? _stateStore.Config.ActiveSkinId
            });
        }

        private async Task HandleHookEventAsync(NetworkStream stream, string? origin, byte[] body)
        {
            if (body.Length == 0)
            {
                await WriteRawJsonStringAsync(stream, 200, origin, "{}");
                return;
            }

            try
            {
                using JsonDocument doc = JsonDocument.Parse(body);
                JsonElement root = doc.RootElement.Clone();

                string control = StateStore.GetJsonString(root, "control");
                if (control == "agyEndpoint")
                {
                    _agyClient.UpdateEndpoint(
                        StateStore.GetJsonString(root, "address"),
                        StateStore.GetJsonString(root, "csrfToken"),
                        StateStore.GetJsonString(root, "projectId"));
                    await WriteRawJsonStringAsync(stream, 200, origin, "{\"ok\":true}");
                    return;
                }
                if (control == "reloadSkin")
                {
                    string sid = StateStore.GetJsonString(root, "skinId");
                    OnReloadSkins?.Invoke(string.IsNullOrWhiteSpace(sid) ? null : sid);
                    await WriteRawJsonStringAsync(stream, 200, origin, "{\"ok\":true}");
                    return;
                }

                string agyAddr = StateStore.GetJsonString(root, "_agyAddress");
                string agyTok = StateStore.GetJsonString(root, "_agyToken");
                if (!string.IsNullOrEmpty(agyAddr) && !string.IsNullOrEmpty(agyTok))
                {
                    _agyClient.UpdateEndpoint(agyAddr, agyTok, StateStore.GetJsonString(root, "_agyProjectId"));
                }

                string replyJson = _stateStore.ConsumeHookReply(root);
                _stateStore.HandleHookPayload(root);
                await WriteRawJsonStringAsync(stream, 200, origin, replyJson);
            }
            catch
            {
                await WriteRawJsonStringAsync(stream, 200, origin, "{}");
            }
        }

        private async Task HandleApplyLocalSkinAsync(NetworkStream stream, string? origin, byte[] body)
        {
            try
            {
                using JsonDocument doc = JsonDocument.Parse(body);
                JsonElement root = doc.RootElement;
                if (!root.TryGetProperty("slots", out JsonElement slotsObj) || slotsObj.ValueKind != JsonValueKind.Object)
                {
                    await WriteJsonAsync(stream, 400, origin, new Dictionary<string, object> { ["ok"] = false, ["error"] = "Missing slots" });
                    return;
                }

                string defaultUrl = StateStore.GetJsonString(slotsObj, "default");
                if (!TryDecodeImageDataUrl(defaultUrl, out _, out byte[]? defaultBytes) || defaultBytes == null)
                {
                    await WriteJsonAsync(stream, 400, origin, new Dictionary<string, object> { ["ok"] = false, ["error"] = "Invalid slots.default" });
                    return;
                }

                string rawId = StateStore.GetJsonString(root, "id");
                string rawName = StateStore.GetJsonString(root, "displayName").Trim();
                string displayName = string.IsNullOrEmpty(rawName) ? "Custom Pet" : rawName;
                string safeId = SkinLoader.SanitizeSkinId(string.IsNullOrEmpty(rawId) ? displayName : rawId, "custom");
                string renderMode = string.Equals(StateStore.GetJsonString(root, "renderMode"), "pixel", StringComparison.OrdinalIgnoreCase)
                    ? "pixel"
                    : "smooth";

                SkinLoader.EnsureLocalSkinsDir();
                string packDir = Path.Combine(SkinLoader.LocalSkinsDir, safeId);
                if (Directory.Exists(packDir))
                {
                    Directory.Delete(packDir, recursive: true);
                }
                Directory.CreateDirectory(packDir);

                var statesMap = new Dictionary<string, string>();
                foreach (string slot in new[] { "default", "running", "waiting", "done", "failed" })
                {
                    string slotUrl = StateStore.GetJsonString(slotsObj, slot);
                    if (!string.IsNullOrEmpty(slotUrl) && TryDecodeImageDataUrl(slotUrl, out _, out byte[]? slotBytes) && slotBytes != null)
                    {
                        string fn = $"{slot}.png";
                        await File.WriteAllBytesAsync(Path.Combine(packDir, fn), slotBytes);
                        statesMap[slot] = fn;
                    }
                }

                var manifest = new Dictionary<string, object>
                {
                    ["id"] = safeId,
                    ["displayName"] = displayName,
                    ["description"] = "Custom desktop pet skin saved locally.",
                    ["author"] = "user",
                    ["license"] = "Private",
                    ["format"] = "simple",
                    ["renderMode"] = renderMode,
                    ["showBadges"] = true,
                    ["states"] = statesMap
                };
                await File.WriteAllTextAsync(
                    Path.Combine(packDir, "pet.json"),
                    JsonSerializer.Serialize(manifest, new JsonSerializerOptions { WriteIndented = true }) + "\n",
                    Encoding.UTF8);

                OnReloadSkins?.Invoke(safeId);

                await WriteJsonAsync(stream, 200, origin, new Dictionary<string, object>
                {
                    ["ok"] = true,
                    ["skinId"] = safeId,
                    ["localDir"] = packDir
                });
            }
            catch (Exception ex)
            {
                await WriteJsonAsync(stream, 500, origin, new Dictionary<string, object>
                {
                    ["ok"] = false,
                    ["error"] = ex.Message
                });
            }
        }

        private async Task HandleAiCutoutAsync(NetworkStream stream, string? origin, byte[] body)
        {
            try
            {
                using JsonDocument doc = JsonDocument.Parse(body);
                string dataUrl = StateStore.GetJsonString(doc.RootElement, "imageDataUrl");
                if (!TryDecodeImageDataUrl(dataUrl, out _, out byte[]? imgBytes) || imgBytes == null)
                {
                    await WriteJsonAsync(stream, 400, origin, new Dictionary<string, object> { ["ok"] = false, ["error"] = "Invalid imageDataUrl" });
                    return;
                }

                byte[]? outPng = SkinImageProcessor.ExtractForegroundPng(imgBytes);
                if (outPng == null)
                {
                    await WriteJsonAsync(stream, 422, origin, new Dictionary<string, object> { ["ok"] = false, ["error"] = "Cutout failed" });
                    return;
                }

                await WriteJsonAsync(stream, 200, origin, new Dictionary<string, object>
                {
                    ["ok"] = true,
                    ["cutoutDataUrl"] = $"data:image/png;base64,{Convert.ToBase64String(outPng)}"
                });
            }
            catch
            {
                await WriteJsonAsync(stream, 400, origin, new Dictionary<string, object> { ["ok"] = false, ["error"] = "Invalid JSON" });
            }
        }

        private async Task HandleAiHatchAsync(NetworkStream stream, string? origin, byte[] body)
        {
            try
            {
                using JsonDocument doc = JsonDocument.Parse(body);
                JsonElement root = doc.RootElement;
                string userPrompt = StateStore.GetJsonString(root, "prompt").Trim();
                string rawName = StateStore.GetJsonString(root, "skinName").Trim();
                string stylePreset = StateStore.GetJsonString(root, "stylePreset").Trim();
                if (string.IsNullOrEmpty(stylePreset)) stylePreset = "pixel-game";

                if (string.IsNullOrEmpty(userPrompt))
                {
                    await WriteJsonAsync(stream, 400, origin, new Dictionary<string, object> { ["ok"] = false, ["error"] = "Prompt required" });
                    return;
                }

                string title = string.IsNullOrEmpty(rawName) ? (userPrompt.Length > 14 ? userPrompt.Substring(0, 14) : userPrompt) : rawName;
                string slug = SkinLoader.SanitizeSkinId(title, "ai-pet");
                string fullPrompt =
                    $"Use the `hatch-pet` skill to design a desktop pet skin named `{title}` (id: `{slug}`, style: `{stylePreset}`) on a pure `#FFFFFF` background, centered with 18% margin. Additional prompt: {userPrompt}";

                bool started = OnTriggerAiHatch?.Invoke(fullPrompt, $"Hatch Pet: {title}") ?? false;
                var resp = new Dictionary<string, object>
                {
                    ["ok"] = true,
                    ["started"] = started,
                    ["skinId"] = slug
                };
                if (!started)
                {
                    resp["copiedPrompt"] = fullPrompt;
                }
                await WriteJsonAsync(stream, 200, origin, resp);
            }
            catch
            {
                await WriteJsonAsync(stream, 400, origin, new Dictionary<string, object> { ["ok"] = false, ["error"] = "Invalid JSON" });
            }
        }

        private async Task HandleServeStudioHtmlAsync(NetworkStream stream, string? origin)
        {
            string? htmlPath = SkinLoader.ResolveBundledStudioHtmlPath();
            if (string.IsNullOrEmpty(htmlPath) || !File.Exists(htmlPath))
            {
                string fallback = "<!doctype html><html><head><meta charset=\"utf-8\"><title>PetPet Studio</title></head><body><p>studio.html bundle not found. Run pnpm build first.</p></body></html>";
                await WriteBinaryResponseAsync(stream, 404, origin, "text/html; charset=utf-8", Encoding.UTF8.GetBytes(fallback), cacheSec: 0);
                return;
            }
            byte[] bytes = await File.ReadAllBytesAsync(htmlPath);
            await WriteBinaryResponseAsync(stream, 200, origin, "text/html; charset=utf-8", bytes, cacheSec: 0);
        }

        private async Task HandleServeSkinAssetAsync(NetworkStream stream, string? origin, string? skinId, string fileName)
        {
            string? skinsRoot = SkinLoader.ResolveBuiltInSkinsDir();
            if (string.IsNullOrEmpty(skinsRoot) ||
                !SafeAssetFileRegex.IsMatch(fileName) ||
                fileName.Contains("..", StringComparison.Ordinal))
            {
                await WriteJsonAsync(stream, 404, origin, new Dictionary<string, object> { ["ok"] = false, ["error"] = "Asset not found" });
                return;
            }

            string targetPath;
            if (!string.IsNullOrEmpty(skinId))
            {
                if (!SafeSkinIdRegex.IsMatch(skinId))
                {
                    await WriteJsonAsync(stream, 400, origin, new Dictionary<string, object> { ["ok"] = false, ["error"] = "Invalid skin id" });
                    return;
                }
                targetPath = Path.Combine(skinsRoot, skinId, fileName);
            }
            else
            {
                targetPath = Path.Combine(skinsRoot, fileName);
            }

            if (!File.Exists(targetPath))
            {
                await WriteJsonAsync(stream, 404, origin, new Dictionary<string, object> { ["ok"] = false, ["error"] = "File not found" });
                return;
            }

            string ext = Path.GetExtension(fileName).ToLowerInvariant();
            string contentType = ext switch
            {
                ".json" => "application/json; charset=utf-8",
                ".png" => "image/png",
                ".svg" => "image/svg+xml",
                ".webp" => "image/webp",
                ".jpg" or ".jpeg" => "image/jpeg",
                _ => "application/octet-stream"
            };
            byte[] data = await File.ReadAllBytesAsync(targetPath);
            await WriteBinaryResponseAsync(stream, 200, origin, contentType, data, cacheSec: 60);
        }

        private static bool TryDecodeImageDataUrl(string dataUrl, out string ext, out byte[]? bytes)
        {
            ext = "png";
            bytes = null;
            if (string.IsNullOrWhiteSpace(dataUrl)) return false;
            string trimmed = dataUrl.Trim();
            int comma = trimmed.IndexOf(',');
            if (!trimmed.StartsWith("data:image/", StringComparison.OrdinalIgnoreCase) || comma < 0)
            {
                return false;
            }
            string meta = trimmed.Substring("data:image/".Length, comma - "data:image/".Length).ToLowerInvariant();
            if (!meta.Contains(";base64", StringComparison.Ordinal))
            {
                return false;
            }
            ext = meta.Replace(";base64", string.Empty) switch
            {
                "jpeg" or "jpg" => "jpg",
                "webp" => "webp",
                "gif" => "gif",
                _ => "png"
            };
            try
            {
                bytes = Convert.FromBase64String(trimmed.Substring(comma + 1));
                return bytes.Length > 0;
            }
            catch
            {
                return false;
            }
        }

        private static async Task<ParsedRequest?> ReadHttpRequestAsync(NetworkStream stream)
        {
            using MemoryStream ms = new MemoryStream();
            byte[] chunk = new byte[16384];
            int headerEndIndex = -1;
            int contentLength = 0;

            while (true)
            {
                if (headerEndIndex >= 0)
                {
                    long bodyRead = ms.Length - (headerEndIndex + 4);
                    if (bodyRead >= contentLength)
                    {
                        break;
                    }
                }

                int read = await stream.ReadAsync(chunk, 0, chunk.Length);
                if (read <= 0)
                {
                    break;
                }
                ms.Write(chunk, 0, read);
                if (ms.Length > MaxBodyBytes + 65536)
                {
                    return null;
                }

                if (headerEndIndex < 0)
                {
                    byte[] cur = ms.GetBuffer();
                    int len = (int)ms.Length;
                    for (int i = 0; i <= len - 4; i++)
                    {
                        if (cur[i] == '\r' && cur[i + 1] == '\n' && cur[i + 2] == '\r' && cur[i + 3] == '\n')
                        {
                            headerEndIndex = i;
                            break;
                        }
                    }

                    if (headerEndIndex >= 0)
                    {
                        string headerStr = Encoding.ASCII.GetString(cur, 0, headerEndIndex);
                        foreach (string line in headerStr.Split("\r\n").Skip(1))
                        {
                            int colon = line.IndexOf(':');
                            if (colon > 0)
                            {
                                string k = line.Substring(0, colon).Trim();
                                string v = line.Substring(colon + 1).Trim();
                                if (string.Equals(k, "Content-Length", StringComparison.OrdinalIgnoreCase))
                                {
                                    if (!int.TryParse(v, out contentLength) || contentLength < 0 || contentLength > MaxBodyBytes)
                                    {
                                        return null;
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (headerEndIndex < 0)
            {
                return null;
            }

            byte[] all = ms.ToArray();
            string rawHeaders = Encoding.UTF8.GetString(all, 0, headerEndIndex);
            string[] lines = rawHeaders.Split("\r\n");
            if (lines.Length == 0)
            {
                return null;
            }
            string[] firstParts = lines[0].Split(' ', 3, StringSplitOptions.RemoveEmptyEntries);
            if (firstParts.Length < 2)
            {
                return null;
            }

            string method = firstParts[0].ToUpperInvariant();
            string rawTarget = firstParts[1];
            int qIdx = rawTarget.IndexOf('?');
            string path = qIdx >= 0 ? rawTarget.Substring(0, qIdx) : rawTarget;

            var headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            for (int i = 1; i < lines.Length; i++)
            {
                int colon = lines[i].IndexOf(':');
                if (colon > 0)
                {
                    headers[lines[i].Substring(0, colon).Trim()] = lines[i].Substring(colon + 1).Trim();
                }
            }

            int bodyStart = headerEndIndex + 4;
            int actualBodyLen = Math.Max(0, Math.Min(contentLength, all.Length - bodyStart));
            byte[] body = new byte[actualBodyLen];
            if (actualBodyLen > 0)
            {
                Buffer.BlockCopy(all, bodyStart, body, 0, actualBodyLen);
            }

            return new ParsedRequest
            {
                Method = method,
                Path = path,
                Headers = headers,
                Body = body
            };
        }

        private static async Task WritePreflightAsync(NetworkStream stream, string? origin)
        {
            string allowOrigin = !string.IsNullOrWhiteSpace(origin) ? origin : "*";
            string resp =
                "HTTP/1.1 204 No Content\r\n" +
                $"Access-Control-Allow-Origin: {allowOrigin}\r\n" +
                "Vary: Origin\r\n" +
                "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n" +
                "Access-Control-Allow-Headers: Content-Type, X-PetPet-Studio, X-PetPet-Hook\r\n" +
                "Access-Control-Max-Age: 600\r\n" +
                "Content-Length: 0\r\n" +
                "Connection: close\r\n\r\n";
            byte[] bytes = Encoding.UTF8.GetBytes(resp);
            await stream.WriteAsync(bytes, 0, bytes.Length);
        }

        private static async Task WriteJsonAsync(NetworkStream stream, int status, string? origin, object payload)
        {
            string json = JsonSerializer.Serialize(payload);
            await WriteRawJsonStringAsync(stream, status, origin, json);
        }

        private static async Task WriteRawJsonStringAsync(NetworkStream stream, int status, string? origin, string json)
        {
            byte[] body = Encoding.UTF8.GetBytes(string.IsNullOrWhiteSpace(json) ? "{}" : json);
            await WriteBinaryResponseAsync(stream, status, origin, "application/json; charset=utf-8", body, cacheSec: 0);
        }

        private static async Task WriteBinaryResponseAsync(
            NetworkStream stream,
            int status,
            string? origin,
            string contentType,
            byte[] body,
            int cacheSec)
        {
            string reason = status switch
            {
                200 => "OK",
                204 => "No Content",
                400 => "Bad Request",
                403 => "Forbidden",
                404 => "Not Found",
                422 => "Unprocessable Entity",
                _ => "Internal Server Error"
            };
            string cors = !string.IsNullOrWhiteSpace(origin)
                ? $"Access-Control-Allow-Origin: {origin}\r\nVary: Origin\r\n"
                : "Access-Control-Allow-Origin: *\r\n";
            string cache = cacheSec > 0 ? $"public, max-age={cacheSec}" : "no-store";

            string header =
                $"HTTP/1.1 {status} {reason}\r\n" +
                $"Content-Type: {contentType}\r\n" +
                $"Content-Length: {body.Length}\r\n" +
                $"Cache-Control: {cache}\r\n" +
                "Connection: close\r\n" +
                cors +
                "\r\n";

            byte[] headerBytes = Encoding.UTF8.GetBytes(header);
            await stream.WriteAsync(headerBytes, 0, headerBytes.Length);
            if (body.Length > 0)
            {
                await stream.WriteAsync(body, 0, body.Length);
            }
        }
    }
}
