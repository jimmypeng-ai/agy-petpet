import AppKit
import CoreGraphics
import Foundation

enum SnapCorner: String, CaseIterable {
    case bottomRight
    case bottomLeft
    case topRight
    case topLeft

    var displayName: String {
        switch self {
        case .bottomRight: return L10n.tr("corner.bottomRight")
        case .bottomLeft: return L10n.tr("corner.bottomLeft")
        case .topRight: return L10n.tr("corner.topRight")
        case .topLeft: return L10n.tr("corner.topLeft")
        }
    }
}

final class WindowSnapper {
    private static let snapEnabledKey = "snapToAgyEnabledV2"
    private static let snapCornerKey = "snapToAgyCorner"
    private static let magneticSnapKey = "magneticSnapEnabledV2"

    private let defaults = UserDefaults.standard
    private var pinnedWindowId: CGWindowID?
    private var pauseTrackingUntil: Date = .distantPast

    var isSnapEnabled: Bool {
        didSet {
            defaults.set(isSnapEnabled, forKey: Self.snapEnabledKey)
            if !isSnapEnabled {
                customOffset = nil
                pinnedWindowId = nil
            }
        }
    }

    var corner: SnapCorner {
        didSet {
            defaults.set(corner.rawValue, forKey: Self.snapCornerKey)
        }
    }

    var magneticSnapEnabled: Bool {
        didSet {
            defaults.set(magneticSnapEnabled, forKey: Self.magneticSnapKey)
        }
    }

    private(set) var customOffset: NSPoint?

    init() {
        self.isSnapEnabled = defaults.bool(forKey: Self.snapEnabledKey)
        if let raw = defaults.string(forKey: Self.snapCornerKey), let c = SnapCorner(rawValue: raw) {
            self.corner = c
        } else {
            self.corner = .bottomRight
        }
        self.magneticSnapEnabled = defaults.bool(forKey: Self.magneticSnapKey)
    }

    func clearCustomOffset() {
        customOffset = nil
    }

    func noteSpaceOrAppTransition(cooldown: TimeInterval = 0.7) {
        pauseTrackingUntil = Date().addingTimeInterval(cooldown)
    }

    func isAntigravityFrontmost() -> Bool {
        guard let front = NSWorkspace.shared.frontmostApplication else { return false }
        let bid = (front.bundleIdentifier ?? "").lowercased()
        let name = (front.localizedName ?? "").lowercased()
        return bid.contains("antigravity") || name.contains("antigravity")
    }

    func isFullScreenOrSlidingWindow(_ cocoa: NSRect, on screen: NSScreen) -> Bool {
        let isFullScreen = cocoa.width >= screen.frame.width * 0.94 && cocoa.height >= screen.visibleFrame.height * 0.92
        let isSliding = cocoa.width >= screen.frame.width * 0.85 &&
            (cocoa.minX < screen.frame.minX - 4 || cocoa.maxX > screen.frame.maxX + 4)
        return isFullScreen || isSliding
    }

    func queryAntigravityWindowRect(allowOffscreenFallback: Bool = false) -> NSRect? {
        let apps = NSWorkspace.shared.runningApplications.filter { app in
            guard app.activationPolicy == .regular, !app.isHidden, !app.isTerminated else { return false }
            let bid = (app.bundleIdentifier ?? "").lowercased()
            let name = (app.localizedName ?? "").lowercased()
            return bid.contains("antigravity") || name.contains("antigravity")
        }
        let agyPids = Set(apps.map(\.processIdentifier))
        guard !agyPids.isEmpty else { return nil }

        if let visibleRect = findMainWindow(
            options: [.optionOnScreenOnly, .excludeDesktopElements],
            pids: agyPids,
            excludeSliding: true
        ) {
            return visibleRect
        }
        if allowOffscreenFallback {
            return findMainWindow(options: [.optionAll], pids: agyPids, excludeSliding: false)
        }
        return nil
    }

    private func findMainWindow(options: CGWindowListOption, pids: Set<pid_t>, excludeSliding: Bool) -> NSRect? {
        guard let list = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] else {
            return nil
        }
        let primaryH = NSScreen.screens.first(where: { $0.frame.origin == .zero })?.frame.height
            ?? NSScreen.screens.first?.frame.height
            ?? 900.0

        var candidates: [(id: CGWindowID, rect: NSRect, area: CGFloat)] = []

        for w in list {
            guard let pid = w[kCGWindowOwnerPID as String] as? pid_t, pids.contains(pid) else { continue }
            guard (w[kCGWindowLayer as String] as? Int) == 0 else { continue }
            let alpha = (w[kCGWindowAlpha as String] as? Double) ?? 1.0
            guard alpha > 0.25 else { continue }
            guard let winNum = w[kCGWindowNumber as String] as? UInt32 else { continue }
            guard let boundsDict = w[kCGWindowBounds as String] as? NSDictionary,
                  let qRect = CGRect(dictionaryRepresentation: boundsDict),
                  qRect.width >= 420 && qRect.height >= 280 else {
                continue
            }

            let cocoa = NSRect(
                x: qRect.origin.x,
                y: primaryH - (qRect.origin.y + qRect.height),
                width: qRect.width,
                height: qRect.height
            )
            guard let hostScreen = NSScreen.screens.first(where: { $0.frame.intersects(cocoa) }) else {
                continue
            }
            if excludeSliding {
                let isSliding = cocoa.width >= hostScreen.frame.width * 0.85 &&
                    (cocoa.minX < hostScreen.frame.minX - 4 || cocoa.maxX > hostScreen.frame.maxX + 4)
                if isSliding {
                    continue
                }
            }
            candidates.append((id: CGWindowID(winNum), rect: cocoa, area: cocoa.width * cocoa.height))
        }

