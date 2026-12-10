import AppKit
import Foundation
import ImageIO

enum SkinKind {
    /// OpenPets / Codex Pet v1 (9 rows) or v2 (11 rows) sliced 192x208 cells.
    case openPets(version: Int, rows: [[CGImage]])
    /// Simple 1-5 expression skin pack with per-state crisp images.
    case simpleMultiState([PetVisualState: CGImage])
    /// Native multi-frame animated GIF skin.
    case animatedGif(frames: [CGImage], durations: [TimeInterval])
    /// Single standalone image animated procedurally.
    case singleImage(CGImage)
    /// Built-in native SceneKit true-3D character rig.
    case procedural3D(Procedural3DPetPreset)
    /// External standard USDZ / SCN / OBJ 3D model asset.
    case externalModel3D(modelURL: URL, preview: CGImage?)
}

struct LoadedSkin {
    let id: String
    let displayName: String
    let sourceLabel: String
    let theme: String?
    let modifiedAt: Date
    let kind: SkinKind
    let prefersPixelCrisp: Bool
    let customFolderURL: URL?

    var localizedDisplayName: String {
        return L10n.skinName(id: id, fallback: displayName)
    }

    var localizedThemeOrSource: String {
        if let t = theme, !t.isEmpty {
            return L10n.theme(t)
        }
        return L10n.sourceLabel(sourceLabel)
    }
}

enum SkinImportError: LocalizedError {
    case invalidArchive(String)
    case unsupportedFile(String)
    case missingManifest

    var errorDescription: String? {
        switch self {
        case let .invalidArchive(msg): return L10n.fmt("err.skinInvalidArchive", ["msg": msg])
        case let .unsupportedFile(msg): return L10n.fmt("err.skinUnsupportedFile", ["msg": msg])
        case .missingManifest: return L10n.tr("err.skinMissingManifest")
        }
    }
}

final class SkinLoader {
    static let cellWidth = 192
    static let cellHeight = 208
    static let rowFrameCounts: [Int] = [
        6, // 0: idle
        8, // 1: running-right
        8, // 2: running-left
        4, // 3: waving
        5, // 4: jumping
        8, // 5: failed
        6, // 6: waiting
        6, // 7: running
        6, // 8: review
        8, // 9: look-1 (v2)
        8, // 10: look-2 (v2)
    ]

    private static let featuredBuiltInOrder: [String: Int] = [
        // 0. 原生真 3D 精选 (SceneKit Soft-Clay & Voxel)
        "clay-slime-3d": -6,
        "voxel-shiba-3d": -5,
        "clay-capy-3d": -4,
        "voxel-cat-3d": -3,
        "clay-bunny-3d": -2,
        "voxel-dragon-3d": -1,
        // 1. 元素像素幻兽
        "ember-sprite": 0,
        "volt-bun": 1,
        "aqua-shell": 2,
        "sprout-dino": 3,
        "star-drake": 4,
        "slime-king": 5,
        // 2. 治愈绘本插画
        "capy-zen": 6,
        "shiba-coder": 7,
        "red-panda": 8,
        "calico-loaf": 9,
        "matcha-frog": 10,
        "cream-hedgehog": 11,
        // 3. 潮玩盲盒 3D
        "astro-bear": 12,
        "cloud-bunny": 13,
        "mecha-duck": 14,
        "dream-whale": 15,
        "sakura-fox": 16,
        "honey-bee-cub": 17,
        // 4. 赛博极客搭子
        "cat-terminal": 18,
        "pixel-bot": 19,
        "keycap-mech": 20,
        "cyber-octopus": 21,
        "gpu-furnace": 22,
        "glitch-fox": 23,
        // 5. 元气甜品拟人
        "boba-duck": 24,
        "onigiri-san": 25,
        "taiyaki-fish": 26,
        "coffee-spirit": 27,
        "pudding-pup": 28,
        "dumpling-bun": 29,
        // 6. 二次元奇幻宠
        "axolotl-axl": 30,
        "moon-moth": 31,
        "witch-cat": 32,
        "crystal-deer": 33,
        "cloud-slime": 34,
        "lantern-spirit": 35,
        // 7. 国潮东方瑞兽
        "jade-dragon": 36,
        "lion-dance-cub": 37,
        "bamboo-panda": 38,
        "lucky-koi": 39,
        "cloud-qilin": 40,
        "moon-rabbit": 41,
        // 8. 复古街机像素
        "tamago-chick": 42,
        "chest-mimic": 43,
        "mushroom-kin": 44,
        "alien-invader": 45,
        "ghost-shell": 46,
        "frost-pengu": 47,
        // 9. 毛毡针织治愈
        "wool-lamb": 48,
        "crochet-bear": 49,
        "plush-seal": 50,
        "felt-owl": 51,
        "knit-corgi": 52,
        "plush-frog-hat": 53,
    ]

