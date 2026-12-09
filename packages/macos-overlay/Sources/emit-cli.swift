import Darwin
import Foundation

private let maxStdinBytes = 1 << 20 // 1 MiB
private let maxReplyBytes = 65_536

func envValue(_ key: String) -> String {
    ProcessInfo.processInfo.environment[key] ?? ""
}

func defaultSocketPath() -> String {
    let custom = envValue("PETPET_OVERLAY_SOCK")
    if !custom.isEmpty { return custom }
    let home = FileManager.default.homeDirectoryForCurrentUser.path
    if home.isEmpty { return "/tmp/petpet-overlay.sock" }
    return (home as NSString).appendingPathComponent(".petpet/overlay.sock")
}

func defaultEndpointPath() -> String {
    let custom = envValue("PETPET_ENDPOINT_FILE")
    if !custom.isEmpty { return custom }
    let home = FileManager.default.homeDirectoryForCurrentUser.path
    if home.isEmpty {
        return (NSTemporaryDirectory() as NSString).appendingPathComponent("petpet-agy-endpoint.json")
    }
    return (home as NSString).appendingPathComponent(".petpet/agy-endpoint.json")
}

func isValidLoopbackAddr(_ raw: String) -> String? {
    var trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    if trimmed.lowercased().hasPrefix("http://") {
        trimmed = String(trimmed.dropFirst(7))
    }
    if trimmed.contains("://") { return nil }
    let forbidden = CharacterSet(charactersIn: "/?#@\\")
    if trimmed.rangeOfCharacter(from: forbidden) != nil { return nil }

    let parts = trimmed.split(separator: ":", omittingEmptySubsequences: false)
    guard parts.count == 2 else { return nil }
    let host = String(parts[0])
    let portStr = String(parts[1])
    guard host == "localhost" || host == "127.0.0.1" else { return nil }
    guard let port = Int(portStr), port >= 1 && port <= 65535 else { return nil }
    return "\(host):\(port)"
}

func persistEndpointFromEnv(endpointPath: String, nowMs: Int64) {
    guard !endpointPath.isEmpty else { return }
    let rawAddr = envValue("ANTIGRAVITY_LS_ADDRESS")
    let tok = envValue("ANTIGRAVITY_CSRF_TOKEN")
    guard !rawAddr.isEmpty, !tok.isEmpty else { return }
    guard let cleanAddr = isValidLoopbackAddr(rawAddr) else { return }

    let parentDir = (endpointPath as NSString).deletingLastPathComponent
    if !parentDir.isEmpty {
        do {
            try FileManager.default.createDirectory(
                atPath: parentDir,
                withIntermediateDirectories: true,
                attributes: [.posixPermissions: 0o700]
            )
            _ = chmod(parentDir, 0o700)
        } catch {
            return
        }
    }

    let payload: [String: Any] = [
        "address": cleanAddr,
        "csrfToken": tok,
        "projectId": envValue("ANTIGRAVITY_PROJECT_ID"),
        "agentApiExe": envValue("ANTIGRAVITY_AGENTAPI_EXE"),
        "updatedAtMs": nowMs,
    ]
    guard var data = try? JSONSerialization.data(withJSONObject: payload, options: []) else {
        return
    }
    data.append(0x0A)

    let tmpPath = "\(endpointPath).tmp.\(getpid())"
    do {
        try data.write(to: URL(fileURLWithPath: tmpPath))
        _ = chmod(tmpPath, 0o600)
        if rename(tmpPath, endpointPath) != 0 {
            _ = unlink(tmpPath)
        }
    } catch {
        _ = unlink(tmpPath)
    }
}

func readAllStdin(limit: Int) -> Data {
    var result = Data()
    var buf = [UInt8](repeating: 0, count: 16_384)
    while result.count < limit {
        let toRead = min(buf.count, limit - result.count)
        let n = Darwin.read(STDIN_FILENO, &buf, toRead)
        if n > 0 {
            result.append(buf, count: n)
        } else if n == 0 {
            break
        } else if errno == EINTR {
            continue
        } else {
            break
        }
    }
    return result
}

func trimWhitespaceData(_ data: Data) -> Data {
    guard !data.isEmpty else { return data }
    let isWS: (UInt8) -> Bool = { $0 == 0x20 || $0 == 0x09 || $0 == 0x0A || $0 == 0x0D }
    var start = 0
    while start < data.count && isWS(data[start]) { start += 1 }
    var end = data.count
    while end > start && isWS(data[end - 1]) { end -= 1 }
    return data.subdata(in: start..<end)
}

func buildEnvelope(raw: Data, nowMs: Int64) -> Data? {
    let trimmed = trimWhitespaceData(raw)
    guard !trimmed.isEmpty else { return nil }
    guard let parsed = try? JSONSerialization.jsonObject(with: trimmed, options: []),
          var payload = parsed as? [String: Any] else {
        return nil
    }
    payload["ts"] = nowMs
    let addr = envValue("ANTIGRAVITY_LS_ADDRESS")
    let tok = envValue("ANTIGRAVITY_CSRF_TOKEN")
    if !addr.isEmpty && !tok.isEmpty {
        payload["_agyAddress"] = addr
        payload["_agyToken"] = tok
        let proj = envValue("ANTIGRAVITY_PROJECT_ID")
        if !proj.isEmpty {
            payload["_agyProjectId"] = proj
        }
    }
    guard var encoded = try? JSONSerialization.data(withJSONObject: payload, options: []) else {
        return nil
    }
    encoded.append(0x0A)
    return encoded
}

