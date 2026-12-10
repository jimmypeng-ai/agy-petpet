import AppKit
import Foundation

final class PasteAwareTextField: NSTextField {
    var onInterceptPaste: (() -> Bool)?

    override func performKeyEquivalent(with event: NSEvent) -> Bool {
        guard event.type == .keyDown else { return super.performKeyEquivalent(with: event) }
        let flags = event.modifierFlags.intersection(.deviceIndependentFlagsMask)
        let key = event.charactersIgnoringModifiers?.lowercased() ?? ""

        if flags == [.command] {
            switch key {
            case "v":
                if onInterceptPaste?() == true { return true }
                if NSApp.sendAction(#selector(NSText.paste(_:)), to: nil, from: self) { return true }
            case "c":
                if NSApp.sendAction(#selector(NSText.copy(_:)), to: nil, from: self) { return true }
            case "x":
                if NSApp.sendAction(#selector(NSText.cut(_:)), to: nil, from: self) { return true }
            case "a":
                if NSApp.sendAction(#selector(NSText.selectAll(_:)), to: nil, from: self) { return true }
            case "z":
                if let undo = currentEditor()?.undoManager, undo.canUndo {
                    undo.undo()
                    return true
                }
            default:
                break
            }
        } else if flags == [.command, .shift], key == "z" {
            if let undo = currentEditor()?.undoManager, undo.canRedo {
                undo.redo()
                return true
            }
        }
        return super.performKeyEquivalent(with: event)
    }
}

enum ComposerAttachmentItem: Equatable {
    case image(url: URL, label: String)
    case file(url: URL, isDirectory: Bool)
    case rule(name: String, url: URL)
    case conversation(id: String, title: String)
    case quote(text: String)

    var chipLabel: String {
        switch self {
        case let .image(_, label):
            return "🖼 \(Self.shortLabel(label, max: 16))"
        case let .file(url, isDir):
            return "\(isDir ? "📁" : "📄") \(Self.shortLabel(url.lastPathComponent, max: 16))"
        case let .rule(name, _):
            return "📏 \(Self.shortLabel(name, max: 16))"
        case let .conversation(_, title):
            return "💬 \(Self.shortLabel(title, max: 14))"
        case let .quote(text):
            return "❝ \(Self.shortLabel(text, max: 14))"
        }
    }

    var menuTitle: String {
        switch self {
        case let .image(_, label):
            return L10n.fmt("composer.removeImage", ["name": Self.shortLabel(label, max: 28)])
        case let .file(url, isDir):
            return L10n.fmt(
                isDir ? "composer.removeDir" : "composer.removeFile",
                ["name": Self.shortLabel(url.lastPathComponent, max: 28)]
            )
        case let .rule(name, _):
            return L10n.fmt("composer.removeRule", ["name": Self.shortLabel(name, max: 28)])
        case let .conversation(_, title):
            return L10n.fmt("composer.removeConv", ["name": Self.shortLabel(title, max: 24)])
        case let .quote(text):
            return L10n.fmt("composer.removeQuote", ["name": Self.shortLabel(text, max: 24)])
        }
    }

    private static func shortLabel(_ s: String, max: Int) -> String {
        let trimmed = s.replacingOccurrences(of: "\n", with: " ").trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.count <= max { return trimmed }
        return String(trimmed.prefix(max - 1)) + "…"
    }
}

final class ComposerContextState {
    private static let recentWorkspacesKey = "recentWorkspaces"
    private static let autoOpenAgyKey = "autoOpenAgyAfterSend"
    private static let imageExts: Set<String> = ["png", "jpg", "jpeg", "webp", "gif", "bmp", "tiff", "heic"]
    private static let maxAttachments = 12

    static var slashCommands: [(cmd: String, desc: String)] {
        return [
            ("/plan", L10n.tr("composer.slash.plan")),
            ("/boost", L10n.tr("composer.slash.boost")),
            ("/browser", L10n.tr("composer.slash.browser")),
            ("/goal", L10n.tr("composer.slash.goal")),
            ("/grill-me", L10n.tr("composer.slash.grillMe")),
            ("/schedule", L10n.tr("composer.slash.schedule")),
            ("/teamwork", L10n.tr("composer.slash.teamwork")),
        ]
    }

    private(set) var attachments: [ComposerAttachmentItem] = []
    var slashCommand: String? {
        didSet { onChange?() }
    }
    var selectedProjectId: String = "" {
        didSet { onChange?() }
    }
    var selectedWorkspacePath: String? {
        didSet {
            if let wp = selectedWorkspacePath, !wp.isEmpty {
                rememberWorkspace(wp)
            }
            onChange?()
        }
    }
    private(set) var recentWorkspaces: [String] = []
    var autoOpenAgyAfterSend: Bool {
        didSet {
            UserDefaults.standard.set(autoOpenAgyAfterSend, forKey: Self.autoOpenAgyKey)
            onChange?()
        }
    }

    var onChange: (() -> Void)?

    static var uploadsDir: URL {
        AgyClient.petpetDir.appendingPathComponent("uploads", isDirectory: true)
    }

    init() {
        let defaults = UserDefaults.standard
        recentWorkspaces = defaults.stringArray(forKey: Self.recentWorkspacesKey) ?? []
        autoOpenAgyAfterSend = defaults.bool(forKey: Self.autoOpenAgyKey)
    }

    var activeItemCount: Int {
        return attachments.count + (slashCommand != nil ? 1 : 0) + (selectedWorkspacePath != nil ? 1 : 0)
    }

    var summaryBadgeText: String? {
        guard activeItemCount > 0 else { return nil }
        var parts: [String] = []
        if let cmd = slashCommand { parts.append(cmd) }
        if let wp = selectedWorkspacePath {
            let name = URL(fileURLWithPath: wp).lastPathComponent
            parts.append("📁 \(name)")
        }
        for item in attachments {
            parts.append(item.chipLabel)
        }
        if parts.count <= 2 {
            return parts.joined(separator: " · ")
        }
        return "\(parts[0]) · \(parts[1]) (+\(parts.count - 2))"
    }

    func hasSendableContent(promptText: String) -> Bool {
        return !promptText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || !attachments.isEmpty
    }

    func addAttachment(_ item: ComposerAttachmentItem) {
        if !attachments.contains(item), attachments.count < Self.maxAttachments {
            attachments.append(item)
            onChange?()
        }
    }

    func removeAttachment(at index: Int) {
        guard index >= 0 && index < attachments.count else { return }
        attachments.remove(at: index)
        onChange?()
    }

    func clearTurnAttachments() {
        attachments.removeAll()
        slashCommand = nil
        onChange?()
    }

    func addFiles(urls: [URL]) {
        let fm = FileManager.default
        for url in urls {
            guard url.isFileURL else { continue }
            var isDirObj: ObjCBool = false
            guard fm.fileExists(atPath: url.path, isDirectory: &isDirObj) else { continue }
            if isDirObj.boolValue {
                addAttachment(.file(url: url, isDirectory: true))
            } else {
                let ext = url.pathExtension.lowercased()
                if Self.imageExts.contains(ext) {
                    addAttachment(.image(url: url, label: url.lastPathComponent))
                } else {
                    addAttachment(.file(url: url, isDirectory: false))
                }
            }
        }
    }

    func clipboardHasImageOrFiles() -> Bool {
        return pasteboardHasImageOrFiles(NSPasteboard.general)
    }

    func clipboardPlainText() -> String? {
        guard let text = NSPasteboard.general.string(forType: .string) else { return nil }
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : String(trimmed.prefix(4000))
    }

    func pasteboardHasImageOrFiles(_ pb: NSPasteboard) -> Bool {
        if let urls = pb.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL],
           !urls.isEmpty {
            return true
        }
        if pb.data(forType: .png) != nil || pb.data(forType: .tiff) != nil {
            return true
        }
        return NSImage(pasteboard: pb) != nil
    }

    @discardableResult
    func attachClipboardImageOrFiles() -> Bool {
        return attachFromPasteboard(NSPasteboard.general)
    }

    @discardableResult
    func attachFromPasteboard(_ pb: NSPasteboard) -> Bool {
        if let urls = pb.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL],
           !urls.isEmpty {
            addFiles(urls: urls)
            return true
        }

        var pngData = pb.data(forType: .png)
        if pngData == nil {
            if let tiff = pb.data(forType: .tiff),
               let rep = NSBitmapImageRep(data: tiff) {
                pngData = rep.representation(using: .png, properties: [:])
            } else if let img = NSImage(pasteboard: pb),
                      let tiff = img.tiffRepresentation,
                      let rep = NSBitmapImageRep(data: tiff) {
                pngData = rep.representation(using: .png, properties: [:])
            }
        }
        guard let data = pngData, !data.isEmpty else { return false }

        if let savedURL = savePastedPNG(data) {
            addAttachment(.image(url: savedURL, label: savedURL.lastPathComponent))
            return true
        }
        return false
    }

    @discardableResult
    func attachClipboardQuote() -> Bool {
        guard let text = clipboardPlainText() else { return false }
        addAttachment(.quote(text: text))
        return true
    }

    private func savePastedPNG(_ data: Data) -> URL? {
        let fm = FileManager.default
        let dir = Self.uploadsDir
        try? fm.createDirectory(atPath: dir.path, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        pruneOldUploads(in: dir)

        let fmt = DateFormatter()
        fmt.dateFormat = "yyyyMMdd-HHmmss"
        let stamp = fmt.string(from: Date())
        let rand = Int.random(in: 1000...9999)
        let target = dir.appendingPathComponent("paste-\(stamp)-\(rand).png")
        do {
            try data.write(to: target)
            try fm.setAttributes([.posixPermissions: 0o600], ofItemAtPath: target.path)
            return target
        } catch {
            return nil
        }
    }

    private func pruneOldUploads(in dir: URL) {
        let fm = FileManager.default
        guard let files = try? fm.contentsOfDirectory(at: dir, includingPropertiesForKeys: [.contentModificationDateKey], options: [.skipsHiddenFiles]) else {
            return
        }
        let cutoff = Date().addingTimeInterval(-7 * 86400)
        for file in files {
            if let mod = try? file.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate, mod < cutoff {
                try? fm.removeItem(at: file)
            }
        }
    }

    private func rememberWorkspace(_ path: String) {
        var list = recentWorkspaces.filter { $0 != path }
        list.insert(path, at: 0)
        if list.count > 6 {
            list = Array(list.prefix(6))
        }
        recentWorkspaces = list
        UserDefaults.standard.set(list, forKey: Self.recentWorkspacesKey)
    }

    static func discoverRules(workspacePath: String?) -> [(name: String, url: URL)] {
        let fm = FileManager.default
        var roots: [URL] = [
            fm.homeDirectoryForCurrentUser.appendingPathComponent(".gemini/config/rules", isDirectory: true),
        ]
        if let wp = workspacePath, !wp.isEmpty {
            roots.append(URL(fileURLWithPath: wp).appendingPathComponent(".agents/rules", isDirectory: true))
        }

        var items: [(name: String, url: URL)] = []
        var seen = Set<String>()
        for dir in roots {
            guard let files = try? fm.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil, options: [.skipsHiddenFiles]) else {
                continue
            }
            for file in files where file.pathExtension.lowercased() == "md" {
                let fileName = file.lastPathComponent
                if fileName.hasPrefix("hide_") { continue }
                let stem = file.deletingPathExtension().lastPathComponent
                guard !stem.isEmpty, !seen.contains(file.path) else { continue }
                seen.insert(file.path)
                items.append((name: stem, url: file))
            }
        }
        return items.sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
    }

    func buildSubmission(rawText: String) -> (finalPrompt: String, displayTitle: String, projectId: String?) {
        let trimmedText = rawText.trimmingCharacters(in: .whitespacesAndNewlines)
        var blocks: [String] = []

        if let wp = selectedWorkspacePath, !wp.isEmpty {
            blocks.append("[Working Directory: \(wp)]")
        }

        for item in attachments {
            switch item {
            case let .image(url, _):
                blocks.append("[Attached Image: \(url.path)]")
            case let .file(url, isDir):
                blocks.append(isDir ? "[Mentioned Directory: \(url.path)]" : "[Mentioned File: \(url.path)]")
            case let .rule(name, url):
                if let raw = try? String(contentsOf: url, encoding: .utf8) {
                    let clipped = String(raw.prefix(16 * 1024))
                    blocks.append("<attached_rule name=\"\(name)\" path=\"\(url.path)\">\n\(clipped)\n</attached_rule>")
                } else {
                    blocks.append("[Attached Rule: \(name) (\(url.path))]")
                }
            case let .conversation(id, title):
                blocks.append("[Referenced Conversation: \"\(title)\" (id: \(id), transcript: ~/.gemini/antigravity/brain/\(id)/.system_generated/logs/transcript.jsonl)]")
            case let .quote(text):
                let quoted = text.split(separator: "\n", omittingEmptySubsequences: false)
                    .map { "> \($0)" }
                    .joined(separator: "\n")
                blocks.append(quoted)
            }
        }

        let bodyText = trimmedText.isEmpty ? L10n.tr("composer.inspectAttachmentsBody") : trimmedText
        let combinedBody: String
        if let cmd = slashCommand, !cmd.isEmpty {
            combinedBody = "\(cmd) \(bodyText)"
        } else {
            combinedBody = bodyText
        }

        let finalPrompt: String
        if blocks.isEmpty {
            finalPrompt = combinedBody
        } else {
            finalPrompt = blocks.joined(separator: "\n\n") + "\n\n" + combinedBody
        }

        let displayTitle: String
        if !trimmedText.isEmpty {
            displayTitle = trimmedText
        } else if let firstChip = attachments.first?.chipLabel {
            displayTitle = firstChip
        } else if let cmd = slashCommand {
            displayTitle = cmd
        } else {
            displayTitle = L10n.tr("composer.newChatFallbackTitle")
        }

        let proj = selectedProjectId.isEmpty ? nil : selectedProjectId
        return (finalPrompt, displayTitle, proj)
    }
}
