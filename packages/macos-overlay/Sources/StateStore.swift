import Foundation

enum PetVisualState: String {
    case idle
    case runningRight
    case runningLeft
    case waving
    case review
    case running
    case waiting
    case jumping
    case failed

    var rowIndex: Int {
        switch self {
        case .idle: return 0
        case .runningRight: return 1
        case .runningLeft: return 2
        case .waving: return 3
        case .jumping: return 4
        case .failed: return 5
        case .waiting: return 6
        case .running: return 7
        case .review: return 8
        }
    }

    var fps: Double {
        switch self {
        case .idle: return 6
        case .runningRight, .runningLeft: return 10
        case .waving: return 6
        case .jumping: return 8
        case .failed: return 12
        case .waiting: return 6
        case .running: return 8
        case .review: return 6
        }
    }

    var priority: Int {
        switch self {
        case .failed: return 70
        case .waiting: return 60
        case .running: return 45
        case .review: return 35
        case .jumping: return 25
        case .waving: return 20
        case .runningRight, .runningLeft: return 15
        case .idle: return 10
        }
    }

    var displayLabel: String {
        switch self {
        case .idle: return L10n.tr("state.idle")
        case .runningRight, .runningLeft: return L10n.tr("state.walking")
        case .waving: return L10n.tr("state.waving")
        case .review: return L10n.tr("state.thinking")
        case .running: return L10n.tr("state.working")
        case .waiting: return L10n.tr("state.waiting")
        case .jumping: return L10n.tr("state.completed")
        case .failed: return L10n.tr("state.failed")
        }
    }
}

struct ActivityLogItem {
    let timestamp: Date
    let project: String
    let summary: String
    let isError: Bool
}

struct SessionEntry {
    let id: String
    var project: String
    var state: PetVisualState
    var baseSummary: String?
    var updatedAt: Date
    var turnStartedAt: Date?
    var completedDurationSec: Int?
    var expiresAt: Date?

    func formattedBubble(at now: Date) -> String? {
        guard let base = baseSummary, !base.isEmpty else { return nil }
        switch state {
        case .running, .review:
            if let started = turnStartedAt {
                let elapsed = Int(now.timeIntervalSince(started))
                if elapsed >= 2 {
                    return "\(base) · \(elapsed)s"
                }
            }
            return base
        case .jumping:
            if let dur = completedDurationSec, dur >= 2 {
                return L10n.fmt("state.doneWithDuration", ["dur": "\(dur)"])
            }
            return base
        case .failed:
            if let dur = completedDurationSec, dur >= 2 {
                return L10n.fmt("state.failedWithDuration", ["dur": "\(dur)"])
            }
            return base
        default:
            return base
        }
    }
}

struct ActiveOverlaySnapshot {
    let state: PetVisualState
    let bubble: String?
    let activeSessionCount: Int
    let unreadCount: Int
    let hasUnreadError: Bool
    let isSleeping: Bool

    init(
        state: PetVisualState,
        bubble: String?,
        activeSessionCount: Int,
        unreadCount: Int,
        hasUnreadError: Bool,
        isSleeping: Bool = false
    ) {
        self.state = state
        self.bubble = bubble
        self.activeSessionCount = activeSessionCount
        self.unreadCount = unreadCount
        self.hasUnreadError = hasUnreadError
        self.isSleeping = isSleeping
    }

    var isWorking: Bool {
        return state == .running || state == .review || state == .waiting
    }

    var statusDisplayLabel: String {
        return isSleeping ? L10n.tr("state.sleeping") : state.displayLabel
    }
}

final class StateStore {
    private var sessions: [String: SessionEntry] = [:]
    private var recentEvents: [ActivityLogItem] = []
    private var completedResults: [CompletedResultItem] = []
    private var manualOverride: (state: PetVisualState, bubble: String?, expiresAt: Date)?
    private var toastOverride: (state: PetVisualState, bubble: String, expiresAt: Date)?
    private var ambientAction: (state: PetVisualState, expiresAt: Date)?
    private var nextAmbientAt = Date().addingTimeInterval(3.5)
    private var unreadCompletedCount = 0
    private var unreadErrorCount = 0

    var sleepEnabled: Bool = true
    var sleepTimeoutSec: TimeInterval = 180.0
    private var lastActivityAt = Date()
    private var sleepPreviewUntil: Date?
    private var wasSleepingLastTick = false

