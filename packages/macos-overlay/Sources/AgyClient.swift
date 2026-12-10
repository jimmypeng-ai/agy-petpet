import Darwin
import Foundation

struct RemoteConversationSummary {
    let id: String
    let title: String
    let projectId: String
    let runState: String
    let updatedAt: Date?
}

enum AgyConnectionState: Equatable {
    case disconnected
    case connected(address: String)
}

enum AgyClientError: LocalizedError {
    case notConnected
    case invalidEndpoint
    case httpError(Int, String)
    case emptyResponse

    var errorDescription: String? {
        switch self {
        case .notConnected:
            return L10n.tr("err.agyNotConnected")
        case .invalidEndpoint:
            return L10n.tr("err.agyInvalidEndpoint")
        case let .httpError(code, body):
            return L10n.fmt("err.agyHttpError", ["code": "\(code)", "body": body])
        case .emptyResponse:
            return L10n.tr("err.agyEmptyResponse")
        }
    }
}

private final class LoopbackURLSessionDelegate: NSObject, URLSessionTaskDelegate {
    func urlSession(
        _ session: URLSession,
        task: URLSessionTask,
        willPerformHTTPRedirection response: HTTPURLResponse,
        newRequest request: URLRequest,
        completionHandler: @escaping (URLRequest?) -> Void
    ) {
        completionHandler(nil)
    }
}

final class AgyClient {
    static let petpetDir: URL = FileManager.default.homeDirectoryForCurrentUser
        .appendingPathComponent(".petpet", isDirectory: true)
    static let endpointFileURL: URL = petpetDir.appendingPathComponent("agy-endpoint.json")
    static let sidecarSockPath: String = petpetDir.appendingPathComponent("sidecar.sock").path

    private let lock = NSLock()
    private var address: String?
    private var csrfToken: String?
    private var projectId: String?

    private let redirectDelegate = LoopbackURLSessionDelegate()
    private lazy var session: URLSession = {
        let cfg = URLSessionConfiguration.ephemeral
        cfg.requestCachePolicy = .reloadIgnoringLocalCacheData
        return URLSession(configuration: cfg, delegate: redirectDelegate, delegateQueue: nil)
    }()

    private(set) var connectionState: AgyConnectionState = .disconnected
    private(set) var recentConversations: [RemoteConversationSummary] = []
    private(set) var knownProjectIds: [String] = []

    var onStateChanged: (() -> Void)?
    var onConversationsSynced: (([RemoteConversationSummary]) -> Void)?

    init() {
        let env = ProcessInfo.processInfo.environment
        if let cleanAddr = Self.cleanLoopbackAddress(env["ANTIGRAVITY_LS_ADDRESS"]),
           let t = env["ANTIGRAVITY_CSRF_TOKEN"], !t.isEmpty {
            self.address = cleanAddr
            self.csrfToken = t
            self.projectId = env["ANTIGRAVITY_PROJECT_ID"]
        } else {
            _ = loadEndpointFromDisk()
        }
    }

    var isConnected: Bool {
        lock.lock()
        defer { lock.unlock() }
        guard let a = address, !a.isEmpty, let t = csrfToken, !t.isEmpty else {
            return false
        }
        return true
    }

    var isVerifiedLive: Bool {
        if case .connected = connectionState { return true }
        return false
    }

    var currentProjectId: String? {
        lock.lock()
        defer { lock.unlock() }
        return projectId
    }

    static func cleanLoopbackAddress(_ raw: String?) -> String? {
        guard let raw = raw else { return nil }
        var s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.lowercased().hasPrefix("http://") {
            s = String(s.dropFirst("http://".count))
        }
        if s.contains("://") || s.contains("/") || s.contains("?") || s.contains("#") || s.contains("@") || s.contains("\\") {
            return nil
        }
        let parts = s.split(separator: ":", omittingEmptySubsequences: false)
        guard parts.count == 2 else { return nil }
        let host = String(parts[0])
        guard host == "localhost" || host == "127.0.0.1" else { return nil }
        guard let port = Int(parts[1]), port >= 1, port <= 65535 else { return nil }
        return "\(host):\(port)"
    }

    func updateEndpoint(address rawAddress: String?, csrfToken rawToken: String?, projectId rawProjectId: String?, persist: Bool = true) {
        let cleaned = Self.cleanLoopbackAddress(rawAddress)
        var changed = false

        lock.lock()
        if let addr = cleaned, let tok = rawToken, !tok.isEmpty {
            if self.address != addr || self.csrfToken != tok {
                self.address = addr
                self.csrfToken = tok
                changed = true
            }
        }
        if let proj = rawProjectId, !proj.isEmpty, self.projectId != proj {
            self.projectId = proj
            changed = true
        }
        let snapAddr = self.address
        let snapTok = self.csrfToken
        let snapProj = self.projectId
        lock.unlock()

        if persist, let addr = snapAddr, let tok = snapTok {
            saveEndpointToDisk(address: addr, csrfToken: tok, projectId: snapProj)
        }
        if changed {
            probeAndSync(allowDiskRetry: false)
        }
    }