        guard !candidates.isEmpty else {
            pinnedWindowId = nil
            return nil
        }

        if let pinned = pinnedWindowId, let match = candidates.first(where: { $0.id == pinned }) {
            return match.rect
        }

        if let largest = candidates.max(by: { $0.area < $1.area }) {
            pinnedWindowId = largest.id
            return largest.rect
        }
        return nil
    }

    func presetOrigin(for agyRect: NSRect, panelSize: NSSize, corner: SnapCorner) -> NSPoint {
        let visible = NSScreen.screens.first(where: { $0.frame.intersects(agyRect) })?.visibleFrame
            ?? NSScreen.main?.visibleFrame
            ?? agyRect

        let leftX = max(visible.minX + 6, agyRect.minX + 6)
        let rightX = min(visible.maxX - panelSize.width - 6, agyRect.maxX - panelSize.width - 6)
        let bottomY = max(visible.minY + 44, agyRect.minY + 44)
        let topY = max(bottomY, min(visible.maxY - panelSize.height - 8, agyRect.maxY - panelSize.height - 8))

        let clampedRightX = max(leftX, rightX)
        switch corner {
        case .bottomRight:
            return NSPoint(x: clampedRightX, y: bottomY)
        case .bottomLeft:
            return NSPoint(x: leftX, y: bottomY)
        case .topRight:
            return NSPoint(x: clampedRightX, y: topY)
        case .topLeft:
            return NSPoint(x: leftX, y: topY)
        }
    }

    func targetOrigin(panelSize: NSSize, allowOffscreenFallback: Bool = false) -> NSPoint? {
        guard isSnapEnabled else { return nil }
        if !allowOffscreenFallback {
            if Date() < pauseTrackingUntil || !isAntigravityFrontmost() {
                return nil
            }
        }
        guard let agyRect = queryAntigravityWindowRect(allowOffscreenFallback: allowOffscreenFallback) else {
            return nil
        }
        var pt = presetOrigin(for: agyRect, panelSize: panelSize, corner: corner)
        if let off = customOffset {
            pt.x += off.x
            pt.y += off.y
            let visible = NSScreen.screens.first(where: { $0.frame.intersects(agyRect) })?.visibleFrame
                ?? NSScreen.main?.visibleFrame
                ?? agyRect
            pt.x = max(visible.minX + 4, min(visible.maxX - panelSize.width - 4, pt.x))
            pt.y = max(visible.minY + 8, min(visible.maxY - panelSize.height - 4, pt.y))
        }
        return pt
    }

    func evaluateDragEnd(droppedOrigin: NSPoint, panelSize: NSSize) -> (targetOrigin: NSPoint?, toast: String?) {
        guard let agyRect = queryAntigravityWindowRect(allowOffscreenFallback: false) else {
            return (nil, nil)
        }

        if let hostScreen = NSScreen.screens.first(where: { $0.frame.intersects(agyRect) }),
           isFullScreenOrSlidingWindow(agyRect, on: hostScreen) {
            return (nil, nil)
        }

        var nearestCorner: SnapCorner = corner
        var minDist = CGFloat.greatestFiniteMagnitude
        var nearestPreset = droppedOrigin

        for c in SnapCorner.allCases {
            let candidate = presetOrigin(for: agyRect, panelSize: panelSize, corner: c)
            let dist = hypot(droppedOrigin.x - candidate.x, droppedOrigin.y - candidate.y)
            if dist < minDist {
                minDist = dist
                nearestCorner = c
                nearestPreset = candidate
            }
        }

        if isSnapEnabled {
            if minDist <= 68 {
                let changed = (corner != nearestCorner || customOffset != nil)
                corner = nearestCorner
                customOffset = nil
                return (
                    nearestPreset,
                    changed ? L10n.fmt("toast.snappedToAgy", ["corner": nearestCorner.displayName]) : nil
                )
            }

            let petCenter = NSPoint(x: droppedOrigin.x + panelSize.width / 2, y: droppedOrigin.y + panelSize.height / 2)
            if agyRect.insetBy(dx: -80, dy: -80).contains(petCenter) {
                corner = nearestCorner
                customOffset = NSPoint(x: droppedOrigin.x - nearestPreset.x, y: droppedOrigin.y - nearestPreset.y)
                return (nil, nil)
            } else {
                isSnapEnabled = false
                customOffset = nil
                return (nil, L10n.tr("toast.detachedFromAgy"))
            }
        } else if magneticSnapEnabled {
            if minDist <= 44 {
                isSnapEnabled = true
                corner = nearestCorner
                customOffset = nil
                return (nearestPreset, L10n.fmt("toast.snappedToAgy", ["corner": nearestCorner.displayName]))
            }
        }

        return (nil, nil)
    }
}