    // Thread-safe synchronous hook injection & stop queues
    private let queueLock = NSLock()
    private var queuedFollowUps: [String: [String]] = [:]
    private var stopRequestedIds = Set<String>()
    private var stopAllRequested = false
    private var knownInternalConversationIds = Set<String>()
    private var knownUserConversationIds = Set<String>()

    private let defaults = UserDefaults.standard
    private static let completedCountKey = "todayCompletedCount"
    private static let completedDateKey = "todayCompletedDate"

    static var stateFileURL: URL {
        FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent(".petpet/state.json")
    }

    private(set) var language: String = PetLanguageSetting.system.rawValue
    var ambientEnabled: Bool = true
    var onChange: ((ActiveOverlaySnapshot) -> Void)?

    init() {
        loadPersistedState()
        completedResults = TranscriptReader.loadRecentBrainResults(limit: 10)
    }

    func setLanguage(_ rawLanguage: String) {
        let normalized = PetLanguageSetting.normalize(rawLanguage)
        language = normalized.rawValue
        L10n.shared.languageSetting = normalized
        savePersistedState()
        onChange?(snapshot())
    }

    private func loadPersistedState() {
        let url = Self.stateFileURL
        if let data = try? Data(contentsOf: url),
           let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
           let rawLang = obj["language"] as? String {
            let normalized = PetLanguageSetting.normalize(rawLang)
            language = normalized.rawValue
            L10n.shared.languageSetting = normalized
        } else {
            language = PetLanguageSetting.system.rawValue
            L10n.shared.languageSetting = .system
            savePersistedState()
        }
    }

    private func savePersistedState() {
        let fm = FileManager.default
        let url = Self.stateFileURL
        let dir = url.deletingLastPathComponent()
        try? fm.createDirectory(at: dir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])

        var payload: [String: Any] = [:]
        if let existingData = try? Data(contentsOf: url),
           let existingObj = try? JSONSerialization.jsonObject(with: existingData) as? [String: Any] {
            payload = existingObj
        }
        payload["language"] = language
        payload["updatedAtMs"] = Int64(Date().timeIntervalSince1970 * 1000)