    @discardableResult
    func reloadFromDiskIfChanged() -> Bool {
        return loadEndpointFromDisk()
    }

    @discardableResult
    private func loadEndpointFromDisk() -> Bool {
        guard let data = try? Data(contentsOf: Self.endpointFileURL),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let cleanAddr = Self.cleanLoopbackAddress(obj["address"] as? String),
              let tok = obj["csrfToken"] as? String, !tok.isEmpty else {
            return false
        }
        let proj = obj["projectId"] as? String

        lock.lock()
        let changed = (self.address != cleanAddr || self.csrfToken != tok || (proj != nil && !proj!.isEmpty && self.projectId != proj))
        self.address = cleanAddr
        self.csrfToken = tok
        if let p = proj, !p.isEmpty {
            self.projectId = p
        }
        lock.unlock()
        return changed
    }

    private func saveEndpointToDisk(address: String, csrfToken: String, projectId: String?) {
        let fm = FileManager.default
        let dirPath = Self.petpetDir.path
        try? fm.createDirectory(atPath: dirPath, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        var payload: [String: Any] = [
            "address": address,
            "csrfToken": csrfToken,
            "updatedAtMs": Int64(Date().timeIntervalSince1970 * 1000),
        ]
        if let proj = projectId, !proj.isEmpty {
            payload["projectId"] = proj
        }
        guard let data = try? JSONSerialization.data(withJSONObject: payload) else { return }
        var lineData = data
        lineData.append(0x0A)
        let tmpURL = Self.petpetDir.appendingPathComponent("agy-endpoint.json.tmp.\(ProcessInfo.processInfo.processIdentifier)")
        do {
            try lineData.write(to: tmpURL)
            try fm.setAttributes([.posixPermissions: 0o600], ofItemAtPath: tmpURL.path)
            if fm.fileExists(atPath: Self.endpointFileURL.path) {
                _ = try fm.replaceItemAt(Self.endpointFileURL, withItemAt: tmpURL)
            } else {
                try fm.moveItem(at: tmpURL, to: Self.endpointFileURL)
            }
            try? fm.setAttributes([.posixPermissions: 0o600], ofItemAtPath: Self.endpointFileURL.path)
        } catch {
            try? fm.removeItem(at: tmpURL)
        }
    }

    func probeAndSync(allowDiskRetry: Bool = true, completion: ((Bool) -> Void)? = nil) {
        lock.lock()
        var addr = address
        var tok = csrfToken
        lock.unlock()

        if addr == nil || tok == nil {
            _ = loadEndpointFromDisk()
            lock.lock()
            addr = address
            tok = csrfToken
            lock.unlock()
        }

        guard let curAddr = addr, let curTok = tok,
              let url = URL(string: "http://\(curAddr)/product.v1.ConversationService/ListConversations") else {
            DispatchQueue.main.async { [weak self] in
                guard let self = self else { return }
                let changed = (self.connectionState != .disconnected)
                self.connectionState = .disconnected
                if changed { self.onStateChanged?() }
                completion?(false)
            }
            return
        }

        var req = URLRequest(url: url, timeoutInterval: 3.0)
        req.httpMethod = "POST"
        req.httpBody = Data("{\"pageSize\":25,\"includeArchived\":false}".utf8)
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("1", forHTTPHeaderField: "Connect-Protocol-Version")
        req.setValue(curTok, forHTTPHeaderField: "x-antigravity-csrf-token")

        session.dataTask(with: req) { [weak self] data, response, err in
            guard let self = self else { return }
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            if err != nil || status < 200 || status >= 300 || data == nil {
                if allowDiskRetry && self.loadEndpointFromDisk() {
                    self.probeAndSync(allowDiskRetry: false, completion: completion)
                    return
                }
                DispatchQueue.main.async {
                    let changed = (self.connectionState != .disconnected)
                    self.connectionState = .disconnected
                    if changed { self.onStateChanged?() }
                    completion?(false)
                }
                return
            }

            let parsed = self.parseConversationsPayload(data!)
            DispatchQueue.main.async {
                let prevState = self.connectionState
                self.connectionState = .connected(address: curAddr)
                self.recentConversations = parsed.conversations
                self.knownProjectIds = parsed.projectIds
                self.onConversationsSynced?(parsed.conversations)
                if prevState != self.connectionState {
                    self.onStateChanged?()
                }
                completion?(true)
            }
        }.resume()
    }

    private func parseConversationsPayload(_ data: Data) -> (conversations: [RemoteConversationSummary], projectIds: [String]) {
        guard let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let list = json["conversations"] as? [[String: Any]] else {
            return ([], [])
        }
        var results: [RemoteConversationSummary] = []
        var projectSet: [String] = []
        var seenProjects = Set<String>()

        for item in list {
            guard let cid = item["id"] as? String, !cid.isEmpty else { continue }
            let annotations = item["annotations"] as? [String: Any]
            let state = item["state"] as? [String: Any]
            let metadata = item["metadata"] as? [String: Any]

            let fallbackTitle = L10n.tr("hover.defaultTitle")
            let rawTitle = (annotations?["title"] as? String) ?? (state?["summary"] as? String) ?? fallbackTitle
            let cleanTitle = TranscriptReader.stripMarkdownForPreview(rawTitle)
            let projId = (metadata?["projectId"] as? String) ?? ""
            let runState = (state?["runState"] as? String) ?? "RUN_STATE_IDLE"
            let updatedAt = Self.parseISO8601(state?["updateTime"] as? String)

            results.append(RemoteConversationSummary(
                id: cid,
                title: cleanTitle.isEmpty ? fallbackTitle : cleanTitle,
                projectId: projId,
                runState: runState,
                updatedAt: updatedAt
            ))

            if !projId.isEmpty && projId != "outside-of-project" && !seenProjects.contains(projId) {
                seenProjects.insert(projId)
                projectSet.append(projId)
            }
        }
        return (results, projectSet)
    }

    private static func parseISO8601(_ str: String?) -> Date? {
        guard let str = str, !str.isEmpty else { return nil }
        let f1 = ISO8601DateFormatter()
        f1.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let d = f1.date(from: str) { return d }
        let f2 = ISO8601DateFormatter()
        f2.formatOptions = [.withInternetDateTime]
        return f2.date(from: str)
    }

    func createConversation(
        prompt: String,
        title: String? = nil,
        projectId overrideProjectId: String? = nil,
        model: String = "flash",
        allowRetry: Bool = true,
        completion: @escaping (Result<String, Error>) -> Void
    ) {
        lock.lock()
        var addr = address
        var token = csrfToken
        let storedProj = projectId
        lock.unlock()

        if addr == nil || token == nil {
            _ = loadEndpointFromDisk()
            lock.lock()
            addr = address
            token = csrfToken
            lock.unlock()
        }

        guard let curAddr = addr, !curAddr.isEmpty, let curToken = token, !curToken.isEmpty else {
            DispatchQueue.main.async {
                completion(.failure(AgyClientError.notConnected))
            }
            return
        }

        guard let url = URL(string: "http://\(curAddr)/product.v1.ConversationService/CreateConversation") else {
            DispatchQueue.main.async {
                completion(.failure(AgyClientError.invalidEndpoint))
            }
            return
        }

        var bodyObj: [String: Any] = [
            "model": model,
            "prompt": [["text": prompt]],
        ]
        if let t = title?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty {
            bodyObj["title"] = String(t.prefix(80))
        }
        if let customProj = overrideProjectId, !customProj.isEmpty {
            bodyObj["projectId"] = customProj
        } else if let proj = storedProj, !proj.isEmpty {
            bodyObj["projectId"] = proj
        }

        guard let bodyData = try? JSONSerialization.data(withJSONObject: bodyObj) else {
            DispatchQueue.main.async {
                completion(.failure(AgyClientError.invalidEndpoint))
            }
            return
        }

        var req = URLRequest(url: url, timeoutInterval: 15)
        req.httpMethod = "POST"
        req.httpBody = bodyData
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("1", forHTTPHeaderField: "Connect-Protocol-Version")
        req.setValue(curToken, forHTTPHeaderField: "x-antigravity-csrf-token")

        session.dataTask(with: req) { [weak self] data, response, err in
            guard let self = self else { return }
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0

            let shouldRetry = allowRetry && (err != nil || status == 401 || status == 403 || status == 0)
            if shouldRetry && self.loadEndpointFromDisk() {
                self.createConversation(
                    prompt: prompt,
                    title: title,
                    projectId: overrideProjectId,
                    model: model,
                    allowRetry: false,
                    completion: completion
                )
                return
            }

            if let err = err {
                DispatchQueue.main.async {
                    self.connectionState = .disconnected
                    self.onStateChanged?()
                    completion(.failure(err))
                }
                return
            }
            guard let data = data else {
                DispatchQueue.main.async { completion(.failure(AgyClientError.emptyResponse)) }
                return
            }
            if status < 200 || status >= 300 {
                let text = String(data: data, encoding: .utf8) ?? ""
                DispatchQueue.main.async {
                    completion(.failure(AgyClientError.httpError(status, String(text.prefix(120)))))
                }
                return
            }
            let json = (try? JSONSerialization.jsonObject(with: data) as? [String: Any]) ?? [:]
            let conv = json["conversation"] as? [String: Any]
            let convId = (conv?["id"] as? String) ?? "new-chat"
            DispatchQueue.main.async {
                let prev = self.connectionState
                self.connectionState = .connected(address: curAddr)
                if prev != self.connectionState { self.onStateChanged?() }
                self.probeAndSync(allowDiskRetry: false)
                completion(.success(convId))
            }
        }.resume()
    }

    func continueConversation(
        conversationId: String,
        followUpText: String,
        fallbackPrompt: String,
        displayTitle: String,
        projectId overrideProjectId: String? = nil,
        model: String = "flash",
        completion: @escaping (Result<(conversationId: String, continuedInPlace: Bool), Error>) -> Void
    ) {
        let canUseSidecar = !conversationId.isEmpty
            && !conversationId.hasPrefix("pending-")
            && FileManager.default.fileExists(atPath: Self.sidecarSockPath)

        if canUseSidecar {
            DispatchQueue.global(qos: .userInitiated).async { [weak self] in
                if self?.sendSidecarContinue(conversationId: conversationId, message: followUpText, model: model) == true {
                    DispatchQueue.main.async {
                        completion(.success((conversationId, true)))
                    }
                    return
                }
                DispatchQueue.main.async {
                    self?.createConversation(
                        prompt: fallbackPrompt,
                        title: displayTitle,
                        projectId: overrideProjectId,
                        model: model
                    ) { result in
                        switch result {
                        case let .success(newId):
                            completion(.success((newId, false)))
                        case let .failure(err):
                            completion(.failure(err))
                        }
                    }
                }
            }
            return
        }

        createConversation(
            prompt: fallbackPrompt,
            title: displayTitle,
            projectId: overrideProjectId,
            model: model
        ) { result in
            switch result {
            case let .success(newId):
                completion(.success((newId, false)))
            case let .failure(err):
                completion(.failure(err))
            }
        }
    }

    private func sendSidecarContinue(conversationId: String, message: String, model: String) -> Bool {
        let fd = socket(AF_UNIX, SOCK_STREAM, 0)
        guard fd >= 0 else { return false }
        defer { close(fd) }

        var tv = timeval(tv_sec: 2, tv_usec: 0)
        setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &tv, socklen_t(MemoryLayout<timeval>.size))
        setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &tv, socklen_t(MemoryLayout<timeval>.size))

