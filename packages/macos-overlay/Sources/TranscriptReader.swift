import Foundation

struct CompletedResultItem {
    let id: String
    let conversationId: String
    let project: String
    let timestamp: Date
    let durationSec: Int?
    let promptText: String
    let replyText: String
    let previewText: String
    let isError: Bool
    let transcriptPath: String?
}

final class TranscriptReader {
    private static let maxTailBytes = 512 * 1024

    static func isInternalAgentConversation(transcriptPath: String?) -> Bool {
        guard let path = transcriptPath?.trimmingCharacters(in: .whitespacesAndNewlines),
              !path.isEmpty,
              FileManager.default.fileExists(atPath: path),
              let handle = try? FileHandle(forReadingFrom: URL(fileURLWithPath: path)) else {
            return false
        }
        defer { try? handle.close() }
        let headData = handle.readData(ofLength: 4096)
        guard let headText = String(data: headData, encoding: .utf8),
              let firstLine = headText.split(separator: "\n", maxSplits: 1, omittingEmptySubsequences: true).first,
              let lineData = String(firstLine).data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: lineData) as? [String: Any] else {
            return false
        }
        let type = (obj["type"] as? String) ?? ""
        let source = (obj["source"] as? String) ?? ""
        if type == "SYSTEM_MESSAGE" || source == "SYSTEM" {
            return true
        }
        if type == "USER_INPUT",
           let content = obj["content"] as? String,
           content.contains("When you are done, call the finish tool with your result.") {
            return true
        }
        return false
    }

    static func readLatestTurn(
        fromPath path: String,
        fallbackPrompt: String?,
        project: String,
        conversationId: String,
        durationSec: Int?,
        isError: Bool
    ) -> CompletedResultItem? {
        let url = URL(fileURLWithPath: path)
        guard FileManager.default.fileExists(atPath: url.path) else { return nil }
        guard let tailText = readTailText(url: url, maxBytes: maxTailBytes) else { return nil }

        let lines = tailText.split(separator: "\n", omittingEmptySubsequences: true)
        var foundReply: String?
        var foundError: String?
        var foundPrompt: String?
        var foundTimestamp: Date?

        for rawLine in lines.reversed() {
            guard let data = rawLine.data(using: .utf8),
                  let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                continue
            }
            let type = (obj["type"] as? String) ?? ""

            if foundReply == nil && type == "PLANNER_RESPONSE" {
                if let content = obj["content"] as? String {
                    let trimmed = content.trimmingCharacters(in: .whitespacesAndNewlines)
                    if !trimmed.isEmpty {
                        foundReply = trimmed
                        foundTimestamp = parseISO8601(obj["created_at"] as? String)
                    }
                }
            } else if foundReply == nil && foundError == nil && type == "ERROR_MESSAGE" {
                if let err = obj["error"] as? String, !err.isEmpty {
                    foundError = err.trimmingCharacters(in: .whitespacesAndNewlines)
                } else if let msg = obj["user_message"] as? String, !msg.isEmpty {
                    foundError = msg.trimmingCharacters(in: .whitespacesAndNewlines)
                }
            } else if foundReply != nil && type == "USER_INPUT" {
                if let content = obj["content"] as? String {
                    let cleaned = cleanUserInput(content)
                    if !cleaned.isEmpty {
                        foundPrompt = cleaned
                        break
                    }
                }
            }
        }

        let finalReply = foundReply ?? (isError ? foundError : nil)
        guard let reply = finalReply, !reply.isEmpty else { return nil }
        let prompt = foundPrompt ?? cleanUserInput(fallbackPrompt ?? "")
        let cleanPrompt = stripMarkdownForPreview(prompt.isEmpty ? L10n.tr("state.currentConversation") : prompt)

        return CompletedResultItem(
            id: "\(conversationId)-\(Int((foundTimestamp ?? Date()).timeIntervalSince1970))",
            conversationId: conversationId,
            project: project,
            timestamp: foundTimestamp ?? Date(),
            durationSec: durationSec,
            promptText: cleanPrompt,
            replyText: reply,
            previewText: stripMarkdownForPreview(reply),
            isError: isError || (foundReply == nil && foundError != nil),
            transcriptPath: path
        )
    }

    static func loadRecentBrainResults(limit: Int = 10) -> [CompletedResultItem] {
        let brainDir = FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent(".gemini/antigravity/brain", isDirectory: true)
        let fm = FileManager.default
        guard let convDirs = try? fm.contentsOfDirectory(
            at: brainDir,
            includingPropertiesForKeys: [.isDirectoryKey],
            options: [.skipsHiddenFiles]
        ) else {
            return []
        }

        var transcriptFiles: [(url: URL, convId: String, modDate: Date)] = []
        for dir in convDirs {
            let logUrl = dir.appendingPathComponent(".system_generated/logs/transcript.jsonl")
            if fm.fileExists(atPath: logUrl.path) {
                let mod = (try? logUrl.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate) ?? Date.distantPast
                transcriptFiles.append((logUrl, dir.lastPathComponent, mod))
            }
        }

        transcriptFiles.sort { $0.modDate > $1.modDate }

        var results: [CompletedResultItem] = []
        for item in transcriptFiles.prefix(limit * 4) {
            if isInternalAgentConversation(transcriptPath: item.url.path) {
                continue
            }
            if let parsed = readLatestTurn(
                fromPath: item.url.path,
                fallbackPrompt: nil,
                project: "AGY",
                conversationId: item.convId,
                durationSec: nil,
                isError: false
            ) {
                results.append(parsed)
                if results.count >= limit { break }
            }
        }
        return results
    }

    static func stripMarkdownForPreview(_ raw: String) -> String {
        var s = raw
        // [label](url) -> label
        if let linkRegex = try? NSRegularExpression(pattern: "\\[([^\\]]+)\\]\\([^)]+\\)") {
            let range = NSRange(s.startIndex..<s.endIndex, in: s)
            s = linkRegex.stringByReplacingMatches(in: s, options: [], range: range, withTemplate: "$1")
        }
        // Remove markdown markers and collapse whitespace
        for token in ["**", "__", "`", "### ", "## ", "# ", "> "] {
            s = s.replacingOccurrences(of: token, with: "")
        }
        s = s.replacingOccurrences(of: "\r\n", with: " ")
        s = s.replacingOccurrences(of: "\n", with: " ")
        s = s.replacingOccurrences(of: "\t", with: " ")
        while s.contains("  ") {
            s = s.replacingOccurrences(of: "  ", with: " ")
        }
        return s.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private static func readTailText(url: URL, maxBytes: Int) -> String? {
        guard let handle = try? FileHandle(forReadingFrom: url) else { return nil }
        defer { try? handle.close() }
        let fileSize = (try? FileManager.default.attributesOfItem(atPath: url.path)[.size] as? NSNumber)?.intValue ?? 0
        if fileSize > maxBytes {
            try? handle.seek(toOffset: UInt64(fileSize - maxBytes))
        }
        let data = handle.readDataToEndOfFile()
        guard var text = String(data: data, encoding: .utf8) else { return nil }
        if fileSize > maxBytes, let firstNewline = text.firstIndex(of: "\n") {
            text = String(text[text.index(after: firstNewline)...])
        }
        return text
    }

    private static func cleanUserInput(_ raw: String) -> String {
        var s = raw
        if let start = s.range(of: "<USER_REQUEST>"), let end = s.range(of: "</USER_REQUEST>") {
            if start.upperBound <= end.lowerBound {
                s = String(s[start.upperBound..<end.lowerBound])
            }
        }
        return s.trimmingCharacters(in: .whitespacesAndNewlines)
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
}
