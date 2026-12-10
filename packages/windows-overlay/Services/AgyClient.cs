using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Management;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace PetPetOverlay.Services
{
    public sealed class RemoteConversationSummary
    {
        public string Id { get; init; } = string.Empty;
        public string Title { get; init; } = string.Empty;
        public string ProjectId { get; init; } = string.Empty;
        public string RunState { get; init; } = "RUN_STATE_IDLE";
    }

    public sealed class DiscoveredAgyEndpoint
    {
        public string Address { get; init; } = string.Empty;
        public string CsrfToken { get; init; } = string.Empty;
        public int Port { get; init; }
        public int ProcessId { get; init; }
    }

    public sealed class AgyClient
    {
        public static readonly string EndpointFilePath = Path.Combine(StateStore.PetPetHomeDir, "agy-endpoint.json");

        private static readonly Regex CsrfTokenRegex = new Regex(
            @"--csrf_token(?:=|\s+)(?:""([^""]+)""|'([^']+)'|([^\s""']+))",
            RegexOptions.Compiled | RegexOptions.IgnoreCase);

        private static readonly Regex ExtensionServerPortRegex = new Regex(
            @"--extension_server_port(?:=|\s+)(?:""?(\d{2,5})""?|'?(\d{2,5})'?)",
            RegexOptions.Compiled | RegexOptions.IgnoreCase);

        private static readonly Regex FallbackPortRegex = new Regex(
            @"--(?:server_port|port|grpc_port|http_port)(?:=|\s+)(?:""?(\d{2,5})""?|'?(\d{2,5})'?)",
            RegexOptions.Compiled | RegexOptions.IgnoreCase);

        private readonly StateStore _stateStore;
        private readonly HttpClient _httpClient;
        private readonly object _lock = new object();

        private string? _address;
        private string? _csrfToken;
        private string? _projectId;
        private bool _verifiedLive;
        private List<RemoteConversationSummary> _recentConversations = new List<RemoteConversationSummary>();

        public event Action? ConnectionStateChanged;
        public event Action<IReadOnlyList<RemoteConversationSummary>>? ConversationsSynced;

        public AgyClient(StateStore stateStore)
        {
            _stateStore = stateStore;
            SocketsHttpHandler handler = new SocketsHttpHandler
            {
                AllowAutoRedirect = false,
                UseProxy = false,
                ConnectTimeout = TimeSpan.FromSeconds(2.0)
            };
            _httpClient = new HttpClient(handler)
            {
                Timeout = TimeSpan.FromSeconds(10.0)
            };

            string? envAddr = CleanLoopbackAddress(Environment.GetEnvironmentVariable("ANTIGRAVITY_LS_ADDRESS"));
            string? envTok = Environment.GetEnvironmentVariable("ANTIGRAVITY_CSRF_TOKEN");
            if (!string.IsNullOrEmpty(envAddr) && !string.IsNullOrEmpty(envTok))
            {
                _address = envAddr;
                _csrfToken = envTok;
                _projectId = Environment.GetEnvironmentVariable("ANTIGRAVITY_PROJECT_ID");
            }
            else if (!LoadEndpointFromDisk())
            {
                string? savedAddr = CleanLoopbackAddress(_stateStore.Config.SavedAgyAddress);
                if (!string.IsNullOrEmpty(savedAddr) && !string.IsNullOrWhiteSpace(_stateStore.Config.SavedAgyCsrfToken))
                {
                    _address = savedAddr;
                    _csrfToken = _stateStore.Config.SavedAgyCsrfToken;
                    _projectId = _stateStore.Config.SavedAgyProjectId;
                }
            }
        }

        public bool IsConfigured
        {
            get
            {
                lock (_lock)
                {
                    return !string.IsNullOrEmpty(_address) && !string.IsNullOrEmpty(_csrfToken);
                }
            }
        }

        public bool IsVerifiedLive
        {
            get
            {
                lock (_lock)
                {
                    return _verifiedLive;
                }
            }
        }

        public string CurrentAddress
        {
            get
            {
                lock (_lock)
                {
                    return _address ?? string.Empty;
                }
            }
        }

        public IReadOnlyList<RemoteConversationSummary> RecentConversations
        {
            get
            {
                lock (_lock)
                {
                    return _recentConversations.ToList();
                }
            }
        }

        public static string? CleanLoopbackAddress(string? raw)
        {
            if (string.IsNullOrWhiteSpace(raw))
            {
                return null;
            }
            string s = raw.Trim();
            if (s.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
            {
                s = s.Substring(7);
            }
            if (s.Contains("://", StringComparison.Ordinal) || s.IndexOfAny(new[] { '/', '?', '#', '@', '\\' }) >= 0)
            {
                return null;
            }
            string[] parts = s.Split(':');
            if (parts.Length != 2)
            {
                return null;
            }
            string host = parts[0];
            if (!string.Equals(host, "127.0.0.1", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(host, "localhost", StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }
            if (!int.TryParse(parts[1], out int port) || port < 1 || port > 65535)
            {
                return null;
            }
            return $"{host.ToLowerInvariant()}:{port}";
        }

        public static DiscoveredAgyEndpoint? ExtractEndpointFromCommandLine(string? commandLine, int processId = 0)
        {
            if (string.IsNullOrWhiteSpace(commandLine))
            {
                return null;
            }
            if (commandLine.IndexOf("language_server_windows", StringComparison.OrdinalIgnoreCase) < 0 &&
                commandLine.IndexOf("--csrf_token", StringComparison.OrdinalIgnoreCase) < 0)
            {
                return null;
            }

            Match tokMatch = CsrfTokenRegex.Match(commandLine);
            if (!tokMatch.Success)
            {
                return null;
            }
            string token = FirstNonEmptyGroup(tokMatch, 1, 2, 3);
            if (string.IsNullOrWhiteSpace(token))
            {
                return null;
            }

            int port = 0;
            Match extPortMatch = ExtensionServerPortRegex.Match(commandLine);
            if (extPortMatch.Success)
            {
                int.TryParse(FirstNonEmptyGroup(extPortMatch, 1, 2), out port);
            }
            if (port <= 0)
            {
                Match fbMatch = FallbackPortRegex.Match(commandLine);
                if (fbMatch.Success)
                {
                    int.TryParse(FirstNonEmptyGroup(fbMatch, 1, 2), out port);
                }
            }

            string addr = port > 0 && port <= 65535 ? $"127.0.0.1:{port}" : string.Empty;
            return new DiscoveredAgyEndpoint
            {
                Address = addr,
                CsrfToken = token,
                Port = port,
                ProcessId = processId
            };
        }

        private static string FirstNonEmptyGroup(Match m, params int[] indices)
        {
            foreach (int idx in indices)
            {
                if (idx < m.Groups.Count && m.Groups[idx].Success && !string.IsNullOrEmpty(m.Groups[idx].Value))
                {
                    return m.Groups[idx].Value;
                }
            }
            return string.Empty;
        }

        public void UpdateEndpoint(string? rawAddress, string? csrfToken, string? projectId, bool persist = true)
        {
            string? cleaned = CleanLoopbackAddress(rawAddress);
            bool changed = false;

            lock (_lock)
            {
                if (!string.IsNullOrEmpty(cleaned) && !string.IsNullOrWhiteSpace(csrfToken))
                {
                    if (_address != cleaned || _csrfToken != csrfToken)
                    {
                        _address = cleaned;
                        _csrfToken = csrfToken;
                        changed = true;
                    }
                }
                if (!string.IsNullOrWhiteSpace(projectId) && _projectId != projectId)
                {
                    _projectId = projectId;
                    changed = true;
                }
            }

            if (persist && !string.IsNullOrEmpty(cleaned) && !string.IsNullOrWhiteSpace(csrfToken))
            {
                PersistEndpointToDisk(cleaned, csrfToken, projectId);
            }
            if (changed)
            {
                _ = ProbeAndSyncAsync(allowAutoDiscovery: false);
            }
        }

        private bool LoadEndpointFromDisk()
        {
            try
            {
                if (!File.Exists(EndpointFilePath))
                {
                    return false;
                }
                string raw = File.ReadAllText(EndpointFilePath, Encoding.UTF8);
                using JsonDocument doc = JsonDocument.Parse(raw);
                JsonElement root = doc.RootElement;
                string? addr = CleanLoopbackAddress(StateStore.GetJsonString(root, "address"));
                string tok = StateStore.GetJsonString(root, "csrfToken");
                string proj = StateStore.GetJsonString(root, "projectId");
                if (string.IsNullOrEmpty(addr) || string.IsNullOrEmpty(tok))
                {
                    return false;
                }

                lock (_lock)
                {
                    bool changed = _address != addr || _csrfToken != tok;
                    _address = addr;
                    _csrfToken = tok;
                    if (!string.IsNullOrEmpty(proj))
                    {
                        _projectId = proj;
                    }
                    return changed;
                }
            }
            catch
            {
                return false;
            }
        }

        private void PersistEndpointToDisk(string address, string csrfToken, string? projectId)
        {
            try
            {
                Directory.CreateDirectory(StateStore.PetPetHomeDir);
                var obj = new Dictionary<string, object>
                {
                    ["address"] = address,
                    ["csrfToken"] = csrfToken,
                    ["projectId"] = projectId ?? string.Empty,
                    ["updatedAtMs"] = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
                };
                string tmp = $"{EndpointFilePath}.tmp.{Environment.ProcessId}";
                File.WriteAllText(tmp, JsonSerializer.Serialize(obj) + "\n", Encoding.UTF8);
                File.Move(tmp, EndpointFilePath, overwrite: true);

                _stateStore.Config.SavedAgyAddress = address;
                _stateStore.Config.SavedAgyCsrfToken = csrfToken;
                if (!string.IsNullOrWhiteSpace(projectId))
                {
                    _stateStore.Config.SavedAgyProjectId = projectId;
                }
                _stateStore.SaveConfig();
            }
            catch
            {
                // Ignore disk persistence error.
            }
        }

        public async Task<bool> DiscoverWindowsLanguageServerAsync()
        {
            return await Task.Run(async () =>
            {
                List<DiscoveredAgyEndpoint> candidates = QueryWin32LanguageServerProcesses();
                foreach (DiscoveredAgyEndpoint candidate in candidates)
                {
                    List<int> portsToTry = new List<int>();
                    if (candidate.Port > 0)
                    {
                        portsToTry.Add(candidate.Port);
                    }
                    if (candidate.ProcessId > 0)
                    {
                        foreach (int p in QueryListeningLoopbackPortsForPid(candidate.ProcessId))
                        {
                            if (!portsToTry.Contains(p))
                            {
                                portsToTry.Add(p);
                            }
                        }
                    }

                    foreach (int port in portsToTry)
                    {
                        string addr = $"127.0.0.1:{port}";
                        if (await TryProbeEndpointAsync(addr, candidate.CsrfToken))
                        {
                            lock (_lock)
                            {
                                _address = addr;
                                _csrfToken = candidate.CsrfToken;
                            }
                            PersistEndpointToDisk(addr, candidate.CsrfToken, _projectId);
                            return true;
                        }
                    }

                    // Even if RPC probe is still warming up, save extracted port + token if valid
                    if (!string.IsNullOrEmpty(candidate.Address))
                    {
                        lock (_lock)
                        {
                            _address ??= candidate.Address;
                            _csrfToken ??= candidate.CsrfToken;
                        }
                    }
                }
                return false;
            });
        }

        private static List<DiscoveredAgyEndpoint> QueryWin32LanguageServerProcesses()
        {
            List<DiscoveredAgyEndpoint> list = new List<DiscoveredAgyEndpoint>();
            try
            {
                const string wql = "SELECT ProcessId, Name, CommandLine FROM Win32_Process WHERE Name LIKE '%language_server_windows%' OR CommandLine LIKE '%--csrf_token%'";
                using ManagementObjectSearcher searcher = new ManagementObjectSearcher(wql);
                using ManagementObjectCollection results = searcher.Get();
                foreach (ManagementBaseObject obj in results)
                {
                    string? cmdLine = obj["CommandLine"]?.ToString();
                    int pid = 0;
                    if (obj["ProcessId"] != null)
                    {
                        int.TryParse(obj["ProcessId"].ToString(), out pid);
                    }
                    DiscoveredAgyEndpoint? ep = ExtractEndpointFromCommandLine(cmdLine, pid);
                    if (ep != null)
                    {
                        list.Add(ep);
                    }
                }
            }
            catch
            {
                // Ignore WMI query failure on restricted accounts.
            }
            return list;
        }

        private static List<int> QueryListeningLoopbackPortsForPid(int pid)
        {
            List<int> ports = new List<int>();
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo
                {
                    FileName = "netstat.exe",
                    Arguments = "-ano -p tcp",
                    CreateNoWindow = true,
                    UseShellExecute = false,
                    RedirectStandardOutput = true
                };
                using Process? proc = Process.Start(psi);
                if (proc == null)
                {
                    return ports;
                }
                string output = proc.StandardOutput.ReadToEnd();
                proc.WaitForExit(1500);
                string pidSuffix = $" {pid}";
                foreach (string rawLine in output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries))
                {
                    string line = rawLine.Trim();
                    if (!line.EndsWith(pidSuffix, StringComparison.Ordinal) ||
                        line.IndexOf("LISTENING", StringComparison.OrdinalIgnoreCase) < 0)
                    {
                        continue;
                    }
                    string[] cols = Regex.Split(line, @"\s+");
                    if (cols.Length >= 5 &&
                        (cols[1].StartsWith("127.0.0.1:", StringComparison.Ordinal) ||
                         cols[1].StartsWith("[::1]:", StringComparison.Ordinal)))
                    {
                        int lastColon = cols[1].LastIndexOf(':');
                        if (lastColon > 0 && int.TryParse(cols[1].Substring(lastColon + 1), out int p) && p > 0)
                        {
                            ports.Add(p);
                        }
                    }
                }
            }
            catch
            {
                // Ignore netstat fallback failure.
            }
            return ports;
        }

        private async Task<bool> TryProbeEndpointAsync(string address, string csrfToken)
        {
            try
            {
                using CancellationTokenSource cts = new CancellationTokenSource(TimeSpan.FromSeconds(2.2));
                using HttpRequestMessage req = new HttpRequestMessage(
                    HttpMethod.Post,
                    $"http://{address}/product.v1.ConversationService/ListConversations");
                req.Content = new StringContent("{\"pageSize\":20,\"includeArchived\":false}", Encoding.UTF8, "application/json");
                req.Headers.TryAddWithoutValidation("Connect-Protocol-Version", "1");
                req.Headers.TryAddWithoutValidation("x-antigravity-csrf-token", csrfToken);

                using HttpResponseMessage resp = await _httpClient.SendAsync(req, cts.Token);
                if (!resp.IsSuccessStatusCode)
                {
                    return false;
                }

                string json = await resp.Content.ReadAsStringAsync(cts.Token);
                ParseAndStoreConversations(json);
                SetVerifiedState(true);
                return true;
            }
            catch
            {
                return false;
            }
        }

        public async Task<bool> ProbeAndSyncAsync(bool allowAutoDiscovery = true)
        {
            string? addr;
            string? tok;
            lock (_lock)
            {
                addr = _address;
                tok = _csrfToken;
            }

            if (string.IsNullOrEmpty(addr) || string.IsNullOrEmpty(tok))
            {
                LoadEndpointFromDisk();
                lock (_lock)
                {
                    addr = _address;
                    tok = _csrfToken;
                }
            }

            if (!string.IsNullOrEmpty(addr) && !string.IsNullOrEmpty(tok))
            {
                if (await TryProbeEndpointAsync(addr, tok))
                {
                    return true;
                }
                if (LoadEndpointFromDisk())
                {
                    lock (_lock)
                    {
                        addr = _address;
                        tok = _csrfToken;
                    }
                    if (!string.IsNullOrEmpty(addr) && !string.IsNullOrEmpty(tok) && await TryProbeEndpointAsync(addr, tok))
                    {
                        return true;
                    }
                }
            }

            if (allowAutoDiscovery && await DiscoverWindowsLanguageServerAsync())
            {
                return true;
            }

            SetVerifiedState(false);
            return false;
        }

        public async Task<(bool Ok, string ConversationIdOrError)> CreateConversationAsync(
            string prompt,
            string? title = null,
            string? overrideProjectId = null,
            string model = "flash",
            bool allowHealRetry = true)
        {
            string? addr;
            string? tok;
            string? storedProj;
            lock (_lock)
            {
                addr = _address;
                tok = _csrfToken;
                storedProj = _projectId;
            }

            if (string.IsNullOrEmpty(addr) || string.IsNullOrEmpty(tok))
            {
                await ProbeAndSyncAsync(allowAutoDiscovery: true);
                lock (_lock)
                {
                    addr = _address;
                    tok = _csrfToken;
                    storedProj = _projectId;
                }
            }

            if (string.IsNullOrEmpty(addr) || string.IsNullOrEmpty(tok))
            {
                return (false, Localization.Tr(
                    "尚未检测到运行中的 Antigravity Language Server。",
                    "Running Antigravity Language Server not detected yet.",
                    "実行中の Antigravity Language Server が見つかりません。"));
            }

            var bodyObj = new Dictionary<string, object>
            {
                ["model"] = model,
                ["prompt"] = new object[] { new Dictionary<string, string> { ["text"] = prompt } }
            };
            if (!string.IsNullOrWhiteSpace(title))
            {
                string trimmedTitle = title.Trim();
                bodyObj["title"] = trimmedTitle.Length <= 80 ? trimmedTitle : trimmedTitle.Substring(0, 80);
            }
            string? effectiveProj = !string.IsNullOrWhiteSpace(overrideProjectId) ? overrideProjectId : storedProj;
            if (!string.IsNullOrWhiteSpace(effectiveProj))
            {
                bodyObj["projectId"] = effectiveProj;
            }

            try
            {
                using HttpRequestMessage req = new HttpRequestMessage(
                    HttpMethod.Post,
                    $"http://{addr}/product.v1.ConversationService/CreateConversation");
                req.Content = new StringContent(JsonSerializer.Serialize(bodyObj), Encoding.UTF8, "application/json");
                req.Headers.TryAddWithoutValidation("Connect-Protocol-Version", "1");
                req.Headers.TryAddWithoutValidation("x-antigravity-csrf-token", tok);

                using HttpResponseMessage resp = await _httpClient.SendAsync(req);
                int status = (int)resp.StatusCode;
                if ((status == 401 || status == 403) && allowHealRetry)
                {
                    LoadEndpointFromDisk();
                    await DiscoverWindowsLanguageServerAsync();
                    return await CreateConversationAsync(prompt, title, overrideProjectId, model, allowHealRetry: false);
                }

                string respBody = await resp.Content.ReadAsStringAsync();
                if (!resp.IsSuccessStatusCode)
                {
                    return (false, $"HTTP {status}: {(respBody.Length > 120 ? respBody.Substring(0, 120) : respBody)}");
                }

                string convId = "new-chat";
                try
                {
                    using JsonDocument doc = JsonDocument.Parse(respBody);
                    if (doc.RootElement.TryGetProperty("conversation", out JsonElement conv) &&
                        conv.ValueKind == JsonValueKind.Object)
                    {
                        string id = StateStore.GetJsonString(conv, "id");
                        if (!string.IsNullOrEmpty(id))
                        {
                            convId = id;
                        }
                    }
                }
                catch
                {
                    // Keep default convId if response body schema omits id.
                }

                SetVerifiedState(true);
                _ = ProbeAndSyncAsync(allowAutoDiscovery: false);
                return (true, convId);
            }
            catch (Exception ex)
            {
                if (allowHealRetry)
                {
                    if (await DiscoverWindowsLanguageServerAsync())
                    {
                        return await CreateConversationAsync(prompt, title, overrideProjectId, model, allowHealRetry: false);
                    }
                }
                SetVerifiedState(false);
                return (false, ex.Message);
            }
        }

        public async Task<(bool Ok, string ConversationId, bool QueuedInPlace)> ContinueOrCreateAsync(
            string? conversationId,
            string followUpText,
            string fallbackTitle)
        {
            if (!string.IsNullOrWhiteSpace(conversationId) &&
                !conversationId.StartsWith("pending-", StringComparison.Ordinal))
            {
                _stateStore.EnqueueFollowUp(followUpText, conversationId);
                return (true, conversationId, true);
            }

            var created = await CreateConversationAsync(followUpText, title: fallbackTitle);
            return (created.Ok, created.ConversationIdOrError, false);
        }

        private void ParseAndStoreConversations(string json)
        {
            try
            {
                using JsonDocument doc = JsonDocument.Parse(json);
                if (!doc.RootElement.TryGetProperty("conversations", out JsonElement arr) ||
                    arr.ValueKind != JsonValueKind.Array)
                {
                    return;
                }

                List<RemoteConversationSummary> list = new List<RemoteConversationSummary>();
                string? discoveredProj = null;

                foreach (JsonElement item in arr.EnumerateArray())
                {
                    string cid = StateStore.GetJsonString(item, "id");
                    if (string.IsNullOrEmpty(cid))
                    {
                        continue;
                    }
                    string title = string.Empty;
                    if (item.TryGetProperty("annotations", out JsonElement ann))
                    {
                        title = StateStore.GetJsonString(ann, "title");
                    }
                    string runState = "RUN_STATE_IDLE";
                    if (item.TryGetProperty("state", out JsonElement st))
                    {
                        if (string.IsNullOrEmpty(title))
                        {
                            title = StateStore.GetJsonString(st, "summary");
                        }
                        string rs = StateStore.GetJsonString(st, "runState");
                        if (!string.IsNullOrEmpty(rs))
                        {
                            runState = rs;
                        }
                    }
                    string projId = string.Empty;
                    if (item.TryGetProperty("metadata", out JsonElement meta))
                    {
                        projId = StateStore.GetJsonString(meta, "projectId");
                    }
                    if (discoveredProj == null && !string.IsNullOrEmpty(projId) && projId != "outside-of-project")
                    {
                        discoveredProj = projId;
                    }

                    string cleanTitle = StateStore.StripMarkdown(title);
                    list.Add(new RemoteConversationSummary
                    {
                        Id = cid,
                        Title = string.IsNullOrEmpty(cleanTitle) ? Localization.Tr("对话", "Chat", "チャット") : cleanTitle,
                        ProjectId = projId,
                        RunState = runState
                    });
                }

                lock (_lock)
                {
                    _recentConversations = list;
                    if (string.IsNullOrEmpty(_projectId) && !string.IsNullOrEmpty(discoveredProj))
                    {
                        _projectId = discoveredProj;
                    }
                }
                ConversationsSynced?.Invoke(list);
            }
            catch
            {
                // Ignore malformed list response.
            }
        }

        private void SetVerifiedState(bool live)
        {
            bool changed;
            lock (_lock)
            {
                changed = _verifiedLive != live;
                _verifiedLive = live;
            }
            if (changed)
            {
                ConnectionStateChanged?.Invoke();
            }
        }
    }
}
