using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace PetPetOverlay.Services
{
    public enum PetVisualState
    {
        Idle,
        RunningRight,
        RunningLeft,
        Waving,
        Review,
        Running,
        Waiting,
        Jumping,
        Failed
    }

    public static class PetVisualStateExtensions
    {
        public static int RowIndex(this PetVisualState state)
        {
            return state switch
            {
                PetVisualState.Idle => 0,
                PetVisualState.RunningRight => 1,
                PetVisualState.RunningLeft => 2,
                PetVisualState.Waving => 3,
                PetVisualState.Jumping => 4,
                PetVisualState.Failed => 5,
                PetVisualState.Waiting => 6,
                PetVisualState.Running => 7,
                PetVisualState.Review => 8,
                _ => 0
            };
        }

        public static double Fps(this PetVisualState state)
        {
            return state switch
            {
                PetVisualState.Idle => 6.0,
                PetVisualState.RunningRight or PetVisualState.RunningLeft => 10.0,
                PetVisualState.Waving => 6.0,
                PetVisualState.Jumping => 8.0,
                PetVisualState.Failed => 12.0,
                PetVisualState.Waiting => 6.0,
                PetVisualState.Running => 8.0,
                PetVisualState.Review => 6.0,
                _ => 6.0
            };
        }

        public static int Priority(this PetVisualState state)
        {
            return state switch
            {
                PetVisualState.Failed => 70,
                PetVisualState.Waiting => 60,
                PetVisualState.Running => 45,
                PetVisualState.Review => 35,
                PetVisualState.Jumping => 25,
                PetVisualState.Waving => 20,
                PetVisualState.RunningRight or PetVisualState.RunningLeft => 15,
                _ => 10
            };
        }

        public static string DisplayLabel(this PetVisualState state)
        {
            return state switch
            {
                PetVisualState.Idle => Localization.Tr("待机", "Idle", "待機中"),
                PetVisualState.RunningRight or PetVisualState.RunningLeft => Localization.Tr("散步中", "Strolling", "散歩中"),
                PetVisualState.Waving => Localization.Tr("打招呼", "Waving", "挨拶"),
                PetVisualState.Review => Localization.Tr("正在思考", "Thinking", "思考中"),
                PetVisualState.Running => Localization.Tr("正在执行", "Working", "実行中"),
                PetVisualState.Waiting => Localization.Tr("等待确认", "Waiting", "確認待ち"),
                PetVisualState.Jumping => Localization.Tr("已完成", "Done", "完了"),
                PetVisualState.Failed => Localization.Tr("报错", "Error", "エラー"),
                _ => Localization.Tr("待机", "Idle", "待機中")
            };
        }
    }

    public sealed class PersistedAppState
    {
        public string Language { get; set; } = "system";
        public string ActiveSkinId { get; set; } = "clay-slime-3d";
        public double PetSize { get; set; } = 118.0;
        public double PetOpacity { get; set; } = 1.0;
        public bool AlwaysShowDock { get; set; } = false;
        public bool ShowBubble { get; set; } = true;
        public bool AmbientEnabled { get; set; } = true;
        public bool SleepEnabled { get; set; } = true;
        public bool ClickThrough { get; set; } = false;
        public bool SnapEnabled { get; set; } = true;
        public string SnapCorner { get; set; } = "BottomRight";
        public bool MagneticSnap { get; set; } = true;
        public bool AutoOpenAgyAfterSend { get; set; } = false;
        public int TodayCompletedCount { get; set; } = 0;
        public string TodayCompletedDate { get; set; } = string.Empty;
        public string SavedAgyAddress { get; set; } = string.Empty;
        public string SavedAgyCsrfToken { get; set; } = string.Empty;
        public string SavedAgyProjectId { get; set; } = string.Empty;
        public double? SavedWindowLeft { get; set; }
        public double? SavedWindowTop { get; set; }
        public List<string> RecentWorkspaces { get; set; } = new List<string>();
        public Dictionary<string, string> ArchetypeOverrides { get; set; } = new Dictionary<string, string>();
    }

    public sealed class CompletedResultItem
    {
        public string Id { get; set; } = string.Empty;
        public string ConversationId { get; set; } = string.Empty;
        public string Project { get; set; } = "AGY";
        public DateTime TimestampUtc { get; set; } = DateTime.UtcNow;
        public int? DurationSec { get; set; }
        public string PromptText { get; set; } = string.Empty;
        public string ReplyText { get; set; } = string.Empty;
        public string PreviewText { get; set; } = string.Empty;
        public bool IsError { get; set; }
    }

    public sealed class ActiveOverlaySnapshot
    {
        public PetVisualState State { get; init; } = PetVisualState.Idle;
        public string? Bubble { get; init; }
        public string ActiveConversationId { get; init; } = string.Empty;
        public int ActiveSessionCount { get; init; }
        public int UnreadCount { get; init; }
        public bool HasUnreadError { get; init; }
        public bool IsSleeping { get; init; }

        public bool IsWorking =>
            State == PetVisualState.Running ||
            State == PetVisualState.Review ||
            State == PetVisualState.Waiting;

        public string StatusDisplayLabel =>
            IsSleeping
                ? Localization.Tr("休眠中", "Sleeping", "スリープ中")
                : State.DisplayLabel();
    }

    internal sealed class SessionEntry
    {
        public string Id { get; set; } = string.Empty;
        public string Project { get; set; } = "AGY";
        public PetVisualState State { get; set; } = PetVisualState.Idle;
        public string? BaseSummary { get; set; }
        public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
        public DateTime? TurnStartedAtUtc { get; set; }
        public int? CompletedDurationSec { get; set; }
        public DateTime? ExpiresAtUtc { get; set; }

        public string? FormatBubble(DateTime nowUtc)
        {
            if (string.IsNullOrWhiteSpace(BaseSummary))
            {
                return null;
            }
            if ((State == PetVisualState.Running || State == PetVisualState.Review) && TurnStartedAtUtc.HasValue)
            {
                int elapsed = Math.Max(0, (int)(nowUtc - TurnStartedAtUtc.Value).TotalSeconds);
                if (elapsed >= 2)
                {
                    return $"{BaseSummary} · {elapsed}s";
                }
            }
            if (State == PetVisualState.Jumping && CompletedDurationSec.HasValue && CompletedDurationSec.Value >= 2)
            {
                return $"{Localization.Tr("完成", "Done", "完了")} · {CompletedDurationSec.Value}s";
            }
            if (State == PetVisualState.Failed && CompletedDurationSec.HasValue && CompletedDurationSec.Value >= 2)
            {
                return $"{Localization.Tr("报错", "Error", "エラー")} · {CompletedDurationSec.Value}s";
            }
            return BaseSummary;
        }
    }

    public sealed class StateStore
    {
        public static readonly string PetPetHomeDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            ".petpet");

        public static readonly string StateFilePath = Path.Combine(PetPetHomeDir, "state.json");

        private readonly object _lock = new object();
        private readonly Dictionary<string, SessionEntry> _sessions = new Dictionary<string, SessionEntry>();
        private readonly List<CompletedResultItem> _completedResults = new List<CompletedResultItem>();
        private readonly Dictionary<string, List<string>> _queuedFollowUps = new Dictionary<string, List<string>>();
        private readonly HashSet<string> _stopRequestedIds = new HashSet<string>();
        private readonly HashSet<string> _knownInternalConvIds = new HashSet<string>();
        private readonly Random _rng = new Random();

        private bool _stopAllRequested;
        private int _unreadCompletedCount;
        private int _unreadErrorCount;
        private DateTime _lastActivityUtc = DateTime.UtcNow;
        private DateTime? _sleepPreviewUntilUtc;
        private bool _wasSleepingLastTick;
        private (PetVisualState State, string? Bubble, DateTime ExpiresAtUtc)? _manualOverride;
        private (PetVisualState State, string Bubble, DateTime ExpiresAtUtc)? _toastOverride;
        private (PetVisualState State, DateTime ExpiresAtUtc)? _ambientAction;
        private DateTime _nextAmbientAtUtc = DateTime.UtcNow.AddSeconds(4.5);

        public PersistedAppState Config { get; private set; }

        public event Action<ActiveOverlaySnapshot>? SnapshotChanged;

        public double SleepTimeoutSec { get; set; } = 180.0;

        public StateStore()
        {
            Directory.CreateDirectory(PetPetHomeDir);
            Config = LoadConfigFromDisk();
            Localization.SetLanguage(Config.Language);
            LoadRecentBrainTranscripts(limit: 10);
        }

        public IReadOnlyList<CompletedResultItem> GetCompletedResults()
        {
            lock (_lock)
            {
                return _completedResults.ToList();
            }
        }

        public int GetTodayCompletedCount()
        {
            string today = DateTime.Now.ToString("yyyy-MM-dd");
            if (!string.Equals(Config.TodayCompletedDate, today, StringComparison.Ordinal))
            {
                Config.TodayCompletedDate = today;
                Config.TodayCompletedCount = 0;
                SaveConfig();
            }
            return Config.TodayCompletedCount;
        }

        private void IncrementTodayCompletedCount()
        {
            int current = GetTodayCompletedCount();
            Config.TodayCompletedDate = DateTime.Now.ToString("yyyy-MM-dd");
            Config.TodayCompletedCount = current + 1;
            SaveConfig();
        }

        private static PersistedAppState LoadConfigFromDisk()
        {
            try
            {
                if (File.Exists(StateFilePath))
                {
                    string json = File.ReadAllText(StateFilePath, Encoding.UTF8);
                    PersistedAppState? parsed = JsonSerializer.Deserialize<PersistedAppState>(json, new JsonSerializerOptions
                    {
                        PropertyNameCaseInsensitive = true
                    });
                    if (parsed != null)
                    {
                        parsed.Language = Localization.NormalizeLanguageSetting(parsed.Language);
                        parsed.PetSize = Math.Clamp(parsed.PetSize, 64.0, 220.0);
                        parsed.PetOpacity = Math.Clamp(parsed.PetOpacity, 0.25, 1.0);
                        return parsed;
                    }
                }
            }
            catch
            {
                // Fallback to default config on corrupt state file.
            }
            return new PersistedAppState();
        }

        public void SaveConfig()
        {
            try
            {
                Directory.CreateDirectory(PetPetHomeDir);
                string json = JsonSerializer.Serialize(Config, new JsonSerializerOptions
                {
                    WriteIndented = true
                });
                string tmpPath = $"{StateFilePath}.tmp.{Environment.ProcessId}";
                File.WriteAllText(tmpPath, json + "\n", Encoding.UTF8);
                File.Move(tmpPath, StateFilePath, overwrite: true);
            }
            catch
            {
                // Best-effort atomic state save.
            }
        }

        public void RememberWorkspace(string workspacePath)
        {
            if (string.IsNullOrWhiteSpace(workspacePath))
            {
                return;
            }
            string full = workspacePath.Trim();
            Config.RecentWorkspaces.RemoveAll(x => string.Equals(x, full, StringComparison.OrdinalIgnoreCase));
            Config.RecentWorkspaces.Insert(0, full);
            if (Config.RecentWorkspaces.Count > 8)
            {
                Config.RecentWorkspaces.RemoveRange(8, Config.RecentWorkspaces.Count - 8);
            }
            SaveConfig();
        }

        public void EnqueueFollowUp(string text, string? conversationId)
        {
            string trimmed = (text ?? string.Empty).Trim();
            if (trimmed.Length == 0)
            {
                return;
            }
            lock (_lock)
            {
                _lastActivityUtc = DateTime.UtcNow;
                _sleepPreviewUntilUtc = null;
                string key = !string.IsNullOrWhiteSpace(conversationId) &&
                             !conversationId.StartsWith("pending-", StringComparison.Ordinal)
                    ? conversationId
                    : "*";
                if (!_queuedFollowUps.TryGetValue(key, out List<string>? list))
                {
                    list = new List<string>();
                    _queuedFollowUps[key] = list;
                }
                list.Add(trimmed);
            }
        }

        public void RequestStop(string? conversationId)
        {
            lock (_lock)
            {
                if (!string.IsNullOrWhiteSpace(conversationId) &&
                    !conversationId.StartsWith("pending-", StringComparison.Ordinal))
                {
                    _stopRequestedIds.Add(conversationId);
                }
                else
                {
                    _stopAllRequested = true;
                }
            }
        }

        public string ConsumeHookReply(JsonElement payload)
        {
            string hookEvent = GetJsonString(payload, "hookEventName");
            string convId = GetJsonString(payload, "conversationId");
            string transcriptPath = GetJsonString(payload, "transcriptPath");

            if (!string.IsNullOrEmpty(convId) && IsInternalConversation(convId, transcriptPath))
            {
                return "{}";
            }

            lock (_lock)
            {
                bool wantsStop = _stopAllRequested || (!string.IsNullOrEmpty(convId) && _stopRequestedIds.Contains(convId));
                if (wantsStop)
                {
                    if (hookEvent == "PreInvocation" || hookEvent == "PostInvocation")
                    {
                        _stopAllRequested = false;
                        if (!string.IsNullOrEmpty(convId))
                        {
                            _stopRequestedIds.Remove(convId);
                        }
                        var stopObj = new Dictionary<string, object>
                        {
                            ["terminationBehavior"] = "terminate",
                            ["injectSteps"] = new object[]
                            {
                                new Dictionary<string, object>
                                {
                                    ["errorMessage"] = new Dictionary<string, string>
                                    {
                                        ["userMessage"] = Localization.Tr(
                                            "已通过 PetPet 暂停当前对话。",
                                            "Paused current conversation from PetPet.",
                                            "PetPet から現在の会話を一時停止しました。")
                                    }
                                }
                            }
                        };
                        return JsonSerializer.Serialize(stopObj);
                    }
                    if (hookEvent == "Stop")
                    {
                        _stopAllRequested = false;
                        if (!string.IsNullOrEmpty(convId))
                        {
                            _stopRequestedIds.Remove(convId);
                        }
                        return "{}";
                    }
                }

                if (hookEvent == "PreInvocation" || hookEvent == "PostInvocation" || hookEvent == "Stop")
                {
                    List<string> messages = new List<string>();
                    if (!string.IsNullOrEmpty(convId) && _queuedFollowUps.Remove(convId, out List<string>? specific))
                    {
                        messages.AddRange(specific);
                    }
                    if (_queuedFollowUps.Remove("*", out List<string>? wildcard))
                    {
                        messages.AddRange(wildcard);
                    }
                    if (messages.Count == 0)
                    {
                        return "{}";
                    }

                    string joined = string.Join("\n", messages);
                    if (hookEvent == "PreInvocation" || hookEvent == "PostInvocation")
                    {
                        var injectObj = new Dictionary<string, object>
                        {
                            ["injectSteps"] = new object[]
                            {
                                new Dictionary<string, string> { ["userMessage"] = joined }
                            }
                        };
                        return JsonSerializer.Serialize(injectObj);
                    }

                    bool continuationActive = GetJsonBool(payload, "continuationActive", defaultValue: false);
                    if (hookEvent == "Stop" && !continuationActive)
                    {
                        var contObj = new Dictionary<string, string>
                        {
                            ["decision"] = "continue",
                            ["reason"] = $"{Localization.Tr("用户通过桌面宠物补充跟进：", "Follow-up from PetPet desktop companion:", "PetPet からの追加メッセージ:")}\n{joined}"
                        };
                        return JsonSerializer.Serialize(contObj);
                    }
                }
            }
            return "{}";
        }

        public void BeginPendingConversation(string conversationId, string promptText)
        {
            ActiveOverlaySnapshot snap;
            lock (_lock)
            {
                DateTime now = DateTime.UtcNow;
                _lastActivityUtc = now;
                _sleepPreviewUntilUtc = null;
                _sessions[conversationId] = new SessionEntry
                {
                    Id = conversationId,
                    Project = "AGY",
                    State = PetVisualState.Review,
                    BaseSummary = Localization.Tr("正在思考", "Thinking", "思考中"),
                    UpdatedAtUtc = now,
                    TurnStartedAtUtc = now
                };
                snap = ComputeSnapshotLocked(now);
            }
            SnapshotChanged?.Invoke(snap);
        }

        public void HandleHookPayload(JsonElement payload)
        {
            string convId = GetJsonString(payload, "conversationId");
            if (string.IsNullOrEmpty(convId))
            {
                convId = "default";
            }
            string hookEvent = GetJsonString(payload, "hookEventName");
            string transcriptPath = GetJsonString(payload, "transcriptPath");

            if (IsInternalConversation(convId, transcriptPath))
            {
                ActiveOverlaySnapshot? removedSnap = null;
                lock (_lock)
                {
                    if (_sessions.Remove(convId))
                    {
                        removedSnap = ComputeSnapshotLocked(DateTime.UtcNow);
                    }
                }
                if (removedSnap != null)
                {
                    SnapshotChanged?.Invoke(removedSnap);
                }
                return;
            }

            string project = ExtractProjectName(payload);
            DateTime now = DateTime.UtcNow;
            ActiveOverlaySnapshot nextSnap;

            lock (_lock)
            {
                _manualOverride = null;
                _ambientAction = null;
                _lastActivityUtc = now;
                _sleepPreviewUntilUtc = null;

                foreach (string pendingKey in _sessions.Keys.Where(k => k.StartsWith("pending-", StringComparison.Ordinal)).ToList())
                {
                    _sessions.Remove(pendingKey);
                }

                if (!_sessions.TryGetValue(convId, out SessionEntry? entry))
                {
                    entry = new SessionEntry { Id = convId, Project = project };
                }
                if (!string.Equals(project, "AGY", StringComparison.Ordinal))
                {
                    entry.Project = project;
                }
                entry.UpdatedAtUtc = now;
                entry.CompletedDurationSec = null;

                switch (hookEvent)
                {
                    case "SessionStart":
                        entry.State = PetVisualState.Waving;
                        entry.BaseSummary = Localization.Tr("新会话已连接", "Session connected", "セッション接続");
                        entry.TurnStartedAtUtc = null;
                        entry.ExpiresAtUtc = now.AddSeconds(2.5);
                        break;

                    case "PreInvocation":
                        entry.TurnStartedAtUtc ??= now;
                        entry.State = PetVisualState.Review;
                        entry.BaseSummary = Localization.Tr("正在思考", "Thinking", "思考中");
                        entry.ExpiresAtUtc = null;
                        break;

                    case "PostToolUse":
                        entry.TurnStartedAtUtc ??= now;
                        string errText = GetJsonString(payload, "error");
                        string toolDetail = ExtractToolDetail(payload);
                        if (!string.IsNullOrEmpty(errText))
                        {
                            entry.State = PetVisualState.Failed;
                            entry.BaseSummary = $"{toolDetail} {Localization.Tr("报错", "failed", "エラー")}";
                            entry.ExpiresAtUtc = now.AddSeconds(4.5);
                            _unreadErrorCount++;
                        }
                        else
                        {
                            entry.State = PetVisualState.Running;
                            entry.BaseSummary = toolDetail;
                            entry.ExpiresAtUtc = null;
                        }
                        break;

                    case "PostInvocation":
                        if (entry.State != PetVisualState.Failed && entry.State != PetVisualState.Waiting)
                        {
                            entry.TurnStartedAtUtc ??= now;
                            entry.State = PetVisualState.Running;
                            entry.BaseSummary = Localization.Tr("正在整理结果", "Summarizing", "結果を整理中");
                            entry.ExpiresAtUtc = null;
                        }
                        break;

                    case "Stop":
                        HandleStopEventLocked(payload, entry, convId, transcriptPath, now);
                        break;
                }

                _sessions[convId] = entry;
                nextSnap = ComputeSnapshotLocked(now);
            }

            SnapshotChanged?.Invoke(nextSnap);
        }

        private void HandleStopEventLocked(JsonElement payload, SessionEntry entry, string convId, string transcriptPath, DateTime now)
        {
            bool fullyIdle = GetJsonBool(payload, "fullyIdle", defaultValue: true);
            string reason = GetJsonString(payload, "terminationReason");
            if (string.IsNullOrEmpty(reason))
            {
                reason = "NO_TOOL_CALL";
            }
            string errText = GetJsonString(payload, "error");
            string lastInput = GetJsonString(payload, "lastUserInput");
            bool isErr = reason == "ERROR" || !string.IsNullOrEmpty(errText);
            bool isGenuineCompletion = !isErr &&
                                       fullyIdle &&
                                       reason != "USER_CANCELED" &&
                                       reason != "TERMINAL_CUSTOM_HOOK" &&
                                       reason != "TERMINAL_STEP_TYPE" &&
                                       reason != "INJECTED_RESPONSE" &&
                                       reason != "MAX_INVOCATIONS" &&
                                       reason != "MAX_FORCED_INVOCATIONS" &&
                                       reason != "MAX_TOKEN_BUDGET_EXCEEDED";

            int? dur = entry.TurnStartedAtUtc.HasValue
                ? Math.Max(0, (int)(now - entry.TurnStartedAtUtc.Value).TotalSeconds)
                : null;

            if (isErr)
            {
                entry.TurnStartedAtUtc = null;
                entry.CompletedDurationSec = dur;
                entry.State = PetVisualState.Failed;
                entry.BaseSummary = Localization.Tr("任务出错", "Task failed", "タスクエラー");
                entry.ExpiresAtUtc = now.AddSeconds(6.0);
                _unreadErrorCount++;
            }
            else if (reason == "USER_CANCELED" || reason == "TERMINAL_CUSTOM_HOOK")
            {
                entry.TurnStartedAtUtc = null;
                entry.CompletedDurationSec = null;
                entry.State = PetVisualState.Idle;
                entry.BaseSummary = null;
                entry.ExpiresAtUtc = null;
            }
            else if (!fullyIdle)
            {
                entry.TurnStartedAtUtc ??= now;
                entry.CompletedDurationSec = null;
                entry.State = PetVisualState.Running;
                entry.BaseSummary = Localization.Tr("后台任务运行中", "Background task running", "バックグラウンド実行中");
                entry.ExpiresAtUtc = null;
            }
            else if (reason == "TERMINAL_STEP_TYPE" || reason == "INJECTED_RESPONSE")
            {
                entry.TurnStartedAtUtc = null;
                entry.State = PetVisualState.Idle;
                entry.BaseSummary = null;
                entry.ExpiresAtUtc = null;
            }
            else if (reason == "MAX_INVOCATIONS" || reason == "MAX_FORCED_INVOCATIONS" || reason == "MAX_TOKEN_BUDGET_EXCEEDED")
            {
                entry.TurnStartedAtUtc = null;
                entry.State = PetVisualState.Waiting;
                entry.BaseSummary = Localization.Tr("等待继续", "Waiting to continue", "継続待ち");
                entry.ExpiresAtUtc = now.AddSeconds(6.0);
            }
            else
            {
                entry.TurnStartedAtUtc = null;
                entry.CompletedDurationSec = dur;
                entry.State = PetVisualState.Jumping;
                entry.BaseSummary = Localization.Tr("任务完成", "Task completed", "タスク完了");
                entry.ExpiresAtUtc = now.AddSeconds(3.8);
                _unreadCompletedCount++;
                IncrementTodayCompletedCount();
            }

            if (isErr || isGenuineCompletion)
            {
                CompletedResultItem? item = TryReadLatestTranscriptTurn(transcriptPath, lastInput, entry.Project, convId, dur, isErr);
                if (item == null)
                {
                    string fallbackReply = isErr
                        ? (!string.IsNullOrEmpty(errText) ? errText : Localization.Tr("任务执行出错，点击回到 Antigravity 查看。", "Task failed. Click to inspect in Antigravity.", "エラーが発生しました。Antigravityで確認してください。"))
                        : Localization.Tr("已完成，点击回到 Antigravity 查看。", "Completed. Click to open in Antigravity.", "完了しました。クリックしてAntigravityを開きます。");
                    string promptClean = StripMarkdown(!string.IsNullOrWhiteSpace(lastInput) ? lastInput : Localization.Tr("当前对话", "Current chat", "現在の会話"));
                    item = new CompletedResultItem
                    {
                        Id = $"{convId}-{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}",
                        ConversationId = convId,
                        Project = entry.Project,
                        TimestampUtc = now,
                        DurationSec = dur,
                        PromptText = promptClean,
                        ReplyText = fallbackReply,
                        PreviewText = StripMarkdown(fallbackReply),
                        IsError = isErr
                    };
                }

                _completedResults.RemoveAll(r => r.ConversationId == item.ConversationId && r.ReplyText == item.ReplyText);
                _completedResults.Insert(0, item);
                if (_completedResults.Count > 10)
                {
                    _completedResults.RemoveRange(10, _completedResults.Count - 10);
                }
            }
        }

        public void MarkNotificationsRead()
        {
            ActiveOverlaySnapshot? snap = null;
            lock (_lock)
            {
                if (_unreadCompletedCount > 0 || _unreadErrorCount > 0)
                {
                    _unreadCompletedCount = 0;
                    _unreadErrorCount = 0;
                    snap = ComputeSnapshotLocked(DateTime.UtcNow);
                }
            }
            if (snap != null)
            {
                SnapshotChanged?.Invoke(snap);
            }
        }

        public void RecordUserInteraction()
        {
            ActiveOverlaySnapshot? snap = null;
            lock (_lock)
            {
                DateTime now = DateTime.UtcNow;
                _lastActivityUtc = now;
                _sleepPreviewUntilUtc = null;
                if (_wasSleepingLastTick)
                {
                    _wasSleepingLastTick = false;
                    _nextAmbientAtUtc = now.AddSeconds(6.0);
                    snap = ComputeSnapshotLocked(now);
                }
            }
            if (snap != null)
            {
                SnapshotChanged?.Invoke(snap);
            }
        }

        public void TriggerSleepPreview(double durationSec = 45.0)
        {
            ActiveOverlaySnapshot snap;
            lock (_lock)
            {
                DateTime now = DateTime.UtcNow;
                _manualOverride = null;
                _toastOverride = null;
                _ambientAction = null;
                _sleepPreviewUntilUtc = now.AddSeconds(durationSec);
                _wasSleepingLastTick = true;
                snap = ComputeSnapshotLocked(now);
            }
            SnapshotChanged?.Invoke(snap);
        }

        public void ShowToast(string bubble, PetVisualState state = PetVisualState.Waving, double durationSec = 2.4)
        {
            ActiveOverlaySnapshot snap;
            lock (_lock)
            {
                DateTime now = DateTime.UtcNow;
                _toastOverride = (state, bubble, now.AddSeconds(durationSec));
                snap = ComputeSnapshotLocked(now);
            }
            SnapshotChanged?.Invoke(snap);
        }

        public void TriggerManualPreview(PetVisualState state, string? bubble)
        {
            ActiveOverlaySnapshot snap;
            lock (_lock)
            {
                DateTime now = DateTime.UtcNow;
                _ambientAction = null;
                _toastOverride = null;
                _lastActivityUtc = now;
                _sleepPreviewUntilUtc = null;
                _manualOverride = (state, bubble, now.AddSeconds(5.0));
                snap = ComputeSnapshotLocked(now);
            }
            SnapshotChanged?.Invoke(snap);
        }

        public ActiveOverlaySnapshot GetSnapshot()
        {
            lock (_lock)
            {
                return ComputeSnapshotLocked(DateTime.UtcNow);
            }
        }

        public void Tick()
        {
            ActiveOverlaySnapshot? updated = null;
            lock (_lock)
            {
                DateTime now = DateTime.UtcNow;
                bool dirty = false;

                if (_sleepPreviewUntilUtc.HasValue && _sleepPreviewUntilUtc.Value <= now)
                {
                    _sleepPreviewUntilUtc = null;
                    dirty = true;
                }
                if (_toastOverride.HasValue && _toastOverride.Value.ExpiresAtUtc <= now)
                {
                    _toastOverride = null;
                    dirty = true;
                }
                if (_manualOverride.HasValue && _manualOverride.Value.ExpiresAtUtc <= now)
                {
                    _manualOverride = null;
                    dirty = true;
                }

                bool hasTimerBubble = false;
                foreach (SessionEntry entry in _sessions.Values)
                {
                    if (entry.ExpiresAtUtc.HasValue && entry.ExpiresAtUtc.Value <= now)
                    {
                        entry.State = PetVisualState.Idle;
                        entry.BaseSummary = null;
                        entry.TurnStartedAtUtc = null;
                        entry.CompletedDurationSec = null;
                        entry.ExpiresAtUtc = null;
                        entry.UpdatedAtUtc = now;
                        dirty = true;
                        continue;
                    }

                    if ((entry.State == PetVisualState.Running || entry.State == PetVisualState.Review) && entry.TurnStartedAtUtc.HasValue)
                    {
                        hasTimerBubble = true;
                    }

                    if (entry.State != PetVisualState.Idle && (now - entry.UpdatedAtUtc).TotalSeconds > 180.0)
                    {
                        entry.State = PetVisualState.Idle;
                        entry.BaseSummary = null;
                        entry.TurnStartedAtUtc = null;
                        dirty = true;
                    }
                }

                bool hasBusy = _sessions.Values.Any(s => s.State != PetVisualState.Idle);
                bool sleepingNow = ShouldSleepLocked(now, hasBusy);
                if (sleepingNow != _wasSleepingLastTick)
                {
                    _wasSleepingLastTick = sleepingNow;
                    if (sleepingNow)
                    {
                        _ambientAction = null;
                    }
                    dirty = true;
                }

                if (!hasBusy && !_manualOverride.HasValue && !_toastOverride.HasValue)
                {
                    if (sleepingNow)
                    {
                        if (_ambientAction.HasValue)
                        {
                            _ambientAction = null;
                            dirty = true;
                        }
                    }
                    else if (_ambientAction.HasValue && _ambientAction.Value.ExpiresAtUtc <= now)
                    {
                        _ambientAction = null;
                        _nextAmbientAtUtc = now.AddSeconds(5.5 + _rng.NextDouble() * 4.5);
                        dirty = true;
                    }
                    else if (Config.AmbientEnabled && !_ambientAction.HasValue && now >= _nextAmbientAtUtc)
                    {
                        (PetVisualState State, double Sec)[] choices =
                        {
                            (PetVisualState.Waving, 2.0),
                            (PetVisualState.Jumping, 1.3),
                            (PetVisualState.RunningRight, 1.6),
                            (PetVisualState.RunningLeft, 1.6)
                        };
                        var pick = choices[_rng.Next(choices.Length)];
                        _ambientAction = (pick.State, now.AddSeconds(pick.Sec));
                        dirty = true;
                    }
                }

                if (dirty || hasTimerBubble)
                {
                    updated = ComputeSnapshotLocked(now);
                }
            }

            if (updated != null)
            {
                SnapshotChanged?.Invoke(updated);
            }
        }

        private bool ShouldSleepLocked(DateTime nowUtc, bool hasBusySessions)
        {
            if (_sleepPreviewUntilUtc.HasValue && _sleepPreviewUntilUtc.Value > nowUtc &&
                !hasBusySessions && !_manualOverride.HasValue && !_toastOverride.HasValue)
            {
                return true;
            }
            return Config.SleepEnabled &&
                   !hasBusySessions &&
                   !_manualOverride.HasValue &&
                   !_toastOverride.HasValue &&
                   (nowUtc - _lastActivityUtc).TotalSeconds >= SleepTimeoutSec;
        }

        private ActiveOverlaySnapshot ComputeSnapshotLocked(DateTime nowUtc)
        {
            int unread = _unreadCompletedCount + _unreadErrorCount;
            bool hasErr = _unreadErrorCount > 0;
            List<SessionEntry> active = _sessions.Values.Where(s => s.State != PetVisualState.Idle).ToList();

            if (_toastOverride.HasValue && _toastOverride.Value.ExpiresAtUtc > nowUtc)
            {
                return new ActiveOverlaySnapshot
                {
                    State = _toastOverride.Value.State,
                    Bubble = _toastOverride.Value.Bubble,
                    ActiveSessionCount = active.Count,
                    UnreadCount = unread,
                    HasUnreadError = hasErr
                };
            }

            if (_manualOverride.HasValue && _manualOverride.Value.ExpiresAtUtc > nowUtc)
            {
                return new ActiveOverlaySnapshot
                {
                    State = _manualOverride.Value.State,
                    Bubble = _manualOverride.Value.Bubble,
                    ActiveSessionCount = Math.Max(1, active.Count),
                    UnreadCount = unread,
                    HasUnreadError = hasErr
                };
            }

            if (active.Count == 0)
            {
                if (ShouldSleepLocked(nowUtc, false))
                {
                    return new ActiveOverlaySnapshot
                    {
                        State = PetVisualState.Idle,
                        Bubble = null,
                        ActiveSessionCount = 0,
                        UnreadCount = unread,
                        HasUnreadError = hasErr,
                        IsSleeping = true
                    };
                }
                if (Config.AmbientEnabled && _ambientAction.HasValue && _ambientAction.Value.ExpiresAtUtc > nowUtc)
                {
                    return new ActiveOverlaySnapshot
                    {
                        State = _ambientAction.Value.State,
                        Bubble = null,
                        ActiveSessionCount = 0,
                        UnreadCount = unread,
                        HasUnreadError = hasErr
                    };
                }
                return new ActiveOverlaySnapshot
                {
                    State = PetVisualState.Idle,
                    Bubble = null,
                    ActiveSessionCount = 0,
                    UnreadCount = unread,
                    HasUnreadError = hasErr
                };
            }

            SessionEntry top = active
                .OrderByDescending(s => s.State.Priority())
                .ThenByDescending(s => s.UpdatedAtUtc)
                .First();

            return new ActiveOverlaySnapshot
            {
                State = top.State,
                Bubble = top.FormatBubble(nowUtc),
                ActiveConversationId = top.Id,
                ActiveSessionCount = active.Count,
                UnreadCount = unread,
                HasUnreadError = hasErr
            };
        }

        private bool IsInternalConversation(string convId, string? transcriptPath)
        {
            lock (_lock)
            {
                if (_knownInternalConvIds.Contains(convId))
                {
                    return true;
                }
            }

            string? pathToCheck = transcriptPath;
            if (string.IsNullOrWhiteSpace(pathToCheck) &&
                !string.IsNullOrEmpty(convId) &&
                convId != "default" &&
                !convId.StartsWith("pending-", StringComparison.Ordinal))
            {
                pathToCheck = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                    ".gemini", "antigravity", "brain", convId, ".system_generated", "logs", "transcript.jsonl");
            }

            if (!string.IsNullOrWhiteSpace(pathToCheck) && File.Exists(pathToCheck))
            {
                try
                {
                    using StreamReader reader = new StreamReader(pathToCheck, Encoding.UTF8);
                    string? firstLine = reader.ReadLine();
                    if (!string.IsNullOrWhiteSpace(firstLine))
                    {
                        using JsonDocument doc = JsonDocument.Parse(firstLine);
                        string type = GetJsonString(doc.RootElement, "type");
                        string source = GetJsonString(doc.RootElement, "source");
                        string content = GetJsonString(doc.RootElement, "content");
                        if (type == "SYSTEM_MESSAGE" || source == "SYSTEM" ||
                            (type == "USER_INPUT" && content.Contains("When you are done, call the finish tool", StringComparison.Ordinal)))
                        {
                            lock (_lock)
                            {
                                _knownInternalConvIds.Add(convId);
                            }
                            return true;
                        }
                    }
                }
                catch
                {
                    // Ignore inaccessible transcript file.
                }
            }
            return false;
        }

        private void LoadRecentBrainTranscripts(int limit)
        {
            try
            {
                string brainDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                    ".gemini", "antigravity", "brain");
                if (!Directory.Exists(brainDir))
                {
                    return;
                }

                var candidates = new List<(string FilePath, string ConvId, DateTime LastWriteUtc)>();
                foreach (string subDir in Directory.GetDirectories(brainDir))
                {
                    string logPath = Path.Combine(subDir, ".system_generated", "logs", "transcript.jsonl");
                    if (File.Exists(logPath))
                    {
                        candidates.Add((logPath, Path.GetFileName(subDir), File.GetLastWriteTimeUtc(logPath)));
                    }
                }

                foreach (var item in candidates.OrderByDescending(c => c.LastWriteUtc).Take(limit * 3))
                {
                    if (IsInternalConversation(item.ConvId, item.FilePath))
                    {
                        continue;
                    }
                    CompletedResultItem? parsed = TryReadLatestTranscriptTurn(item.FilePath, null, "AGY", item.ConvId, null, false);
                    if (parsed != null)
                    {
                        _completedResults.Add(parsed);
                        if (_completedResults.Count >= limit)
                        {
                            break;
                        }
                    }
                }
            }
            catch
            {
                // Ignore missing brain directory on fresh install.
            }
        }

        public static CompletedResultItem? TryReadLatestTranscriptTurn(
            string? filePath,
            string? fallbackPrompt,
            string project,
            string conversationId,
            int? durationSec,
            bool isError)
        {
            if (string.IsNullOrWhiteSpace(filePath) || !File.Exists(filePath))
            {
                return null;
            }
            try
            {
                const int maxTailBytes = 256 * 1024;
                using FileStream fs = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
                if (fs.Length > maxTailBytes)
                {
                    fs.Seek(-maxTailBytes, SeekOrigin.End);
                }
                using StreamReader sr = new StreamReader(fs, Encoding.UTF8);
                string tail = sr.ReadToEnd();
                string[] lines = tail.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);

                string? foundReply = null;
                string? foundError = null;
                string? foundPrompt = null;

                for (int i = lines.Length - 1; i >= 0; i--)
                {
                    try
                    {
                        using JsonDocument doc = JsonDocument.Parse(lines[i]);
                        JsonElement root = doc.RootElement;
                        string type = GetJsonString(root, "type");
                        if (foundReply == null && type == "PLANNER_RESPONSE")
                        {
                            string content = GetJsonString(root, "content").Trim();
                            if (content.Length > 0)
                            {
                                foundReply = content;
                            }
                        }
                        else if (foundReply == null && foundError == null && type == "ERROR_MESSAGE")
                        {
                            string err = GetJsonString(root, "error");
                            if (string.IsNullOrEmpty(err))
                            {
                                err = GetJsonString(root, "user_message");
                            }
                            if (!string.IsNullOrWhiteSpace(err))
                            {
                                foundError = err.Trim();
                            }
                        }
                        else if (foundReply != null && type == "USER_INPUT")
                        {
                            string rawInput = CleanUserRequestTags(GetJsonString(root, "content"));
                            if (!string.IsNullOrWhiteSpace(rawInput))
                            {
                                foundPrompt = rawInput;
                                break;
                            }
                        }
                    }
                    catch
                    {
                        // Skip partial tail line.
                    }
                }

                string? finalReply = foundReply ?? (isError ? foundError : null);
                if (string.IsNullOrWhiteSpace(finalReply))
                {
                    return null;
                }
                string prompt = !string.IsNullOrWhiteSpace(foundPrompt)
                    ? foundPrompt
                    : CleanUserRequestTags(fallbackPrompt ?? string.Empty);

                return new CompletedResultItem
                {
                    Id = $"{conversationId}-{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}",
                    ConversationId = conversationId,
                    Project = project,
                    TimestampUtc = DateTime.UtcNow,
                    DurationSec = durationSec,
                    PromptText = StripMarkdown(string.IsNullOrWhiteSpace(prompt) ? "Chat" : prompt),
                    ReplyText = finalReply,
                    PreviewText = StripMarkdown(finalReply),
                    IsError = isError || (foundReply == null && foundError != null)
                };
            }
            catch
            {
                return null;
            }
        }

        private static string CleanUserRequestTags(string raw)
        {
            if (string.IsNullOrEmpty(raw))
            {
                return string.Empty;
            }
            int s = raw.IndexOf("<USER_REQUEST>", StringComparison.Ordinal);
            int e = raw.IndexOf("</USER_REQUEST>", StringComparison.Ordinal);
            if (s >= 0 && e > s)
            {
                int start = s + "<USER_REQUEST>".Length;
                return raw.Substring(start, e - start).Trim();
            }
            return raw.Trim();
        }

        public static string StripMarkdown(string raw)
        {
            if (string.IsNullOrWhiteSpace(raw))
            {
                return string.Empty;
            }
            string s = Regex.Replace(raw, @"\[([^\]]+)\]\([^)]+\)", "$1");
            foreach (string token in new[] { "**", "__", "`", "### ", "## ", "# ", "> " })
            {
                s = s.Replace(token, string.Empty);
            }
            s = Regex.Replace(s, @"\s+", " ");
            return s.Trim();
        }

        private static string ExtractProjectName(JsonElement payload)
        {
            if (payload.TryGetProperty("workspacePaths", out JsonElement wsArr) &&
                wsArr.ValueKind == JsonValueKind.Array)
            {
                foreach (JsonElement item in wsArr.EnumerateArray())
                {
                    if (item.ValueKind == JsonValueKind.String)
                    {
                        string? p = item.GetString();
                        if (!string.IsNullOrWhiteSpace(p))
                        {
                            return Path.GetFileName(p.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar));
                        }
                    }
                }
            }
            string cwd = GetJsonString(payload, "cwd");
            if (!string.IsNullOrWhiteSpace(cwd))
            {
                return Path.GetFileName(cwd.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar));
            }
            return "AGY";
        }

        private static string ExtractToolDetail(JsonElement payload)
        {
            if (!payload.TryGetProperty("toolCall", out JsonElement toolCall) ||
                toolCall.ValueKind != JsonValueKind.Object)
            {
                return Localization.Tr("正在处理", "Working", "処理中");
            }
            string name = GetJsonString(toolCall, "name");
            JsonElement args = toolCall.TryGetProperty("args", out JsonElement a) ? a : default;

            return name switch
            {
                "read_file" => FormatFileAction(Localization.Tr("读", "Read", "読込"), args),
                "edit_file" or "write_file" => FormatFileAction(Localization.Tr("改", "Edit", "編集"), args),
                "run_command" => FormatTextAction(Localization.Tr("跑", "Run", "実行"), args, "CommandLine"),
                "search_web" => FormatTextAction(Localization.Tr("搜", "Search", "検索"), args, "query"),
                _ => Truncate(string.IsNullOrEmpty(name) ? "tool" : name, 16)
            };
        }

        private static string FormatFileAction(string verb, JsonElement args)
        {
            if (args.ValueKind == JsonValueKind.Object)
            {
                string path = GetJsonString(args, "Path");
                if (!string.IsNullOrWhiteSpace(path))
                {
                    return $"{verb} {Path.GetFileName(path)}";
                }
            }
            return verb;
        }

        private static string FormatTextAction(string verb, JsonElement args, string key)
        {
            if (args.ValueKind == JsonValueKind.Object)
            {
                string val = GetJsonString(args, key);
                if (!string.IsNullOrWhiteSpace(val))
                {
                    string firstLine = val.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? val;
                    return $"{verb} {Truncate(firstLine, 14)}";
                }
            }
            return verb;
        }

        private static string Truncate(string text, int maxLen)
        {
            string trimmed = text.Trim();
            return trimmed.Length <= maxLen ? trimmed : trimmed.Substring(0, maxLen - 1) + "…";
        }

        public static string GetJsonString(JsonElement obj, string prop)
        {
            if (obj.ValueKind == JsonValueKind.Object &&
                obj.TryGetProperty(prop, out JsonElement val) &&
                val.ValueKind == JsonValueKind.String)
            {
                return val.GetString() ?? string.Empty;
            }
            return string.Empty;
        }

        public static bool GetJsonBool(JsonElement obj, string prop, bool defaultValue)
        {
            if (obj.ValueKind == JsonValueKind.Object &&
                obj.TryGetProperty(prop, out JsonElement val))
            {
                if (val.ValueKind == JsonValueKind.True) return true;
                if (val.ValueKind == JsonValueKind.False) return false;
            }
            return defaultValue;
        }
    }
}