func emitAndQuery(sockPath: String, line: Data) -> Data {
    let fallback = Data("{}".utf8)
    let pathBytes = Array(sockPath.utf8)

    var addr = sockaddr_un()
    addr.sun_family = sa_family_t(AF_UNIX)
    let sunPathCapacity = MemoryLayout.size(ofValue: addr.sun_path)
    guard !pathBytes.isEmpty && pathBytes.count < sunPathCapacity else {
        return fallback
    }
    withUnsafeMutablePointer(to: &addr.sun_path) { ptr in
        let rawPtr = UnsafeMutableRawPointer(ptr).assumingMemoryBound(to: CChar.self)
        for i in 0..<pathBytes.count {
            rawPtr[i] = CChar(bitPattern: pathBytes[i])
        }
        rawPtr[pathBytes.count] = 0
    }

    let fd = socket(AF_UNIX, SOCK_STREAM, 0)
    guard fd >= 0 else { return fallback }
    defer { Darwin.close(fd) }

    var noSigPipe: Int32 = 1
    _ = setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &noSigPipe, socklen_t(MemoryLayout<Int32>.size))

    // Non-blocking connect with 15ms timeout
    let origFlags = fcntl(fd, F_GETFL, 0)
    if origFlags >= 0 {
        _ = fcntl(fd, F_SETFL, origFlags | O_NONBLOCK)
    }

    let addrLen = socklen_t(MemoryLayout.offset(of: \sockaddr_un.sun_path)! + pathBytes.count + 1)
    addr.sun_len = UInt8(addrLen)
    let connRc = withUnsafePointer(to: &addr) { ptr in
        ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { saPtr in
            Darwin.connect(fd, saPtr, addrLen)
        }
    }
    if connRc != 0 {
        if errno == EINPROGRESS {
            var pfd = pollfd(fd: fd, events: Int16(POLLOUT), revents: 0)
            let prc = Darwin.poll(&pfd, 1, 15)
            guard prc > 0 else { return fallback }
            var soErr: Int32 = 0
            var soLen = socklen_t(MemoryLayout<Int32>.size)
            guard getsockopt(fd, SOL_SOCKET, SO_ERROR, &soErr, &soLen) == 0, soErr == 0 else {
                return fallback
            }
        } else {
            return fallback
        }
    }

    if origFlags >= 0 {
        _ = fcntl(fd, F_SETFL, origFlags & ~O_NONBLOCK)
    }

    var sndTimeout = timeval(tv_sec: 0, tv_usec: 20_000)
    var rcvTimeout = timeval(tv_sec: 0, tv_usec: 45_000)
    _ = setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &sndTimeout, socklen_t(MemoryLayout<timeval>.size))
    _ = setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &rcvTimeout, socklen_t(MemoryLayout<timeval>.size))

    // Write full envelope line
    let wroteAll = line.withUnsafeBytes { rawBuf -> Bool in
        guard let base = rawBuf.baseAddress else { return false }
        var sent = 0
        while sent < line.count {
            let n = Darwin.write(fd, base.advanced(by: sent), line.count - sent)
            if n > 0 {
                sent += n
            } else if n < 0 && errno == EINTR {
                continue
            } else {
                return false
            }
        }
        return true
    }
    guard wroteAll else { return fallback }

    // Read response line up to \n
    var reply = Data()
    var rbuf = [UInt8](repeating: 0, count: 4096)
    while reply.count < maxReplyBytes {
        let n = Darwin.read(fd, &rbuf, min(rbuf.count, maxReplyBytes - reply.count))
        if n > 0 {
            reply.append(rbuf, count: n)
            if rbuf[0..<n].contains(0x0A) {
                break
            }
        } else if n == 0 {
            break
        } else if errno == EINTR {
            continue
        } else {
            break
        }
    }

    let trimmed = trimWhitespaceData(reply)
    guard !trimmed.isEmpty,
          (try? JSONSerialization.jsonObject(with: trimmed, options: [.fragmentsAllowed])) != nil else {
        return fallback
    }
    return trimmed
}

func writeAllStdout(_ data: Data) {
    data.withUnsafeBytes { rawBuf in
        guard let base = rawBuf.baseAddress else { return }
        var sent = 0
        while sent < data.count {
            let n = Darwin.write(STDOUT_FILENO, base.advanced(by: sent), data.count - sent)
            if n > 0 {
                sent += n
            } else if n < 0 && errno == EINTR {
                continue
            } else {
                break
            }
        }
    }
}

let nowMs = Int64(Date().timeIntervalSince1970 * 1000.0)
persistEndpointFromEnv(endpointPath: defaultEndpointPath(), nowMs: nowMs)
let rawStdin = readAllStdin(limit: maxStdinBytes)
let reply: Data
if let line = buildEnvelope(raw: rawStdin, nowMs: nowMs) {
    reply = emitAndQuery(sockPath: defaultSocketPath(), line: line)
} else {
    reply = Data("{}".utf8)
}
writeAllStdout(reply)
