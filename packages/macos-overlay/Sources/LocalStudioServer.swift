import AppKit
import Darwin
import Foundation
import ImageIO

final class LocalStudioServer {
    static let port: UInt16 = 19823
    private static let maxBodyBytes = 12 * 1024 * 1024

    private let acceptQueue = DispatchQueue(label: "dev.petpet.studio-http.accept", qos: .userInitiated)
    private var listenFd: Int32 = -1
    private var running = false

    var isAgyConnectedProvider: (() -> Bool)?
    var skinsProvider: (() -> [LoadedSkin])?
    var activeSkinIdProvider: (() -> String)?
    var onSelectSkin: ((_ skinId: String) -> Bool)?
    var onApplyLocalSkin: ((_ skinId: String) -> Void)?
    var onTriggerAiHatch: ((_ prompt: String, _ title: String) -> Bool)?

    var isListening: Bool {
        return running && listenFd >= 0
    }

    func start() {
        guard !running else { return }
        let fd = Darwin.socket(AF_INET, SOCK_STREAM, 0)
        guard fd >= 0 else { return }

        var yes: Int32 = 1
        setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &yes, socklen_t(MemoryLayout<Int32>.size))
        setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &yes, socklen_t(MemoryLayout<Int32>.size))

        var addr = sockaddr_in()
        addr.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
        addr.sin_family = sa_family_t(AF_INET)
        addr.sin_port = Self.port.bigEndian
        addr.sin_addr = in_addr(s_addr: inet_addr("127.0.0.1"))

        let bindRes = withUnsafePointer(to: &addr) { ptr in
            ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { saPtr in
                Darwin.bind(fd, saPtr, socklen_t(MemoryLayout<sockaddr_in>.size))
            }
        }
        guard bindRes == 0, Darwin.listen(fd, 16) == 0 else {
            Darwin.close(fd)
            return
        }

        listenFd = fd
        running = true

        acceptQueue.async { [weak self] in
            self?.acceptLoop()
        }
    }

    func stop() {
        running = false
        if listenFd >= 0 {
            Darwin.close(listenFd)
            listenFd = -1
        }
    }

    private func acceptLoop() {
        while running && listenFd >= 0 {
            var clientAddr = sockaddr_in()
            var addrLen = socklen_t(MemoryLayout<sockaddr_in>.size)
            let clientFd = withUnsafeMutablePointer(to: &clientAddr) { ptr in
                ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { saPtr in
                    Darwin.accept(listenFd, saPtr, &addrLen)
                }
            }
            if clientFd < 0 {
                if !running { break }
                if errno == EINTR { continue }
                usleep(20_000)
                continue
            }

            DispatchQueue.global(qos: .userInitiated).async { [weak self] in
                self?.handleClient(fd: clientFd)
            }
        }
    }

    private func handleClient(fd: Int32) {
        defer { Darwin.close(fd) }

        var yes: Int32 = 1
        setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &yes, socklen_t(MemoryLayout<Int32>.size))
        var timeout = timeval(tv_sec: 5, tv_usec: 0)
        setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &timeout, socklen_t(MemoryLayout<timeval>.size))
        setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &timeout, socklen_t(MemoryLayout<timeval>.size))

        guard let parsed = readHTTPRequest(fd: fd) else {
            return
        }

        let origin = parsed.headers["origin"]
        guard Self.isAllowedOrigin(origin) else {
            writeJSONResponse(fd: fd, status: 403, origin: nil, obj: ["ok": false, "error": "Forbidden origin"])
            return
        }

        if parsed.method == "OPTIONS" {
            writePreflightResponse(fd: fd, origin: origin)
            return
        }

        if parsed.method == "POST" {
            guard parsed.headers["x-petpet-studio"] == "1" else {
                writeJSONResponse(fd: fd, status: 403, origin: origin, obj: ["ok": false, "error": "Missing X-PetPet-Studio header"])
                return
            }
        }

        switch (parsed.method, parsed.path) {
        case ("GET", "/health"):
            let agyReady = isAgyConnectedProvider?() ?? false
            let skins = skinsProvider?() ?? []
            writeJSONResponse(fd: fd, status: 200, origin: origin, obj: [
                "ok": true,
                "platform": "darwin",
                "agyConnected": agyReady,
                "activeSkinId": activeSkinIdProvider?() ?? "",
                "skinCount": skins.count,
            ])

        case ("GET", "/skins"):
            handleListSkins(fd: fd, origin: origin)

        case ("POST", "/select-skin"):
            handleSelectSkin(body: parsed.body, fd: fd, origin: origin)

        case ("POST", "/ai-cutout"):
            handleAiCutout(body: parsed.body, fd: fd, origin: origin)

        case ("POST", "/apply-local-skin"):
            handleApplyLocalSkin(body: parsed.body, fd: fd, origin: origin)

        case ("POST", "/ai-hatch"):
            handleAiHatch(body: parsed.body, fd: fd, origin: origin)

        case ("GET", "/studio"), ("GET", "/"):
            handleServeStudioHtml(fd: fd, origin: origin)

        case ("GET", "/skins/registry.json"):
            handleServeBuiltInSkinAsset(skinId: nil, fileName: "registry.json", fd: fd, origin: origin)

        default:
            if parsed.method == "GET", parsed.path.hasPrefix("/skins/") {
                let rel = String(parsed.path.dropFirst("/skins/".count))
                let segs = rel.split(separator: "/", omittingEmptySubsequences: false).map(String.init)
                if segs.count == 2 {
                    handleServeBuiltInSkinAsset(skinId: segs[0], fileName: segs[1], fd: fd, origin: origin)
                    return
                }
            }
            writeJSONResponse(fd: fd, status: 404, origin: origin, obj: ["ok": false, "error": "Not found"])
        }
    }

    private func handleListSkins(fd: Int32, origin: String?) {
        let skins = skinsProvider?() ?? []
        let activeId = activeSkinIdProvider?() ?? ""
        let items: [[String: Any]] = skins.map { skin in
            let is3D: Bool
            switch skin.kind {
            case .procedural3D, .externalModel3D:
                is3D = true
            default:
                is3D = false
            }
            let themeValue: Any = skin.theme.map { $0 as Any } ?? NSNull()
            return [
                "id": skin.id,
                "displayName": skin.localizedDisplayName,
                "theme": themeValue,
                "sourceLabel": skin.sourceLabel,
                "is3D": is3D,
                "prefersPixelCrisp": skin.prefersPixelCrisp,
            ]
        }
        writeJSONResponse(fd: fd, status: 200, origin: origin, obj: [
            "ok": true,
            "activeSkinId": activeId,
            "skins": items,
        ])
    }

    private func handleSelectSkin(body: Data, fd: Int32, origin: String?) {
        guard let obj = try? JSONSerialization.jsonObject(with: body) as? [String: Any] else {
            writeJSONResponse(fd: fd, status: 400, origin: origin, obj: ["ok": false, "error": "Invalid JSON body"])
            return
        }
        let rawSkinId = (obj["skinId"] as? String) ?? (obj["id"] as? String) ?? ""
        let skinId = rawSkinId.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !skinId.isEmpty else {
            writeJSONResponse(fd: fd, status: 400, origin: origin, obj: ["ok": false, "error": "Missing skinId"])
            return
        }

        let selected = onSelectSkin?(skinId) ?? false
        guard selected else {
            writeJSONResponse(fd: fd, status: 404, origin: origin, obj: [
                "ok": false,
                "error": "Skin not found: \(skinId)",
            ])
            return
        }

        let activeId = activeSkinIdProvider?() ?? skinId
        writeJSONResponse(fd: fd, status: 200, origin: origin, obj: [
            "ok": true,
            "activeSkinId": activeId,
        ])
    }

    private func handleAiCutout(body: Data, fd: Int32, origin: String?) {
        guard let obj = try? JSONSerialization.jsonObject(with: body) as? [String: Any],
              let dataUrl = obj["imageDataUrl"] as? String,
              let decoded = Self.decodeImageDataUrl(dataUrl),
              let cg = Self.cgImageFromData(decoded.data) else {
            writeJSONResponse(fd: fd, status: 400, origin: origin, obj: ["ok": false, "error": "Invalid imageDataUrl"])
            return
        }

        guard let cutCG = SkinImageProcessor.extractForegroundSubject(cg),
              let pngData = SkinImageProcessor.encodePNG(cutCG) else {
            writeJSONResponse(fd: fd, status: 422, origin: origin, obj: ["ok": false, "error": L10n.tr("err.noForegroundSubject")])
            return
        }

        let outUrl = "data:image/png;base64,\(pngData.base64EncodedString())"
        writeJSONResponse(fd: fd, status: 200, origin: origin, obj: [
            "ok": true,
            "cutoutDataUrl": outUrl,
        ])
    }

    private func handleApplyLocalSkin(body: Data, fd: Int32, origin: String?) {
        guard let obj = try? JSONSerialization.jsonObject(with: body) as? [String: Any],
              let slots = obj["slots"] as? [String: String],
              let defaultUrl = slots["default"], !defaultUrl.isEmpty else {
            writeJSONResponse(fd: fd, status: 400, origin: origin, obj: ["ok": false, "error": "Missing slots.default"])
            return
        }

        let rawId = (obj["id"] as? String) ?? ""
        let rawName = ((obj["displayName"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let displayName = rawName.isEmpty ? L10n.tr("cust.defaultCustomPet") : rawName
        let safeId = SkinLoader.sanitizeSkinId(rawId.isEmpty ? displayName : rawId, fallbackPrefix: "custom")
        let renderMode = ((obj["renderMode"] as? String) == "pixel") ? "pixel" : "smooth"

        SkinLoader.ensureLocalSkinsDirExists()
        let packDir = SkinLoader.localSkinsDir.appendingPathComponent(safeId, isDirectory: true)
        let fm = FileManager.default
        try? fm.removeItem(at: packDir)
        do {
            try fm.createDirectory(at: packDir, withIntermediateDirectories: true)
        } catch {
            writeJSONResponse(fd: fd, status: 500, origin: origin, obj: ["ok": false, "error": error.localizedDescription])
            return
        }

        var statesMap: [String: String] = [:]
        for slot in ["default", "running", "waiting", "done", "failed"] {
            guard let urlStr = slots[slot], let decoded = Self.decodeImageDataUrl(urlStr) else { continue }
            let filename = "\(slot).png"
            do {
                try decoded.data.write(to: packDir.appendingPathComponent(filename), options: .atomic)
                statesMap[slot] = filename
            } catch {
                // Skip failing optional slots
            }
        }

        guard statesMap["default"] != nil else {
            writeJSONResponse(fd: fd, status: 400, origin: origin, obj: ["ok": false, "error": "Failed to decode default slot PNG"])
            return
        }

        let manifest: [String: Any] = [
            "id": safeId,
            "displayName": displayName,
            "description": "Custom private desktop pet skin saved locally in ~/.petpet/local-skins.",
            "author": "user",
            "license": "Private",
            "format": "simple",
            "renderMode": renderMode,
            "intensity": "bouncy",
            "showBadges": true,
            "states": statesMap,
        ]
        if let jsonData = try? JSONSerialization.data(withJSONObject: manifest, options: [.prettyPrinted, .sortedKeys]) {
            try? jsonData.write(to: packDir.appendingPathComponent("pet.json"), options: .atomic)
        }

        DispatchQueue.main.async { [weak self] in
            self?.onApplyLocalSkin?(safeId)
        }

        writeJSONResponse(fd: fd, status: 200, origin: origin, obj: [
            "ok": true,
            "skinId": safeId,
            "localDir": packDir.path,
        ])
    }

    private func handleAiHatch(body: Data, fd: Int32, origin: String?) {
        guard let obj = try? JSONSerialization.jsonObject(with: body) as? [String: Any] else {
            writeJSONResponse(fd: fd, status: 400, origin: origin, obj: ["ok": false, "error": "Invalid JSON body"])
            return
        }

        let userPrompt = ((obj["prompt"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let stylePreset = ((obj["stylePreset"] as? String) ?? "pixel-game").trimmingCharacters(in: .whitespacesAndNewlines)
        let rawName = ((obj["skinName"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let fiveStates = (obj["fiveStates"] as? Bool) ?? false
        let reqLocale = (obj["lang"] as? String).map { L10n.resolveLocale(from: $0) } ?? L10n.shared.resolvedLocale

        var savedRefPath: String? = nil
        if let refUrl = obj["referenceImageDataUrl"] as? String,
           let decoded = Self.decodeImageDataUrl(refUrl) {
            let uploadsDir = ComposerContextState.uploadsDir
            try? FileManager.default.createDirectory(at: uploadsDir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
            let refFile = uploadsDir.appendingPathComponent("hatch-ref-\(Int(Date().timeIntervalSince1970 * 1000)).\(decoded.ext)")
            if (try? decoded.data.write(to: refFile, options: .atomic)) != nil {
                savedRefPath = refFile.path
            }
        }

        if userPrompt.isEmpty && savedRefPath == nil {
            writeJSONResponse(fd: fd, status: 400, origin: origin, obj: ["ok": false, "error": L10n.tr("err.needPromptOrRef", locale: reqLocale)])
            return
        }

        let skinTitle = rawName.isEmpty
            ? (userPrompt.isEmpty ? L10n.tr("cust.defaultAiPet", locale: reqLocale) : String(userPrompt.prefix(16)))
            : rawName
        let slug = SkinLoader.sanitizeSkinId(skinTitle, fallbackPrefix: "ai-pet")
        let fullPrompt = Self.buildAiHatchPrompt(
            userPrompt: userPrompt,
            stylePreset: stylePreset,
            skinName: skinTitle,
            slug: slug,
            fiveStates: fiveStates,
            refImagePath: savedRefPath,
            locale: reqLocale
        )

        var started = false
        let hatchTitle = L10n.fmt("toast.aiHatchTitle", ["name": skinTitle], locale: reqLocale)
        DispatchQueue.main.sync { [weak self] in
            guard let self = self else { return }
            started = self.onTriggerAiHatch?(fullPrompt, hatchTitle) ?? false
        }

        var resp: [String: Any] = [
            "ok": true,
            "started": started,
            "skinId": slug,
        ]
        if !started {
            resp["copiedPrompt"] = fullPrompt
        }
        if let ref = savedRefPath {
            resp["refPath"] = ref
        }
        writeJSONResponse(fd: fd, status: 200, origin: origin, obj: resp)
    }

    static func buildAiHatchPrompt(
        userPrompt: String,
        stylePreset: String,
        skinName: String,
        slug: String,
        fiveStates: Bool,
        refImagePath: String?,
        locale: PetLocale = L10n.shared.resolvedLocale
    ) -> String {
        let renderFlag = (stylePreset == "chibi-sticker" || stylePreset == "geek-buddy") ? "smooth" : "pixel"
        switch locale {
        case .en:
            let styleDesc: String
            switch stylePreset {
            case "chibi-sticker":
                styleDesc = "2-head chibi vinyl die-cut sticker (chibi-sticker, clean outline, soft shading, bright eye highlights)"
            case "tamago-lcd":
                styleDesc = "retro handheld dot-matrix pixel pet (tamago-lcd, chunky pixels, high-contrast palette)"
            case "geek-buddy":
                styleDesc = "developer desk buddy chibi mascot (geek-buddy, wearing headphones/keycap/coffee mug prop)"
            default:
                styleDesc = "16-bit bright game pixel art (pixel-game, 2-head chibi proportions, expressive eyes, crisp 1px dark contour)"
            }
            var lines: [String] = [
                "Please use the `hatch-pet` Skill (~/.gemini/config/plugins/petpet/skills/hatch-pet/SKILL.md) to create a custom desktop pet skin.",
                "- Name: `\(skinName)` (id: `\(slug)`)",
                "- Art style: \(styleDesc)",
                "- Output count: \(fiveStates ? "Full 5-state expressions (default/running/waiting/done/failed)" : "Single main sprite (1-image fast mode)")",
                "- Framing: Flat `#FFFFFF` white background, centered front-facing character with 18% margin, no drop shadow or text.",
            ]
            if let ref = refImagePath {
                lines.append("- Reference photo: `\(ref)`. Inspect the photo first to extract species, coat colors, markings, ear shape, and pose, then redraw cleanly in the chibi art style above.")
            }
            if !userPrompt.isEmpty {
                lines.append("- Additional notes: \(userPrompt)")
            }
            lines.append("Once generated, run `node \"$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs\" --id \"\(slug)\" --name \"\(skinName)\" --render \(renderFlag) --cutout auto --sticker --default <image_path>` to remove background, install into `~/.petpet/local-skins/`, and hot-swap the desktop pet.")
            return lines.joined(separator: "\n")

        case .ja:
            let styleDesc: String
            switch stylePreset {
            case "chibi-sticker":
                styleDesc = "2頭身デフォルメ白フチステッカー風イラスト（chibi-sticker、滑らかな輪郭線とハイライト）"
            case "tamago-lcd":
                styleDesc = "レトロ携帯機ドット絵ペット（tamago-lcd、大きめピクセル・高コントラスト配色）"
            case "geek-buddy":
                styleDesc = "ギークデスク相棒マスコット（geek-buddy、ヘッドホン・キーキャップ・マグカップ装飾の2頭身デフォルメ）"
            default:
                styleDesc = "16-bit ブライトドット絵（pixel-game、2頭身ちびキャラ比率、白い瞳ハイライト、1px濃色輪郭）"
            }
            var lines: [String] = [
                "`hatch-pet` スキル（~/.gemini/config/plugins/petpet/skills/hatch-pet/SKILL.md）を使ってデスクトップペットスキンを作成してください。",
                "- 名前：`\(skinName)`（id: `\(slug)`）",
                "- スタイル：\(styleDesc)",
                "- 生成枚数：\(fiveStates ? "全5状態セット（default/running/waiting/done/failed）" : "メイン画像1枚（スピードモード）")",
                "- 構図：純白 `#FFFFFF` 背景、正面中央配置で周囲18%の余白、影・文字・背景装飾なし。",
            ]
            if let ref = refImagePath {
                lines.append("- 参考写真：`\(ref)`。画像を読み取り種類・毛色・模様・耳の形・ポーズを抽出した上で、上記のデフォルメ画風で明るく再描画してください。")
            }
            if !userPrompt.isEmpty {
                lines.append("- 追加リクエスト：\(userPrompt)")
            }
            lines.append("生成後、`node \"$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs\" --id \"\(slug)\" --name \"\(skinName)\" --render \(renderFlag) --cutout auto --sticker --default <画像パス>` を実行して背景透過・`~/.petpet/local-skins/` への保存・ホットスワップを行ってください。")
            return lines.joined(separator: "\n")

        case .zhCN:
            let styleDesc: String
            switch stylePreset {
            case "chibi-sticker":
                styleDesc = "二头身 Q 版潮玩贴纸插画（chibi-sticker，光滑粗轮廓线、亮色高光、大眼睛高光点）"
            case "tamago-lcd":
                styleDesc = "复古掌机点阵像素宠（tamago-lcd，清晰大颗粒像素、高对比色板）"
            case "geek-buddy":
                styleDesc = "极客赛博桌面搭子（geek-buddy，戴耳机/键帽/咖啡杯装饰的二头身 Q 版萌宠）"
            default:
                styleDesc = "16-bit 亮色游戏像素风（pixel-game，二头身大头小身 Q 版比例、大眼睛带白色像素高光点、深色 1px 清晰轮廓）"
            }
            var lines: [String] = [
                "请使用 `hatch-pet` Skill（~/.gemini/config/plugins/petpet/skills/hatch-pet/SKILL.md）为我定制桌面宠物皮肤。",
                "- 目标名称：`\(skinName)`（id: `\(slug)`）",
                "- 目标画风：\(styleDesc)",
                "- 产出数量：\(fiveStates ? "全套 5 态表情（default/running/waiting/done/failed）" : "单张高质量主图（1 张快速模式）")",
                "- 构图要求：纯平 `#FFFFFF` 白色背景，角色正面居中四周留 18% 白边，无阴影无文字无复杂背景。",
            ]
            if let ref = refImagePath {
                lines.append("- 用户参考照片：`\(ref)`。请先读取该图片提取物种、毛色花纹、耳型与神态特征，再按上述 Q 版画风重绘提亮（勿直接把原图缩小）。")
            }
            if !userPrompt.isEmpty {
                lines.append("- 用户补充要求：\(userPrompt)")
            }
            lines.append("生成后请执行 `node \"$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs\" --id \"\(slug)\" --name \"\(skinName)\" --render \(renderFlag) --cutout auto --sticker --default <图片路径>` 自动去底安装到 `~/.petpet/local-skins/`、导出分享包并通知桌面宠物热切换。")
            return lines.joined(separator: "\n")
        }
    }

    // MARK: - HTTP Parsing & Security Helpers

    private struct ParsedHTTPRequest {
        let method: String
        let path: String
        let headers: [String: String]
        let body: Data
    }

    private func readHTTPRequest(fd: Int32) -> ParsedHTTPRequest? {
        var buffer = Data()
        var chunk = [UInt8](repeating: 0, count: 65536)
        let headerSep = Data([0x0D, 0x0A, 0x0D, 0x0A]) // \r\n\r\n
        var headerRange: Range<Data.Index>? = nil
        var contentLength = 0

        while true {
            if let range = headerRange {
                let bodyReceived = buffer.count - range.upperBound
                if bodyReceived >= contentLength {
                    break
                }
            }

            let n = chunk.withUnsafeMutableBytes { ptr in
                Darwin.recv(fd, ptr.baseAddress, ptr.count, 0)
            }
            if n <= 0 {
                return nil
            }
            buffer.append(chunk, count: n)
            if buffer.count > Self.maxBodyBytes + 65536 {
                return nil
            }

            if headerRange == nil, let found = buffer.range(of: headerSep) {
                headerRange = found
                let headerData = buffer[..<found.lowerBound]
                guard let headerStr = String(data: headerData, encoding: .utf8) ?? String(data: headerData, encoding: .ascii) else {
                    return nil
                }
                let lines = headerStr.components(separatedBy: "\r\n")
                for line in lines.dropFirst() {
                    if let colon = line.firstIndex(of: ":") {
                        let k = line[..<colon].trimmingCharacters(in: .whitespaces).lowercased()
                        let v = line[line.index(after: colon)...].trimmingCharacters(in: .whitespaces)
                        if k == "content-length", let len = Int(v) {
                            if len < 0 || len > Self.maxBodyBytes {
                                return nil
                            }
                            contentLength = len
                        }
                    }
                }
            }
        }

        guard let range = headerRange else { return nil }
        let headerData = buffer[..<range.lowerBound]
        guard let headerStr = String(data: headerData, encoding: .utf8) ?? String(data: headerData, encoding: .ascii) else {
            return nil
        }
        let lines = headerStr.components(separatedBy: "\r\n")
        guard let requestLine = lines.first else { return nil }
        let parts = requestLine.split(separator: " ", maxSplits: 2)
        guard parts.count >= 2 else { return nil }

        let method = String(parts[0]).uppercased()
        let rawTarget = String(parts[1])
        let path = rawTarget.split(separator: "?", maxSplits: 1).first.map(String.init) ?? rawTarget

        var headers: [String: String] = [:]
        for line in lines.dropFirst() {
            if let colon = line.firstIndex(of: ":") {
                let k = line[..<colon].trimmingCharacters(in: .whitespaces).lowercased()
                let v = line[line.index(after: colon)...].trimmingCharacters(in: .whitespaces)
                headers[k] = v
            }
        }

        let bodyEnd = min(buffer.count, range.upperBound + contentLength)
        let body = buffer.subdata(in: range.upperBound..<bodyEnd)
        return ParsedHTTPRequest(method: method, path: path, headers: headers, body: body)
    }

    private static func isAllowedOrigin(_ origin: String?) -> Bool {
        guard let origin = origin?.trimmingCharacters(in: .whitespacesAndNewlines), !origin.isEmpty else {
            return true
        }
        let lower = origin.lowercased()
        if lower == "null" || lower.hasPrefix("vscode-webview://") {
            return true
        }
        let pattern = #"^https?://(127\.0\.0\.1|localhost)(:\d{1,5})?$"#
        return lower.range(of: pattern, options: .regularExpression) != nil
    }

    private static func decodeImageDataUrl(_ dataUrl: String) -> (ext: String, data: Data)? {
        let trimmed = dataUrl.trimmingCharacters(in: .whitespacesAndNewlines)
        guard trimmed.hasPrefix("data:image/"),
              let commaIdx = trimmed.firstIndex(of: ",") else {
            return nil
        }
        let meta = String(trimmed[trimmed.index(trimmed.startIndex, offsetBy: "data:image/".count)..<commaIdx]).lowercased()
        guard meta.contains(";base64") else { return nil }
        let subtype = meta.replacingOccurrences(of: ";base64", with: "")
        let ext: String
        switch subtype {
        case "png": ext = "png"
        case "webp": ext = "webp"
        case "jpeg", "jpg": ext = "jpg"
        case "gif": ext = "gif"
        case "svg+xml": ext = "svg"
        default: ext = "png"
        }
        let b64 = String(trimmed[trimmed.index(after: commaIdx)...])
        guard let data = Data(base64Encoded: b64, options: .ignoreUnknownCharacters), !data.isEmpty else {
            return nil
        }
        return (ext, data)
    }

    private static func cgImageFromData(_ data: Data) -> CGImage? {
        if let src = CGImageSourceCreateWithData(data as CFData, nil),
           let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) {
            return cg
        }
        if let img = NSImage(data: data) {
            var r = NSRect(origin: .zero, size: img.size)
            return img.cgImage(forProposedRect: &r, context: nil, hints: nil)
        }
        return nil
    }

    private func writePreflightResponse(fd: Int32, origin: String?) {
        let allowOrigin = (origin?.isEmpty == false) ? origin! : "*"
        let raw = "HTTP/1.1 204 No Content\r\n" +
            "Access-Control-Allow-Origin: \(allowOrigin)\r\n" +
            "Vary: Origin\r\n" +
            "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n" +
            "Access-Control-Allow-Headers: Content-Type, X-PetPet-Studio\r\n" +
            "Access-Control-Max-Age: 600\r\n" +
            "Content-Length: 0\r\n" +
            "Connection: close\r\n\r\n"
        sendAll(fd: fd, data: Data(raw.utf8))
    }

    private func handleServeStudioHtml(fd: Int32, origin: String?) {
        guard let htmlURL = SkinLoader.resolvedStudioHtmlFileURL(),
              let data = try? Data(contentsOf: htmlURL) else {
            writeJSONResponse(fd: fd, status: 404, origin: origin, obj: ["ok": false, "error": "Studio HTML bundle not found"])
            return
        }
        var header = "HTTP/1.1 200 OK\r\n" +
            "Content-Type: text/html; charset=utf-8\r\n" +
            "Content-Length: \(data.count)\r\n" +
            "Cache-Control: no-store\r\n" +
            "Connection: close\r\n"
        if let origin = origin, !origin.isEmpty {
            header += "Access-Control-Allow-Origin: \(origin)\r\nVary: Origin\r\n"
        } else {
            header += "Access-Control-Allow-Origin: *\r\n"
        }
        header += "\r\n"
        var payload = Data(header.utf8)
        payload.append(data)
        sendAll(fd: fd, data: payload)
    }

    private func handleServeBuiltInSkinAsset(skinId: String?, fileName: String, fd: Int32, origin: String?) {
        let validFilePattern = #"^[a-zA-Z0-9._-]{1,80}$"#
        guard fileName.range(of: validFilePattern, options: .regularExpression) != nil,
              !fileName.contains(".."),
              let skinsRoot = SkinLoader.resolvedBuiltInSkinsDir() else {
            writeJSONResponse(fd: fd, status: 404, origin: origin, obj: ["ok": false, "error": "Skin asset not found"])
            return
        }

        let targetURL: URL
        if let sid = skinId {
            let validIdPattern = #"^[a-z0-9-]{2,48}$"#
            guard sid.range(of: validIdPattern, options: .regularExpression) != nil else {
                writeJSONResponse(fd: fd, status: 400, origin: origin, obj: ["ok": false, "error": "Invalid skin id"])
                return
            }
            targetURL = skinsRoot.appendingPathComponent(sid, isDirectory: true).appendingPathComponent(fileName)
        } else {
            targetURL = skinsRoot.appendingPathComponent(fileName)
        }

        guard let data = try? Data(contentsOf: targetURL) else {
            writeJSONResponse(fd: fd, status: 404, origin: origin, obj: ["ok": false, "error": "File not found"])
            return
        }

        let ext = (fileName as NSString).pathExtension.lowercased()
        let contentType: String
        switch ext {
        case "json": contentType = "application/json; charset=utf-8"
        case "png": contentType = "image/png"
        case "svg": contentType = "image/svg+xml"
        case "webp": contentType = "image/webp"
        case "jpg", "jpeg": contentType = "image/jpeg"
        default: contentType = "application/octet-stream"
        }

        var header = "HTTP/1.1 200 OK\r\n" +
            "Content-Type: \(contentType)\r\n" +
            "Content-Length: \(data.count)\r\n" +
            "Cache-Control: public, max-age=60\r\n" +
            "Connection: close\r\n"
        if let origin = origin, !origin.isEmpty {
            header += "Access-Control-Allow-Origin: \(origin)\r\nVary: Origin\r\n"
        } else {
            header += "Access-Control-Allow-Origin: *\r\n"
        }
        header += "\r\n"
        var payload = Data(header.utf8)
        payload.append(data)
        sendAll(fd: fd, data: payload)
    }

    private func writeJSONResponse(fd: Int32, status: Int, origin: String?, obj: [String: Any]) {
        let body = (try? JSONSerialization.data(withJSONObject: obj, options: [])) ?? Data("{}".utf8)
        let reason: String
        switch status {
        case 200: reason = "OK"
        case 400: reason = "Bad Request"
        case 403: reason = "Forbidden"
        case 404: reason = "Not Found"
        case 422: reason = "Unprocessable Entity"
        default: reason = "Internal Server Error"
        }
        var header = "HTTP/1.1 \(status) \(reason)\r\n" +
            "Content-Type: application/json; charset=utf-8\r\n" +
            "Content-Length: \(body.count)\r\n" +
            "Cache-Control: no-store\r\n" +
            "Connection: close\r\n"
        if let origin = origin, !origin.isEmpty {
            header += "Access-Control-Allow-Origin: \(origin)\r\nVary: Origin\r\n"
        } else {
            header += "Access-Control-Allow-Origin: *\r\n"
        }
        header += "\r\n"

        var payload = Data(header.utf8)
        payload.append(body)
        sendAll(fd: fd, data: payload)
    }

    private func sendAll(fd: Int32, data: Data) {
        data.withUnsafeBytes { rawBuf in
            guard let base = rawBuf.baseAddress else { return }
            var offset = 0
            while offset < data.count {
                let sent = Darwin.send(fd, base.advanced(by: offset), data.count - offset, 0)
                if sent <= 0 { break }
                offset += sent
            }
        }
    }
}
