import Darwin
import Foundation

final class SocketServer {
    let socketPath: String
    private var listenFD: Int32 = -1
    private var acceptQueue = DispatchQueue(label: "dev.petpet.overlay.socket", qos: .userInitiated)
    private var running = false

    var onSyncQuery: (([String: Any]) -> String)?
    var onEvent: (([String: Any]) -> Void)?

    init() {
        let dir = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".petpet", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        self.socketPath = dir.appendingPathComponent("overlay.sock").path
    }

    func start() {
        guard !running else { return }
        unlink(socketPath)

        let fd = socket(AF_UNIX, SOCK_STREAM, 0)
        guard fd >= 0 else {
            NSLog("PetPetOverlay: socket() failed errno=%d", errno)
            return
        }

        var addr = sockaddr_un()
        addr.sun_family = sa_family_t(AF_UNIX)
        let pathBytes = Array(socketPath.utf8CString)
        let maxLen = MemoryLayout.size(ofValue: addr.sun_path)
        guard pathBytes.count <= maxLen else {
            NSLog("PetPetOverlay: socket path too long (%d > %d)", pathBytes.count, maxLen)
            close(fd)
            return
        }

        withUnsafeMutableBytes(of: &addr.sun_path) { rawPtr in
            rawPtr.copyBytes(from: pathBytes.map { UInt8(bitPattern: $0) })
        }

        let bindResult = withUnsafePointer(to: &addr) { ptr in
            ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { sockPtr in
                bind(fd, sockPtr, socklen_t(MemoryLayout<sockaddr_un>.size))
            }
        }
        guard bindResult == 0 else {
            NSLog("PetPetOverlay: bind() failed errno=%d", errno)
            close(fd)
            return
        }
        chmod(socketPath, 0o600)

        guard listen(fd, 32) == 0 else {
            NSLog("PetPetOverlay: listen() failed errno=%d", errno)
            close(fd)
            return
        }

        listenFD = fd
        running = true

        acceptQueue.async { [weak self] in
            self?.acceptLoop()
        }
    }

    func stop() {
        running = false
        if listenFD >= 0 {
            close(listenFD)
            listenFD = -1
        }
        unlink(socketPath)
    }

    private func acceptLoop() {
        while running && listenFD >= 0 {
            let clientFD = accept(listenFD, nil, nil)
            if clientFD < 0 {
                if errno == EINTR { continue }
                break
            }
            handleClient(clientFD)
        }
    }

    private func handleClient(_ clientFD: Int32) {
        defer { close(clientFD) }
        var data = Data()
        var buf = [UInt8](repeating: 0, count: 4096)
        while data.count < 1_048_576 {
            let n = read(clientFD, &buf, buf.count)
            if n > 0 {
                data.append(buf, count: n)
                if buf[0..<n].contains(0x0A) {
                    break
                }
            } else {
                break
            }
        }

        guard let text = String(data: data, encoding: .utf8) else {
            writeReply("{}", to: clientFD)
            return
        }

        var firstObj: [String: Any]?
        var allObjs: [[String: Any]] = []
        for line in text.split(separator: "\n") {
            guard let lineData = line.data(using: .utf8),
                  let obj = try? JSONSerialization.jsonObject(with: lineData) as? [String: Any] else {
                continue
            }
            if firstObj == nil { firstObj = obj }
            allObjs.append(obj)
        }

        let reply = firstObj.flatMap { onSyncQuery?($0) } ?? "{}"
        writeReply(reply, to: clientFD)

        if !allObjs.isEmpty {
            DispatchQueue.main.async { [weak self] in
                for obj in allObjs {
                    self?.onEvent?(obj)
                }
            }
        }
    }

    private func writeReply(_ json: String, to fd: Int32) {
        let out = (json.hasSuffix("\n") ? json : json + "\n")
        _ = out.withCString { ptr in
            write(fd, ptr, strlen(ptr))
        }
    }
}