    static var exportsDir: URL {
        FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent(".gemini/antigravity/plugin_data/petpet/exports", isDirectory: true)
    }

    static var localSkinsDir: URL {
        FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent(".petpet/local-skins", isDirectory: true)
    }

    static var codexPetsDir: URL {
        FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent(".codex/pets", isDirectory: true)
    }

    static func resolvedBuiltInSkinsDir() -> URL? {
        let fm = FileManager.default
        let bundleDir = Bundle.main.bundleURL
        let repoRoot = bundleDir
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
        var candidates: [URL] = [
            repoRoot.appendingPathComponent("skins", isDirectory: true),
        ]
        if let resourceSkins = Bundle.main.resourceURL?.appendingPathComponent("skins", isDirectory: true) {
            candidates.append(resourceSkins)
        }
        let linkedPlugin = fm.homeDirectoryForCurrentUser
            .appendingPathComponent(".gemini/config/plugins/petpet", isDirectory: true)
            .resolvingSymlinksInPath()
        candidates.append(linkedPlugin.deletingLastPathComponent().appendingPathComponent("skins", isDirectory: true))

        return candidates.first { fm.fileExists(atPath: $0.appendingPathComponent("registry.json").path) || fm.fileExists(atPath: $0.path) }
    }

    static func resolvedStudioHtmlFileURL() -> URL? {
        let fm = FileManager.default
        let repoRoot = Bundle.main.bundleURL
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
        var candidates: [URL] = [
            repoRoot.appendingPathComponent("plugin/mcp-server/dist/studio.html"),
            repoRoot.appendingPathComponent("packages/studio/dist-web/index.html"),
        ]
        if let resHtml = Bundle.main.resourceURL?.appendingPathComponent("studio.html") {
            candidates.append(resHtml)
        }
        candidates.append(
            fm.homeDirectoryForCurrentUser.appendingPathComponent(".gemini/config/plugins/petpet/mcp-server/dist/studio.html")
        )
        return candidates.first { fm.fileExists(atPath: $0.path) }
    }

    static func ensureLocalSkinsDirExists() {
        try? FileManager.default.createDirectory(at: localSkinsDir, withIntermediateDirectories: true)
    }

    static func sanitizeSkinId(_ raw: String, fallbackPrefix: String = "custom") -> String {
        let lower = raw.lowercased()
        var out = ""
        var prevDash = false
        for scalar in lower.unicodeScalars {
            if (scalar.value >= 97 && scalar.value <= 122) || (scalar.value >= 48 && scalar.value <= 57) {
                out.append(Character(scalar))
                prevDash = false
            } else if !prevDash && !out.isEmpty {
                out.append("-")
                prevDash = true
            }
        }
        while out.hasSuffix("-") {
            out.removeLast()
        }
        if out.count >= 2 && out.count <= 48 {
            return out
        }
        return "\(fallbackPrefix)-\(Int(Date().timeIntervalSince1970))"
    }