        var addr = sockaddr_un()
        addr.sun_family = sa_family_t(AF_UNIX)
        let pathBytes = Array(Self.sidecarSockPath.utf8CString)
        let maxLen = MemoryLayout.size(ofValue: addr.sun_path)
        guard pathBytes.count <= maxLen else { return false }
        withUnsafeMutableBytes(of: &addr.sun_path) { rawPtr in
            rawPtr.copyBytes(from: pathBytes.map { UInt8(bitPattern: $0) })
        }

        let res = withUnsafePointer(to: &addr) { ptr in
            ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { saPtr in
                connect(fd, saPtr, socklen_t(MemoryLayout<sockaddr_un>.size))
            }
        }
        guard res == 0 else { return false }

        let reqObj: [String: Any] = [
            "action": "continueConversation",
            "conversationId": conversationId,
            "message": message,
            "model": model,
        ]
        guard var data = try? JSONSerialization.data(withJSONObject: reqObj) else { return false }
        data.append(0x0A)

        let written = data.withUnsafeBytes { rawBuf -> Int in
            guard let base = rawBuf.baseAddress else { return -1 }
            return write(fd, base, rawBuf.count)
        }
        guard written == data.count else { return false }

        var respData = Data()
        var buf = [UInt8](repeating: 0, count: 1024)
        while respData.count < 8192 {
            let n = read(fd, &buf, buf.count)
            if n > 0 {
                respData.append(buf, count: n)
                if buf[0..<n].contains(0x0A) { break }
            } else {
                break
            }
        }
        guard let obj = try? JSONSerialization.jsonObject(with: respData) as? [String: Any],
              let ok = obj["ok"] as? Bool else {
            return false
        }
        return ok
    }
}