        guard let jsonData = try? JSONSerialization.data(withJSONObject: payload, options: [.prettyPrinted, .sortedKeys]) else {
            return
        }
        var lineData = jsonData
        lineData.append(0x0A)
        let tmpURL = dir.appendingPathComponent("state.json.tmp.\(ProcessInfo.processInfo.processIdentifier)")
        do {
            try lineData.write(to: tmpURL, options: .atomic)
            try? fm.setAttributes([.posixPermissions: 0o600], ofItemAtPath: tmpURL.path)
            if fm.fileExists(atPath: url.path) {
                _ = try fm.replaceItemAt(url, withItemAt: tmpURL)
            } else {
                try fm.moveItem(at: tmpURL, to: url)
            }
        } catch {
            try? fm.removeItem(at: tmpURL)
        }
    }

    private static func todayKeyString() -> String {
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: Date())
    }

    var todayCompletedCount: Int {
        let today = Self.todayKeyString()
        if defaults.string(forKey: Self.completedDateKey) != today {
            defaults.set(today, forKey: Self.completedDateKey)
            defaults.set(0, forKey: Self.completedCountKey)
            return 0
        }
        return defaults.integer(forKey: Self.completedCountKey)
    }

    private func incrementCompletedCount() {
        let next = todayCompletedCount + 1
        defaults.set(Self.todayKeyString(), forKey: Self.completedDateKey)
        defaults.set(next, forKey: Self.completedCountKey)
    }

    // MARK: - Bidirectional Hook Queues

    func enqueueFollowUp(text: String, conversationId: String?) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        lastActivityAt = Date()
        sleepPreviewUntil = nil
        let key = (conversationId?.isEmpty == false && !(conversationId!.hasPrefix("pending-"))) ? conversationId! : "*"
        queueLock.lock()
        queuedFollowUps[key, default: []].append(trimmed)
        queueLock.unlock()
    }

    func requestStop(conversationId: String?) {
        queueLock.lock()
        if let cid = conversationId, !cid.isEmpty, !cid.hasPrefix("pending-") {
            stopRequestedIds.insert(cid)
        } else {
            stopAllRequested = true
        }
        queueLock.unlock()
    }

    private func isInternalAgent(convId: String, transcriptPath: String?) -> Bool {
        queueLock.lock()
        let isKnownInternal = knownInternalConversationIds.contains(convId)
        let isKnownUser = knownUserConversationIds.contains(convId)
        queueLock.unlock()

        if isKnownInternal { return true }
        if isKnownUser { return false }

        let resolvedPath: String?
        if let tp = transcriptPath, !tp.isEmpty {
            resolvedPath = tp
        } else if !convId.isEmpty && convId != "default" && !convId.hasPrefix("pending-") {
            resolvedPath = FileManager.default.homeDirectoryForCurrentUser
                .appendingPathComponent(".gemini/antigravity/brain/\(convId)/.system_generated/logs/transcript.jsonl")
                .path
        } else {
            resolvedPath = nil
        }

        if TranscriptReader.isInternalAgentConversation(transcriptPath: resolvedPath) {
            queueLock.lock()
            knownInternalConversationIds.insert(convId)
            queueLock.unlock()
            return true
        }
        return false
    }

    func consumeHookReply(for payload: [String: Any]) -> String {
        let event = (payload["hookEventName"] as? String) ?? ""
        let convId = (payload["conversationId"] as? String) ?? ""
        if !convId.isEmpty && isInternalAgent(convId: convId, transcriptPath: payload["transcriptPath"] as? String) {
            return "{}"
        }

        queueLock.lock()
        defer { queueLock.unlock() }

        let wantsStop = stopAllRequested || (!convId.isEmpty && stopRequestedIds.contains(convId))
        if wantsStop {
            if event == "PreInvocation" || event == "PostInvocation" {
                stopAllRequested = false
                if !convId.isEmpty { stopRequestedIds.remove(convId) }
                let resp: [String: Any] = [
                    "terminationBehavior": "terminate",
                    "injectSteps": [
                        ["errorMessage": ["userMessage": L10n.tr("state.pausedViaPetPet")]],
                    ],
                ]
                return encodeJSON(resp)
            }
            if event == "Stop" {
                stopAllRequested = false
                if !convId.isEmpty { stopRequestedIds.remove(convId) }
                return "{}"
            }
        }

        if event == "PreInvocation" || event == "PostInvocation" || event == "Stop" {
            var msgs: [String] = []
            if !convId.isEmpty, let specific = queuedFollowUps.removeValue(forKey: convId) {
                msgs.append(contentsOf: specific)
            }
            if let wildcard = queuedFollowUps.removeValue(forKey: "*") {
                msgs.append(contentsOf: wildcard)
            }
            guard !msgs.isEmpty else { return "{}" }

            let joined = msgs.joined(separator: "\n")
            if event == "PreInvocation" || event == "PostInvocation" {
                let resp: [String: Any] = [
                    "injectSteps": [
                        ["userMessage": joined],
                    ],
                ]
                return encodeJSON(resp)
            }
            if event == "Stop" {
                let contActive = (payload["continuationActive"] as? Bool) ?? false
                if !contActive {
                    let resp: [String: Any] = [
                        "decision": "continue",
                        "reason": L10n.fmt("state.followUpViaPetPet", ["text": joined]),
                    ]
                    return encodeJSON(resp)
                }
            }
        }

        return "{}"
    }

    private func encodeJSON(_ obj: [String: Any]) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: obj),
              let str = String(data: data, encoding: .utf8) else {
            return "{}"
        }
        return str
    }

    // MARK: - Snapshot & Session Management

    private func shouldSleep(at now: Date, hasActiveSessions: Bool) -> Bool {
        if let until = sleepPreviewUntil, until > now, !hasActiveSessions, manualOverride == nil, toastOverride == nil {
            return true
        }
        return sleepEnabled
            && !hasActiveSessions
            && manualOverride == nil
            && toastOverride == nil
            && now.timeIntervalSince(lastActivityAt) >= sleepTimeoutSec
    }

    func recordUserInteraction() {
        let now = Date()
        lastActivityAt = now
        sleepPreviewUntil = nil
        if wasSleepingLastTick {
            wasSleepingLastTick = false
            nextAmbientAt = now.addingTimeInterval(6.0)
            onChange?(snapshot())
        }
    }

    func triggerSleepPreview(duration: TimeInterval = 45.0) {
        manualOverride = nil
        toastOverride = nil
        ambientAction = nil
        sleepPreviewUntil = Date().addingTimeInterval(duration)
        wasSleepingLastTick = true
        onChange?(snapshot())
    }

    func triggerPettedReaction() {
        recordUserInteraction()
    }

    func snapshot() -> ActiveOverlaySnapshot {
        let now = Date()
        if let toast = toastOverride, toast.expiresAt > now {
            return ActiveOverlaySnapshot(
                state: toast.state,
                bubble: toast.bubble,
                activeSessionCount: recentBusySessions(at: now).count,
                unreadCount: unreadCompletedCount + unreadErrorCount,
                hasUnreadError: unreadErrorCount > 0
            )
        }
        if let manual = manualOverride, manual.expiresAt > now {
            return ActiveOverlaySnapshot(
                state: manual.state,
                bubble: manual.bubble,
                activeSessionCount: max(1, recentBusySessions(at: now).count),
                unreadCount: unreadCompletedCount + unreadErrorCount,
                hasUnreadError: unreadErrorCount > 0
            )
        }

        let activeSessions = sessions.values.filter { $0.state != .idle }
        if activeSessions.isEmpty {
            let sleeping = shouldSleep(at: now, hasActiveSessions: false)
            if sleeping {
                return ActiveOverlaySnapshot(
                    state: .idle,
                    bubble: nil,
                    activeSessionCount: 0,
                    unreadCount: unreadCompletedCount + unreadErrorCount,
                    hasUnreadError: unreadErrorCount > 0,
                    isSleeping: true
                )
            }
            if ambientEnabled, let ambient = ambientAction, ambient.expiresAt > now {
                return ActiveOverlaySnapshot(
                    state: ambient.state,
                    bubble: nil,
                    activeSessionCount: 0,
                    unreadCount: unreadCompletedCount + unreadErrorCount,
                    hasUnreadError: unreadErrorCount > 0
                )
            }
            return ActiveOverlaySnapshot(
                state: .idle,
                bubble: nil,
                activeSessionCount: 0,
                unreadCount: unreadCompletedCount + unreadErrorCount,
                hasUnreadError: unreadErrorCount > 0
            )
        }

        guard let winner = activeSessions.max(by: { lhs, rhs in
            if lhs.state.priority != rhs.state.priority {
                return lhs.state.priority < rhs.state.priority
            }
            return lhs.updatedAt < rhs.updatedAt
        }) else {
            return ActiveOverlaySnapshot(
                state: .idle,
                bubble: nil,
                activeSessionCount: 0,
                unreadCount: unreadCompletedCount + unreadErrorCount,
                hasUnreadError: unreadErrorCount > 0
            )
        }

        let busyCount = recentBusySessions(at: now).count
        return ActiveOverlaySnapshot(
            state: winner.state,
            bubble: winner.formattedBubble(at: now),
            activeSessionCount: busyCount,
            unreadCount: unreadCompletedCount + unreadErrorCount,
            hasUnreadError: unreadErrorCount > 0
        )
    }

    private func recentBusySessions(at now: Date) -> [SessionEntry] {
        return sessions.values.filter { entry in
            !entry.id.hasPrefix("pending-")
                && (entry.state == .running || entry.state == .review || entry.state == .waiting)
                && now.timeIntervalSince(entry.updatedAt) <= 90.0
        }
    }

    func activeSessionsList() -> [SessionEntry] {
        return sessions.values
            .filter { $0.state != .idle }
            .sorted { lhs, rhs in
                if lhs.state.priority != rhs.state.priority {
                    return lhs.state.priority > rhs.state.priority
                }
                return lhs.updatedAt > rhs.updatedAt
            }
    }

    func recentActivityList(limit: Int = 4) -> [ActivityLogItem] {
        return Array(recentEvents.prefix(limit))
    }

    func completedResultsList() -> [CompletedResultItem] {
        return completedResults
    }

    func reconcileRemoteConversations(_ remoteList: [RemoteConversationSummary]) {
        guard !remoteList.isEmpty else { return }
        queueLock.lock()
        for r in remoteList {
            knownUserConversationIds.insert(r.id)
            knownInternalConversationIds.remove(r.id)
        }
        queueLock.unlock()

        let byId = Dictionary(uniqueKeysWithValues: remoteList.map { ($0.id, $0) })
        let now = Date()
        var dirty = false

        for (cid, var entry) in sessions {
            guard !cid.hasPrefix("pending-") else { continue }
            guard entry.state == .running || entry.state == .review || entry.state == .waiting else { continue }
            guard now.timeIntervalSince(entry.updatedAt) > 6.0 else { continue }
            guard let remote = byId[cid], remote.runState == "RUN_STATE_IDLE" else { continue }

            let dur = entry.turnStartedAt.map { max(0, Int(now.timeIntervalSince($0))) }
            entry.state = .idle
            entry.baseSummary = nil
            entry.turnStartedAt = nil
            entry.expiresAt = nil
            entry.updatedAt = now
            sessions[cid] = entry
            dirty = true

            if !completedResults.contains(where: { $0.conversationId == cid && abs(now.timeIntervalSince($0.timestamp)) < 30.0 }) {
                let transcriptURL = FileManager.default.homeDirectoryForCurrentUser
                    .appendingPathComponent(".gemini/antigravity/brain/\(cid)/.system_generated/logs/transcript.jsonl")
                if let parsed = TranscriptReader.readLatestTurn(
                    fromPath: transcriptURL.path,
                    fallbackPrompt: remote.title,
                    project: remote.projectId.isEmpty ? entry.project : remote.projectId,
                    conversationId: cid,
                    durationSec: dur,
                    isError: false
                ) {
                    completedResults.removeAll { $0.conversationId == parsed.conversationId && $0.replyText == parsed.replyText }
                    completedResults.insert(parsed, at: 0)
                    if completedResults.count > 10 {
                        completedResults.removeLast(completedResults.count - 10)
                    }
                }
            }
        }

        for i in completedResults.indices {
            let item = completedResults[i]
            guard let remote = byId[item.conversationId] else { continue }
            let betterTitle = (L10n.isDefaultConversationTitle(item.promptText) && !remote.title.isEmpty) ? remote.title : item.promptText
            let betterProject = (item.project == "AGY" && !remote.projectId.isEmpty && remote.projectId != "outside-of-project")
                ? remote.projectId
                : item.project
            if betterTitle != item.promptText || betterProject != item.project {
                completedResults[i] = CompletedResultItem(
                    id: item.id,
                    conversationId: item.conversationId,
                    project: betterProject,
                    timestamp: item.timestamp,
                    durationSec: item.durationSec,
                    promptText: betterTitle,
                    replyText: item.replyText,
                    previewText: item.previewText,
                    isError: item.isError,
                    transcriptPath: item.transcriptPath
                )
                dirty = true
            }
        }

        if dirty {
            onChange?(snapshot())
        }
    }

    func registerLocalSubmittedTurn(conversationId: String, replacingPendingId: String? = nil, prompt: String) {
        manualOverride = nil
        ambientAction = nil
        toastOverride = nil
        let now = Date()
        lastActivityAt = now
        sleepPreviewUntil = nil

        if let old = replacingPendingId, old != conversationId {
            sessions.removeValue(forKey: old)
        }
        // Clean stale pending entries
        for key in sessions.keys where key.hasPrefix("pending-") && key != conversationId {
            sessions.removeValue(forKey: key)
        }

        sessions[conversationId] = SessionEntry(
            id: conversationId,
            project: "AGY",
            state: .review,
            baseSummary: L10n.tr("state.thinking"),
            updatedAt: now,
            turnStartedAt: now
        )
        recordActivity(project: "AGY", summary: truncate(prompt, limit: 18), isError: false)
        onChange?(snapshot())
    }

    func clearSession(id: String) {
        if var entry = sessions[id] {
            entry.state = .idle
            entry.baseSummary = nil
            entry.turnStartedAt = nil
            entry.expiresAt = nil
            sessions[id] = entry
            onChange?(snapshot())
        }
    }

    func clearAllActiveSessions() {
        for id in sessions.keys {
            sessions[id]?.state = .idle
            sessions[id]?.baseSummary = nil
            sessions[id]?.turnStartedAt = nil
            sessions[id]?.expiresAt = nil
        }
        manualOverride = nil
        onChange?(snapshot())
    }

    func markNotificationsRead() {
        if unreadCompletedCount > 0 || unreadErrorCount > 0 {
            unreadCompletedCount = 0
            unreadErrorCount = 0
            onChange?(snapshot())
        }
    }

    func showToast(bubble: String, state: PetVisualState = .waving, duration: TimeInterval = 2.4) {
        toastOverride = (state: state, bubble: bubble, expiresAt: Date().addingTimeInterval(duration))
        onChange?(snapshot())
    }

    func handleHookPayload(_ payload: [String: Any]) {
        manualOverride = nil
        ambientAction = nil

        let convId = (payload["conversationId"] as? String) ?? "default"
        let event = (payload["hookEventName"] as? String) ?? ""
        let transcriptPath = payload["transcriptPath"] as? String
        if isInternalAgent(convId: convId, transcriptPath: transcriptPath) {
            if sessions.removeValue(forKey: convId) != nil {
                onChange?(snapshot())
            }
            return
        }
        let project = extractProjectName(payload)
        let now = Date()
        lastActivityAt = now
        sleepPreviewUntil = nil

        // Replace any pending placeholder once real conversation hook arrives
        for key in sessions.keys where key.hasPrefix("pending-") {
            sessions.removeValue(forKey: key)
        }

        var entry = sessions[convId] ?? SessionEntry(
            id: convId,
            project: project,
            state: .idle,
            baseSummary: nil,
            updatedAt: now
        )
        if project != "AGY" {
            entry.project = project
        }
        entry.updatedAt = now
        entry.completedDurationSec = nil

        switch event {
        case "SessionStart":
            entry.state = .waving
            entry.baseSummary = L10n.tr("state.sessionConnected")
            entry.turnStartedAt = nil
            entry.expiresAt = now.addingTimeInterval(2.5)
            recordActivity(project: entry.project, summary: L10n.tr("state.sessionConnectedShort"), isError: false)

        case "PreInvocation":
            if entry.turnStartedAt == nil {
                entry.turnStartedAt = now
            }
            entry.state = .review
            entry.baseSummary = L10n.tr("state.thinking")
            entry.expiresAt = nil

        case "PostToolUse":
            if entry.turnStartedAt == nil {
                entry.turnStartedAt = now
            }
            let errText = (payload["error"] as? String) ?? ""
            let toolCall = payload["toolCall"] as? [String: Any]
            let detail = extractToolDetail(toolCall: toolCall)
            if !errText.isEmpty {
                entry.state = .failed
                entry.baseSummary = L10n.fmt("state.toolFailed", ["detail": detail])
                entry.expiresAt = now.addingTimeInterval(4.5)
                unreadErrorCount += 1
                recordActivity(project: entry.project, summary: L10n.fmt("state.toolFailedShort", ["detail": detail]), isError: true)
            } else {
                entry.state = .running
                entry.baseSummary = detail
                entry.expiresAt = nil
                recordActivity(project: entry.project, summary: detail, isError: false)
            }

        case "PostInvocation":
            if entry.state != .failed && entry.state != .waiting {
                if entry.turnStartedAt == nil {
                    entry.turnStartedAt = now
                }
                entry.state = .running
                entry.baseSummary = L10n.tr("state.organizingResult")
                entry.expiresAt = nil
            }

        case "Stop":
            let fullyIdle = (payload["fullyIdle"] as? Bool) ?? true
            let reason = (payload["terminationReason"] as? String) ?? "NO_TOOL_CALL"
            let errText = (payload["error"] as? String) ?? ""
            let lastInput = payload["lastUserInput"] as? String
            let isErr = (reason == "ERROR" || !errText.isEmpty)
            let isGenuineCompletion = !isErr
                && fullyIdle
                && reason != "USER_CANCELED"
                && reason != "TERMINAL_CUSTOM_HOOK"
                && reason != "TERMINAL_STEP_TYPE"
                && reason != "INJECTED_RESPONSE"
                && reason != "MAX_INVOCATIONS"
                && reason != "MAX_FORCED_INVOCATIONS"
                && reason != "MAX_TOKEN_BUDGET_EXCEEDED"

            let dur = entry.turnStartedAt.map { max(0, Int(now.timeIntervalSince($0))) }

            if isErr {
                entry.turnStartedAt = nil
                entry.completedDurationSec = dur
                entry.state = .failed
                entry.baseSummary = L10n.tr("state.taskError")
                entry.expiresAt = now.addingTimeInterval(6.0)
                unreadErrorCount += 1
                recordActivity(
                    project: entry.project,
                    summary: dur.map { L10n.fmt("state.taskErrorWithDur", ["dur": "\($0)"]) } ?? L10n.tr("state.taskError"),
                    isError: true
                )
            } else if reason == "USER_CANCELED" || reason == "TERMINAL_CUSTOM_HOOK" {
                entry.turnStartedAt = nil
                entry.completedDurationSec = nil
                entry.state = .idle
                entry.baseSummary = nil
                entry.expiresAt = nil
                recordActivity(project: entry.project, summary: L10n.tr("state.paused"), isError: false)
            } else if !fullyIdle {
                entry.turnStartedAt = entry.turnStartedAt ?? now
                entry.completedDurationSec = nil
                entry.state = .running
                entry.baseSummary = L10n.tr("state.bgRunning")
                entry.expiresAt = nil
            } else if reason == "TERMINAL_STEP_TYPE" || reason == "INJECTED_RESPONSE" {
                entry.turnStartedAt = nil
                entry.completedDurationSec = nil
                entry.state = .idle
                entry.baseSummary = nil
                entry.expiresAt = nil
            } else if reason == "MAX_INVOCATIONS" || reason == "MAX_FORCED_INVOCATIONS" || reason == "MAX_TOKEN_BUDGET_EXCEEDED" {
                entry.turnStartedAt = nil
                entry.completedDurationSec = nil
                entry.state = .waiting
                entry.baseSummary = L10n.tr("state.waitingContinue")
                entry.expiresAt = now.addingTimeInterval(6.0)
                recordActivity(project: entry.project, summary: L10n.tr("state.waitingContinue"), isError: false)
            } else {
                entry.turnStartedAt = nil
                entry.completedDurationSec = dur
                entry.state = .jumping
                entry.baseSummary = L10n.tr("state.taskCompleted")
                entry.expiresAt = now.addingTimeInterval(3.8)
                unreadCompletedCount += 1
                incrementCompletedCount()
                recordActivity(
                    project: entry.project,
                    summary: dur.map { L10n.fmt("state.completedShortWithDur", ["dur": "\($0)"]) } ?? L10n.tr("state.completedShort"),
                    isError: false
                )
            }

            if isErr || isGenuineCompletion {
                var parsedResult: CompletedResultItem?
                if let tp = transcriptPath, !tp.isEmpty {
                    parsedResult = TranscriptReader.readLatestTurn(
                        fromPath: tp,
                        fallbackPrompt: lastInput,
                        project: entry.project,
                        conversationId: convId,
                        durationSec: dur,
                        isError: isErr
                    )
                }
                if parsedResult == nil {
                    let fallbackReply = isErr
                        ? (errText.isEmpty ? L10n.tr("state.fallbackErrorReply") : errText)
                        : (dur.map { L10n.fmt("state.fallbackDoneReplyWithDur", ["dur": "\($0)"]) } ?? L10n.tr("state.fallbackDoneReply"))
                    let cleanFallbackPrompt = TranscriptReader.stripMarkdownForPreview(
                        (lastInput?.isEmpty == false) ? lastInput! : L10n.tr("state.currentConversation")
                    )
                    parsedResult = CompletedResultItem(
                        id: "\(convId)-\(Int(now.timeIntervalSince1970))",
                        conversationId: convId,
                        project: entry.project,
                        timestamp: now,
                        durationSec: dur,
                        promptText: cleanFallbackPrompt,
                        replyText: fallbackReply,
                        previewText: TranscriptReader.stripMarkdownForPreview(fallbackReply),
                        isError: isErr,
                        transcriptPath: transcriptPath
                    )
                }
                if let item = parsedResult {
                    completedResults.removeAll { $0.conversationId == item.conversationId && $0.replyText == item.replyText }
                    completedResults.insert(item, at: 0)
                    if completedResults.count > 10 {
                        completedResults.removeLast(completedResults.count - 10)
                    }
                }
            }

        default:
            break
        }

        sessions[convId] = entry
        onChange?(snapshot())
    }

    func triggerManualPreview(state: PetVisualState, bubble: String?) {
        ambientAction = nil
        toastOverride = nil
        lastActivityAt = Date()
        sleepPreviewUntil = nil
        manualOverride = (state: state, bubble: bubble, expiresAt: Date().addingTimeInterval(6.0))
        onChange?(snapshot())
    }

    func tick() {
        let now = Date()
        var dirty = false

        if let until = sleepPreviewUntil, until <= now {
            sleepPreviewUntil = nil
            dirty = true
        }
        if let toast = toastOverride, toast.expiresAt <= now {
            toastOverride = nil
            dirty = true
        }
        if let manual = manualOverride, manual.expiresAt <= now {
            manualOverride = nil
            dirty = true
        }

        var hasActiveTimerBubble = false
        for (convId, var entry) in sessions {
            if let exp = entry.expiresAt, exp <= now {
                entry.state = .idle
                entry.baseSummary = nil
                entry.turnStartedAt = nil
                entry.completedDurationSec = nil
                entry.expiresAt = nil
                entry.updatedAt = now
                sessions[convId] = entry
                dirty = true
                continue
            }

            if (entry.state == .running || entry.state == .review), entry.turnStartedAt != nil {
                hasActiveTimerBubble = true
            }

            if entry.state != .idle && now.timeIntervalSince(entry.updatedAt) > 180.0 {
                entry.state = .idle
                entry.baseSummary = nil
                entry.turnStartedAt = nil
                sessions[convId] = entry
                dirty = true
            }
        }

        let hasBusySession = sessions.values.contains { $0.state != .idle }
        let sleepingNow = shouldSleep(at: now, hasActiveSessions: hasBusySession)
        if sleepingNow != wasSleepingLastTick {
            wasSleepingLastTick = sleepingNow
            if sleepingNow {
                ambientAction = nil
            }
            dirty = true
        }

        if !hasBusySession && manualOverride == nil && toastOverride == nil {
            if sleepingNow {
                if ambientAction != nil {
                    ambientAction = nil
                    dirty = true
                }
            } else if let ambient = ambientAction, ambient.expiresAt <= now {
                ambientAction = nil
                nextAmbientAt = now.addingTimeInterval(Double.random(in: 5.5...10.0))
                dirty = true
            } else if ambientEnabled && ambientAction == nil && now >= nextAmbientAt {
                let choices: [(PetVisualState, TimeInterval)] = [
                    (.waving, 2.0),
                    (.jumping, 1.3),
                    (.runningRight, 1.6),
                    (.runningLeft, 1.6),
                ]
                if let pick = choices.randomElement() {
                    ambientAction = (state: pick.0, expiresAt: now.addingTimeInterval(pick.1))
                    dirty = true
                }
            } else if !ambientEnabled && ambientAction != nil {
                ambientAction = nil
                dirty = true
            }
        }

        if dirty || hasActiveTimerBubble {
            onChange?(snapshot())
        }
    }

    private func recordActivity(project: String, summary: String, isError: Bool) {
        recentEvents.insert(ActivityLogItem(timestamp: Date(), project: project, summary: summary, isError: isError), at: 0)
        if recentEvents.count > 12 {
            recentEvents.removeLast(recentEvents.count - 12)
        }
    }

    private func extractProjectName(_ payload: [String: Any]) -> String {
        if let paths = payload["workspacePaths"] as? [String], let first = paths.first, !first.isEmpty {
            let name = URL(fileURLWithPath: first).lastPathComponent
            if !name.isEmpty { return name }
        }
        if let cwd = payload["cwd"] as? String, !cwd.isEmpty {
            let name = URL(fileURLWithPath: cwd).lastPathComponent
            if !name.isEmpty { return name }
        }
        return "AGY"
    }

    private func extractToolDetail(toolCall: [String: Any]?) -> String {
        guard let toolCall = toolCall, let name = toolCall["name"] as? String else {
            return L10n.tr("tool.processing")
        }
        let args = toolCall["args"] as? [String: Any]

        switch name {
        case "read_file":
            if let p = args?["Path"] as? String, !p.isEmpty {
                return L10n.fmt("tool.readFile", ["file": URL(fileURLWithPath: p).lastPathComponent])
            }
            return L10n.tr("tool.readingFiles")
        case "edit_file", "write_file":
            if let p = args?["Path"] as? String, !p.isEmpty {
                return L10n.fmt("tool.editFile", ["file": URL(fileURLWithPath: p).lastPathComponent])
            }
            return L10n.tr("tool.editingCode")
        case "run_command":
            if let cmd = args?["CommandLine"] as? String, !cmd.isEmpty {
                let firstLine = cmd.split(separator: "\n").first.map(String.init) ?? cmd
                return L10n.fmt("tool.runCmd", ["cmd": truncate(firstLine, limit: 14)])
            }
            return L10n.tr("tool.runningCmd")
        case "search_web":
            if let q = args?["query"] as? String, !q.isEmpty {
                return L10n.fmt("tool.searchWeb", ["query": truncate(q, limit: 12)])
            }
            return L10n.tr("tool.searchingWeb")
        case "invoke_subagent":
            if let role = args?["Role"] as? String, !role.isEmpty {
                return L10n.fmt("tool.subagentRole", ["role": truncate(role, limit: 10)])
            }
            return L10n.tr("tool.subagentWorking")
        default:
            if name.hasPrefix("mcp_agy-fast_") {
                if let summary = args?["toolSummary"] as? String, !summary.isEmpty {
                    return truncate(summary, limit: 14)
                }
                return L10n.tr("tool.runningTool")
            }
            if name.hasPrefix("mcp_") {
                return L10n.tr("tool.callingMcp")
            }
            return truncate(name, limit: 14)
        }
    }

    private func truncate(_ s: String, limit: Int) -> String {
        let trimmed = s.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.count <= limit { return trimmed }
        return String(trimmed.prefix(limit - 1)) + "…"
    }
}