    static func loadAllSkins() -> [LoadedSkin] {
        ensureLocalSkinsDirExists()
        var skins: [LoadedSkin] = []
        var seenIds = Set<String>()

        // 1. User drop-in & customized local skins (~/.petpet/local-skins)
        for skin in scanDirectory(localSkinsDir, sourceLabel: "本地定制", autoExtractZips: true) {
            if seenIds.insert(skin.id).inserted {
                skins.append(skin)
            }
        }

        // 2. Codex pets directory (~/.codex/pets)
        if FileManager.default.fileExists(atPath: codexPetsDir.path) {
            for skin in scanDirectory(codexPetsDir, sourceLabel: "Codex 皮肤") {
                if seenIds.insert(skin.id).inserted {
                    skins.append(skin)
                }
            }
        }

        // 3. Studio exports (~/.gemini/antigravity/plugin_data/petpet/exports)
        for skin in scanDirectory(exportsDir, sourceLabel: "Studio 导出") {
            if seenIds.insert(skin.id).inserted {
                skins.append(skin)
            }
        }

        // 4. Built-in HD vector/starter skins (always available alongside exports)
        if let repoSkins = resolvedBuiltInSkinsDir() {
            for skin in scanDirectory(repoSkins, sourceLabel: "内置精选", idPrefixIfColliding: "hd-", existingIds: seenIds) {
                if seenIds.insert(skin.id).inserted {
                    skins.append(skin)
                }
            }
        }

        // 5. Built-in native SceneKit procedural 3D characters
        for preset in Procedural3DPetPreset.allCases {
            if seenIds.insert(preset.rawValue).inserted {
                let kind: SkinKind = .procedural3D(preset)
                skins.append(LoadedSkin(
                    id: preset.rawValue,
                    displayName: preset.displayName,
                    sourceLabel: "内置精选",
                    theme: preset.theme,
                    modifiedAt: Date.distantPast,
                    kind: kind,
                    prefersPixelCrisp: false,
                    customFolderURL: nil
                ))
            }
        }

        return skins.sorted { lhs, rhs in
            if lhs.sourceLabel != rhs.sourceLabel {
                let rank: [String: Int] = ["本地定制": 0, "Codex 皮肤": 1, "Studio 导出": 2, "内置精选": 3]
                let lr = rank[lhs.sourceLabel] ?? 9
                let rr = rank[rhs.sourceLabel] ?? 9
                if lr != rr { return lr < rr }
            }
            if lhs.sourceLabel == "内置精选" {
                let lo = featuredBuiltInOrder[lhs.id.replacingOccurrences(of: "hd-", with: "")] ?? 999
                let ro = featuredBuiltInOrder[rhs.id.replacingOccurrences(of: "hd-", with: "")] ?? 999
                if lo != ro { return lo < ro }
            }
            return lhs.modifiedAt > rhs.modifiedAt
        }
    }

    static func importSkinFileOrArchive(from sourceURL: URL) throws -> String {
        ensureLocalSkinsDirExists()
        let fm = FileManager.default
        var isDir: ObjCBool = false
        guard fm.fileExists(atPath: sourceURL.path, isDirectory: &isDir) else {
            throw SkinImportError.unsupportedFile(L10n.tr("err.fileNotExist"))
        }

        if isDir.boolValue {
            let manifestURL = sourceURL.appendingPathComponent("pet.json")
            guard fm.fileExists(atPath: manifestURL.path),
                  let data = try? Data(contentsOf: manifestURL),
                  let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let rawId = json["id"] as? String else {
                throw SkinImportError.missingManifest
            }
            let safeId = sanitizeSkinId(rawId, fallbackPrefix: "pack")
            let destDir = localSkinsDir.appendingPathComponent(safeId, isDirectory: true)
            if fm.fileExists(atPath: destDir.path) {
                try fm.removeItem(at: destDir)
            }
            try fm.copyItem(at: sourceURL, to: destDir)
            return safeId
        }

        let ext = sourceURL.pathExtension.lowercased()
        if ext == "zip" {
            let entries = try listZipEntries(sourceURL)
            guard !entries.isEmpty else {
                throw SkinImportError.invalidArchive(L10n.tr("err.archiveEmpty"))
            }
            for entry in entries {
                if entry.hasPrefix("/") || entry.contains("..") {
                    throw SkinImportError.invalidArchive(L10n.fmt("err.unsafePath", ["entry": entry]))
                }
            }

            let tempRoot = fm.temporaryDirectory.appendingPathComponent("petpet-import-\(UUID().uuidString)", isDirectory: true)
            try fm.createDirectory(at: tempRoot, withIntermediateDirectories: true)
            defer { try? fm.removeItem(at: tempRoot) }

            let unzip = Process()
            unzip.executableURL = URL(fileURLWithPath: "/usr/bin/unzip")
            unzip.arguments = ["-qq", "-o", sourceURL.path, "-d", tempRoot.path]
            let errPipe = Pipe()
            unzip.standardError = errPipe
            try unzip.run()
            unzip.waitUntilExit()
            guard unzip.terminationStatus == 0 else {
                let msg = String(data: errPipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? L10n.tr("err.unzipFailed")
                throw SkinImportError.invalidArchive(msg)
            }

            guard let packRoot = locateManifestFolder(under: tempRoot) else {
                throw SkinImportError.missingManifest
            }
            let manifestURL = packRoot.appendingPathComponent("pet.json")
            guard let data = try? Data(contentsOf: manifestURL),
                  let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let rawId = json["id"] as? String else {
                throw SkinImportError.missingManifest
            }
            let safeId = sanitizeSkinId(rawId, fallbackPrefix: "zip")
            let destDir = localSkinsDir.appendingPathComponent(safeId, isDirectory: true)
            if fm.fileExists(atPath: destDir.path) {
                try fm.removeItem(at: destDir)
            }
            try fm.moveItem(at: packRoot, to: destDir)
            return safeId
        }

        if ["gif", "png", "webp", "jpg", "jpeg", "svg", "usdz", "usdc", "scn", "obj", "dae"].contains(ext) {
            let base = sanitizeSkinId(sourceURL.deletingPathExtension().lastPathComponent, fallbackPrefix: "img")
            let destFile = localSkinsDir.appendingPathComponent("\(base).\(ext)")
            if sourceURL.standardizedFileURL != destFile.standardizedFileURL {
                if fm.fileExists(atPath: destFile.path) {
                    try fm.removeItem(at: destFile)
                }
                try fm.copyItem(at: sourceURL, to: destFile)
            }
            if ["usdz", "usdc", "scn", "obj", "dae"].contains(ext) {
                return "local-3d-\(base)"
            }
            return ext == "gif" ? "local-gif-\(base)" : "local-\(base)"
        }

        throw SkinImportError.unsupportedFile(sourceURL.lastPathComponent)
    }

    private static func listZipEntries(_ zipURL: URL) throws -> [String] {
        let proc = Process()
        proc.executableURL = URL(fileURLWithPath: "/usr/bin/zipinfo")
        proc.arguments = ["-1", zipURL.path]
        let outPipe = Pipe()
        proc.standardOutput = outPipe
        proc.standardError = Pipe()
        try proc.run()
        proc.waitUntilExit()
        guard proc.terminationStatus == 0 else {
            throw SkinImportError.invalidArchive(L10n.tr("err.zipReadFailed"))
        }
        let raw = String(data: outPipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? ""
        return raw.split(separator: "\n").map { String($0).trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }
    }

    private static func locateManifestFolder(under root: URL) -> URL? {
        let fm = FileManager.default
        if fm.fileExists(atPath: root.appendingPathComponent("pet.json").path) {
            return root
        }
        guard let children = try? fm.contentsOfDirectory(
            at: root,
            includingPropertiesForKeys: [.isDirectoryKey],
            options: [.skipsHiddenFiles]
        ) else {
            return nil
        }
        for child in children {
            let isDir = (try? child.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) ?? false
            if isDir && fm.fileExists(atPath: child.appendingPathComponent("pet.json").path) {
                return child
            }
        }
        return nil
    }

    private static func scanDirectory(
        _ dir: URL,
        sourceLabel: String,
        idPrefixIfColliding: String? = nil,
        existingIds: Set<String> = [],
        autoExtractZips: Bool = false
    ) -> [LoadedSkin] {
        let fm = FileManager.default
        guard let items = try? fm.contentsOfDirectory(
            at: dir,
            includingPropertiesForKeys: [.isDirectoryKey, .contentModificationDateKey],
            options: [.skipsHiddenFiles]
        ) else {
            return []
        }

        var found: [LoadedSkin] = []
        var seenDirs = Set<String>()

        for url in items {
            let values = try? url.resourceValues(forKeys: [.isDirectoryKey, .contentModificationDateKey])
            let isDir = values?.isDirectory ?? false
            let modDate = values?.contentModificationDate ?? Date.distantPast

            if isDir {
                if url.lastPathComponent == "schema" { continue }
                if var loaded = loadFolderSkin(url, sourceLabel: sourceLabel, modifiedAt: modDate) {
                    if let prefix = idPrefixIfColliding, existingIds.contains(loaded.id) {
                        loaded = LoadedSkin(
                            id: "\(prefix)\(loaded.id)",
                            displayName: "\(loaded.displayName) HD",
                            sourceLabel: loaded.sourceLabel,
                            theme: loaded.theme,
                            modifiedAt: loaded.modifiedAt,
                            kind: loaded.kind,
                            prefersPixelCrisp: loaded.prefersPixelCrisp,
                            customFolderURL: loaded.customFolderURL
                        )
                    }
                    seenDirs.insert(loaded.id)
                    found.append(loaded)
                }
            } else {
                let ext = url.pathExtension.lowercased()
                let base = url.deletingPathExtension().lastPathComponent
                if ext == "zip", autoExtractZips {
                    if let extractedId = try? importSkinFileOrArchive(from: url) {
                        try? fm.removeItem(at: url)
                        if !seenDirs.contains(extractedId) {
                            let targetDir = dir.appendingPathComponent(extractedId, isDirectory: true)
                            if let loaded = loadFolderSkin(targetDir, sourceLabel: sourceLabel, modifiedAt: Date()) {
                                seenDirs.insert(loaded.id)
                                found.append(loaded)
                            }
                        }
                    }
                } else if ext == "gif", let gifKind = loadAnimatedGif(from: url) {
                    found.append(LoadedSkin(
                        id: "local-gif-\(base)",
                        displayName: "\(base) (GIF)",
                        sourceLabel: sourceLabel,
                        theme: nil,
                        modifiedAt: modDate,
                        kind: gifKind,
                        prefersPixelCrisp: false,
                        customFolderURL: sourceLabel == "本地定制" ? url : nil
                    ))
                } else if ["usdz", "usdc", "scn", "obj", "dae"].contains(ext) {
                    found.append(LoadedSkin(
                        id: "local-3d-\(base)",
                        displayName: "\(base) (3D)",
                        sourceLabel: sourceLabel,
                        theme: "三维实验工坊",
                        modifiedAt: modDate,
                        kind: .externalModel3D(modelURL: url, preview: nil),
                        prefersPixelCrisp: false,
                        customFolderURL: sourceLabel == "本地定制" ? url : nil
                    ))
                } else if ["png", "webp", "jpg", "jpeg", "svg"].contains(ext),
                          let img = loadCGImage(from: url) {
                    found.append(LoadedSkin(
                        id: "local-\(base)",
                        displayName: base,
                        sourceLabel: sourceLabel,
                        theme: nil,
                        modifiedAt: modDate,
                        kind: .singleImage(img),
                        prefersPixelCrisp: false,
                        customFolderURL: sourceLabel == "本地定制" ? url : nil
                    ))
                }
            }
        }
        return found
    }

    private static func loadFolderSkin(_ folder: URL, sourceLabel: String, modifiedAt: Date) -> LoadedSkin? {
        let manifestURL = folder.appendingPathComponent("pet.json")
        guard let data = try? Data(contentsOf: manifestURL),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let id = json["id"] as? String else {
            return nil
        }

        let displayName = (json["displayName"] as? String) ?? id
        let theme = json["theme"] as? String
        let prefersPixel = (json["renderMode"] as? String) == "pixel"
        let folderRef = (sourceLabel == "本地定制") ? folder : nil

        // Case 0: External 3D model pack (USDZ / SCN / OBJ)
        if let modelRel = json["model"] as? String {
            let modelURL = folder.appendingPathComponent(modelRel)
            guard FileManager.default.fileExists(atPath: modelURL.path) else {
                return nil
            }
            let previewCG = (json["previewImage"] as? String).flatMap { loadCGImage(from: folder.appendingPathComponent($0)) }
            return LoadedSkin(
                id: id,
                displayName: displayName,
                sourceLabel: sourceLabel,
                theme: theme ?? "三维实验工坊",
                modifiedAt: modifiedAt,
                kind: .externalModel3D(modelURL: modelURL, preview: previewCG),
                prefersPixelCrisp: false,
                customFolderURL: folderRef
            )
        }

        // Case A: OpenPets / Codex Pet spritesheet
        if let sheetName = json["spritesheetPath"] as? String {
            let sheetURL = folder.appendingPathComponent(sheetName)
            guard let cgImage = loadCGImage(from: sheetURL) else {
                return nil
            }
            let declaredVersion = (json["spriteVersionNumber"] as? Int) ?? (cgImage.height >= 2288 ? 2 : 1)
            let version = (declaredVersion >= 2 && cgImage.height >= 11 * cellHeight) ? 2 : 1
            let rows = sliceSpritesheet(cgImage, version: version)
            if rows.isEmpty { return nil }
            let sheetMod = (try? sheetURL.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate) ?? modifiedAt
            return LoadedSkin(
                id: id,
                displayName: displayName,
                sourceLabel: sourceLabel,
                theme: theme,
                modifiedAt: sheetMod,
                kind: .openPets(version: version, rows: rows),
                prefersPixelCrisp: prefersPixel,
                customFolderURL: folderRef
            )
        }

        // Case B: Simple source folder (states.default + optional running/waiting/done/failed)
        if let states = json["states"] as? [String: Any],
           let defaultRel = states["default"] as? String,
           let defaultImg = loadCGImage(from: folder.appendingPathComponent(defaultRel)) {
            let runningImg = (states["running"] as? String).flatMap { loadCGImage(from: folder.appendingPathComponent($0)) } ?? defaultImg
            let waitingImg = (states["waiting"] as? String).flatMap { loadCGImage(from: folder.appendingPathComponent($0)) } ?? defaultImg
            let doneImg = (states["done"] as? String).flatMap { loadCGImage(from: folder.appendingPathComponent($0)) } ?? defaultImg
            let failedImg = (states["failed"] as? String).flatMap { loadCGImage(from: folder.appendingPathComponent($0)) } ?? defaultImg

            let map: [PetVisualState: CGImage] = [
                .idle: defaultImg,
                .waving: doneImg,
                .running: runningImg,
                .runningRight: runningImg,
                .runningLeft: runningImg,
                .review: runningImg,
                .waiting: waitingImg,
                .jumping: doneImg,
                .failed: failedImg,
            ]

            return LoadedSkin(
                id: id,
                displayName: displayName,
                sourceLabel: sourceLabel,
                theme: theme,
                modifiedAt: modifiedAt,
                kind: .simpleMultiState(map),
                prefersPixelCrisp: prefersPixel,
                customFolderURL: folderRef
            )
        }

        return nil
    }

    static func loadAnimatedGif(from url: URL) -> SkinKind? {
        guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
        let total = CGImageSourceGetCount(src)
        guard total > 0 else { return nil }

        if total == 1 {
            if let img = CGImageSourceCreateImageAtIndex(src, 0, nil) {
                return .singleImage(img)
            }
            return nil
        }

        let limit = min(total, 120)
        var frames: [CGImage] = []
        var durations: [TimeInterval] = []
        let thumbOpts: [CFString: Any] = [
            kCGImageSourceThumbnailMaxPixelSize: 512,
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
        ]

        for i in 0..<limit {
            let img = CGImageSourceCreateThumbnailAtIndex(src, i, thumbOpts as CFDictionary)
                ?? CGImageSourceCreateImageAtIndex(src, i, nil)
            guard let frame = img else { continue }

            var delay: TimeInterval = 0.10
            if let props = CGImageSourceCopyPropertiesAtIndex(src, i, nil) as? [CFString: Any],
               let gifDict = props[kCGImagePropertyGIFDictionary] as? [CFString: Any] {
                if let unclamped = gifDict[kCGImagePropertyGIFUnclampedDelayTime] as? Double, unclamped > 0 {
                    delay = unclamped
                } else if let clamped = gifDict[kCGImagePropertyGIFDelayTime] as? Double, clamped > 0 {
                    delay = clamped
                }
            }
            frames.append(frame)
            durations.append(max(0.03, min(1.5, delay)))
        }

        guard !frames.isEmpty else { return nil }
        if frames.count == 1 {
            return .singleImage(frames[0])
        }
        return .animatedGif(frames: frames, durations: durations)
    }

    static func loadCGImage(from url: URL) -> CGImage? {
        if url.pathExtension.lowercased() == "svg" {
            return rasterizeVectorHiDPI(url: url, targetSize: 512)
        }
        if let src = CGImageSourceCreateWithURL(url as CFURL, nil),
           let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) {
            return cg
        }
        if let nsImg = NSImage(contentsOf: url) {
            var rect = NSRect(origin: .zero, size: nsImg.size)
            return nsImg.cgImage(forProposedRect: &rect, context: nil, hints: nil)
        }
        return nil
    }

    private static func rasterizeVectorHiDPI(url: URL, targetSize: Int) -> CGImage? {
        guard let nsImg = NSImage(contentsOf: url) else { return nil }
        let colorSpace = CGColorSpaceCreateDeviceRGB()
        guard let ctx = CGContext(
            data: nil,
            width: targetSize,
            height: targetSize,
            bitsPerComponent: 8,
            bytesPerRow: 0,
            space: colorSpace,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ) else {
            return nil
        }

        ctx.clear(CGRect(x: 0, y: 0, width: targetSize, height: targetSize))
        NSGraphicsContext.saveGraphicsState()
        let nsCtx = NSGraphicsContext(cgContext: ctx, flipped: false)
        NSGraphicsContext.current = nsCtx
        let srcSize = nsImg.size
        let aspect = (srcSize.width > 0 && srcSize.height > 0) ? (srcSize.width / srcSize.height) : 1.0
        var drawW = CGFloat(targetSize)
        var drawH = drawW / aspect
        if drawH > CGFloat(targetSize) {
            drawH = CGFloat(targetSize)
            drawW = drawH * aspect
        }
        let dest = NSRect(
            x: (CGFloat(targetSize) - drawW) / 2,
            y: (CGFloat(targetSize) - drawH) / 2,
            width: drawW,
            height: drawH
        )
        nsImg.draw(in: dest, from: .zero, operation: .sourceOver, fraction: 1.0)
        NSGraphicsContext.restoreGraphicsState()
        return ctx.makeImage()
    }

    private static func sliceSpritesheet(_ sheet: CGImage, version: Int) -> [[CGImage]] {
        let rowCount = version >= 2 ? 11 : 9
        guard sheet.width >= 8 * cellWidth, sheet.height >= rowCount * cellHeight else {
            return []
        }

        var rows: [[CGImage]] = []
        for r in 0..<rowCount {
            let frameCount = rowFrameCounts[r]
            var frames: [CGImage] = []
            for c in 0..<frameCount {
                let rect = CGRect(
                    x: c * cellWidth,
                    y: r * cellHeight,
                    width: cellWidth,
                    height: cellHeight
                )
                if let cell = sheet.cropping(to: rect) {
                    frames.append(cell)
                }
            }
            if frames.isEmpty { return [] }
            rows.append(frames)
        }
        return rows
    }
}
