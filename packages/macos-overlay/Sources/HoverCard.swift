import AppKit
import Foundation

struct SpringValue {
    var value: CGFloat
    var velocity: CGFloat = 0
    var target: CGFloat

    init(value: CGFloat = 0, target: CGFloat? = nil) {
        self.value = value
        self.target = target ?? value
    }

    var isSettled: Bool {
        abs(value - target) < 0.001 && abs(velocity) < 0.005
    }

    mutating func snap(to v: CGFloat) {
        value = v
        target = v
        velocity = 0
    }

    mutating func step(dt: TimeInterval, response: CGFloat = 0.25, dampingFraction: CGFloat = 0.92) {
        let clampedDt = min(max(0, CGFloat(dt)), 1.0 / 30.0)
        guard clampedDt > 0 else { return }

        let substeps = clampedDt > 0.012 ? 2 : 1
        let h = clampedDt / CGFloat(substeps)
        let omega = (2.0 * .pi) / max(0.05, response)
        let stiffness = omega * omega
        let damping = 2.0 * dampingFraction * omega

        for _ in 0..<substeps {
            let disp = value - target
            let accel = -stiffness * disp - damping * velocity
            velocity += accel * h
            value += velocity * h
        }

        if isSettled {
            value = target
            velocity = 0
        }
    }
}

enum CodexCardMode {
    case running(title: String, statusText: String, conversationId: String)
    case result(item: CompletedResultItem)
}

private final class CodexPillCanvasView: NSView, NSTextFieldDelegate {
    var mode: CodexCardMode = .running(title: "", statusText: L10n.tr("state.thinking"), conversationId: "") {
        didSet { needsDisplay = true }
    }
    var isFollowUpOpen = false {
        didSet {
            syncFollowUpVisibility()
            needsDisplay = true
        }
    }
    var followUpProgress: CGFloat = 0.0 {
        didSet {
            layoutFollowUpField()
            syncFollowUpAlpha()
            needsDisplay = true
        }
    }
    var appearProgress: CGFloat = 0.0 {
        didSet {
            syncFollowUpAlpha()
            needsDisplay = true
        }
    }
    var resultPageIndex: Int = 0 {
        didSet { needsDisplay = true }
    }
    var resultPageCount: Int = 1 {
        didSet { needsDisplay = true }
    }
    var isAnimating: Bool = false

    var hoveredButton: Int? {
        didSet {
            if oldValue != hoveredButton { needsDisplay = true }
        }
    }

    var onClose: (() -> Void)?
    var onToggleFollowUp: (() -> Void)?
    var onSubmitFollowUp: ((String) -> Void)?
    var onCancelFollowUp: (() -> Void)?
    var onStop: (() -> Void)?
    var onResultBodyClicked: (() -> Void)?
    var onRunningBodyClicked: (() -> Void)?
    var onPrevResult: (() -> Void)?
    var onNextResult: (() -> Void)?

    private let followUpField = PasteAwareTextField()
    private var trackingArea: NSTrackingArea?
    private var lastScrollFlipAt: Date = .distantPast

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
        wantsLayer = true
        setupFollowUpField()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        wantsLayer = true
        setupFollowUpField()
    }

    override var isFlipped: Bool { false }

    private func setupFollowUpField() {
        followUpField.isBordered = false
        followUpField.drawsBackground = false
        followUpField.focusRingType = .none
        followUpField.font = NSFont.systemFont(ofSize: 12.5, weight: .regular)
        followUpField.placeholderString = L10n.tr("hover.followUpPlaceholder")
        followUpField.delegate = self
        followUpField.isHidden = true
        if let cell = followUpField.cell as? NSTextFieldCell {
            cell.usesSingleLineMode = true
            cell.isScrollable = true
        }
        addSubview(followUpField)
    }

    func focusFollowUpField() {
        syncFollowUpVisibility()
        window?.makeFirstResponder(followUpField)
    }

    func clearFollowUpText() {
        followUpField.stringValue = ""
    }

    func refreshLocalization() {
        followUpField.placeholderString = L10n.tr("hover.followUpPlaceholder")
        needsDisplay = true
    }

    private func syncFollowUpVisibility() {
        if isFollowUpOpen {
            followUpField.isHidden = false
        } else if followUpProgress < 0.08 {
            followUpField.isHidden = true
        }
        layoutFollowUpField()
        syncFollowUpAlpha()
    }

    private func syncFollowUpAlpha() {
        let p = max(0, min(1, followUpProgress))
        let a = max(0, min(1, appearProgress))
        let innerAlpha = a * max(0, min(1, (p - 0.20) / 0.60))
        followUpField.alphaValue = innerAlpha
        if !isFollowUpOpen && p < 0.08 {
            followUpField.isHidden = true
        }
    }

    private func layoutFollowUpField() {
        let ir = followUpInnerPillRect()
        followUpField.frame = NSRect(x: ir.minX + 12, y: ir.midY - 8.5, width: max(60, ir.width - 24), height: 17)
    }

    override func setFrameSize(_ newSize: NSSize) {
        super.setFrameSize(newSize)
        layoutFollowUpField()
    }

    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        if let existing = trackingArea { removeTrackingArea(existing) }
        let area = NSTrackingArea(
            rect: bounds,
            options: [.mouseMoved, .mouseEnteredAndExited, .activeAlways, .inVisibleRect],
            owner: self,
            userInfo: nil
        )
        addTrackingArea(area)
        trackingArea = area
    }

    override func mouseMoved(with event: NSEvent) {
        let pt = convert(event.locationInWindow, from: nil)
        hoveredButton = hitTestButton(at: pt)
    }

    override func mouseExited(with event: NSEvent) {
        hoveredButton = nil
    }

    // Top edge stays pinned beneath the pet; bottom edge expands smoothly as followUpProgress 0 -> 1.
    func capsuleRect() -> NSRect {
        let a = max(0, min(1, appearProgress))
        let p = max(0, followUpProgress)
        let compactH: CGFloat = 52
        let expandedH: CGFloat = 90
        let h = max(44, compactH + (expandedH - compactH) * p)
        let w = bounds.width - 20
        let glideY = (1.0 - a) * 6.0
        let scale = 0.96 + 0.04 * a
        let sw = w * scale
        let sh = h * scale
        let capMaxY = bounds.height - 14 + glideY
        let x = 10 + (w - sw) / 2
        let y = capMaxY - sh
        return NSRect(x: x, y: y, width: sw, height: sh)
    }

    func interactiveHitRect() -> NSRect {
        let cap = capsuleRect()
        var rect = cap.union(closeButtonRect())
        if let pager = pagerPillRect() {
            rect = rect.union(pager)
        }
        return rect.insetBy(dx: -4, dy: -4)
    }

    func followUpInnerPillRect() -> NSRect {
        let cap = capsuleRect()
        return NSRect(x: cap.minX + 12, y: cap.minY + 10, width: max(60, cap.width - 24), height: 30)
    }

    func closeButtonRect() -> NSRect {
        let cap = capsuleRect()
        return NSRect(x: cap.minX - 4, y: cap.maxY - 11, width: 20, height: 20)
    }

    func pagerPillRect() -> NSRect? {
        guard case .result = mode, resultPageCount > 1 else { return nil }
        let cap = capsuleRect()
        return NSRect(x: cap.maxX - 58, y: cap.maxY - 11, width: 60, height: 20)
    }

    private var topRowCenterY: CGFloat {
        return capsuleRect().maxY - 26
    }

    func primaryRightButtonRect() -> NSRect {
        let cap = capsuleRect()
        return NSRect(x: cap.maxX - 40, y: topRowCenterY - 14, width: 28, height: 28)
    }

    func secondaryRightButtonRect() -> NSRect? {
        guard case .running = mode else { return nil }
        let r = primaryRightButtonRect()
        return NSRect(x: r.minX - 34, y: r.minY, width: 28, height: 28)
    }

    private func hitTestButton(at pt: NSPoint) -> Int? {
        if closeButtonRect().insetBy(dx: -4, dy: -4).contains(pt) { return 0 }
        if let pager = pagerPillRect(), pager.insetBy(dx: -2, dy: -3).contains(pt) {
            let leftRect = NSRect(x: pager.minX, y: pager.minY - 3, width: 20, height: pager.height + 6)
            let rightRect = NSRect(x: pager.maxX - 20, y: pager.minY - 3, width: 20, height: pager.height + 6)
            if leftRect.contains(pt) { return 3 }
            if rightRect.contains(pt) { return 4 }
        }
        if case .running = mode, let sec = secondaryRightButtonRect(), sec.contains(pt) {
            return 1 // follow-up (↵)
        }
        if primaryRightButtonRect().contains(pt) {
            return 2 // stop (■) when running, or follow-up (↵) when result
        }
        return nil
    }

    override func hitTest(_ point: NSPoint) -> NSView? {
        let pt = convert(point, from: superview)
        guard interactiveHitRect().contains(pt) else {
            return nil
        }
        return super.hitTest(point)
    }

    override func scrollWheel(with event: NSEvent) {
        guard case .result = mode, resultPageCount > 1 else {
            super.scrollWheel(with: event)
            return
        }
        let dx = event.scrollingDeltaX
        let dy = event.scrollingDeltaY
        if abs(dx) > abs(dy) && abs(dx) > 12 {
            let now = Date()
            if now.timeIntervalSince(lastScrollFlipAt) >= 0.22 {
                lastScrollFlipAt = now
                if dx < 0 {
                    onNextResult?()
                } else {
                    onPrevResult?()
                }
            }
            return
        }
        super.scrollWheel(with: event)
    }

    override func mouseUp(with event: NSEvent) {
        let pt = convert(event.locationInWindow, from: nil)
        if let hit = hitTestButton(at: pt) {
            switch hit {
            case 0:
                onClose?()
            case 1:
                onToggleFollowUp?()
            case 2:
                if case .running = mode {
                    onStop?()
                } else {
                    onToggleFollowUp?()
                }
            case 3:
                if resultPageIndex > 0 { onPrevResult?() }
            case 4:
                if resultPageIndex < resultPageCount - 1 { onNextResult?() }
            default:
                break
            }
            return
        }

        if let pager = pagerPillRect(), pager.contains(pt) {
            return
        }

        if isFollowUpOpen && followUpInnerPillRect().contains(pt) {
            focusFollowUpField()
            return
        }

        if capsuleRect().contains(pt) {
            if isFollowUpOpen {
                onCancelFollowUp?()
                return
            }
            if case .result = mode {
                onResultBodyClicked?()
            } else if case .running = mode {
                onRunningBodyClicked?()
            }
        }
    }

    // MARK: - NSTextFieldDelegate

    func control(_ control: NSControl, textView: NSTextView, doCommandBy commandSelector: Selector) -> Bool {
        if commandSelector == #selector(NSResponder.insertNewline(_:)) {
            let text = followUpField.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
            if !text.isEmpty {
                followUpField.stringValue = ""
                onSubmitFollowUp?(text)
            }
            return true
        }
        if commandSelector == #selector(NSResponder.cancelOperation(_:)) {
            onCancelFollowUp?()
            return true
        }
        return false
    }

    // MARK: - Drawing

    private func snap(_ v: CGFloat) -> CGFloat {
        return isAnimating ? v : (round(v * 2.0) / 2.0)
    }

    private func drawRightFadeMask(over rect: NSRect, fadeTo bg: NSColor) {
        let fadeW: CGFloat = min(28, rect.width * 0.32)
        guard fadeW > 2 else { return }
        let fadeRect = NSRect(x: rect.maxX - fadeW, y: rect.minY - 1, width: fadeW + 2, height: rect.height + 2)
        if let grad = NSGradient(starting: bg.withAlphaComponent(0.0), ending: bg) {
            grad.draw(in: fadeRect, angle: 0)
        }
    }

    override func draw(_ dirtyRect: NSRect) {
        super.draw(dirtyRect)
        guard let ctx = NSGraphicsContext.current?.cgContext else { return }
        ctx.clear(bounds)

        let a = max(0, min(1, appearProgress))
        guard a > 0.01 else { return }

        let p = max(0, min(1, followUpProgress))
        let isDark = effectiveAppearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
        let cap = capsuleRect()
        let cornerR = (52.0 / 2.0) + (20.0 - 52.0 / 2.0) * p
        let capPath = NSBezierPath(roundedRect: cap, xRadius: cornerR, yRadius: cornerR)

        let cardFill = isDark
            ? NSColor(calibratedRed: 0.11, green: 0.13, blue: 0.16, alpha: 0.98 * a)
            : NSColor(calibratedWhite: 0.995, alpha: 0.99 * a)

        NSGraphicsContext.saveGraphicsState()
        let shadow = NSShadow()
        shadow.shadowColor = NSColor(calibratedWhite: 0.0, alpha: (isDark ? 0.50 : 0.16) * a)
        shadow.shadowOffset = NSSize(width: 0, height: -2)
        shadow.shadowBlurRadius = 10
        shadow.set()
        cardFill.setFill()
        capPath.fill()
        NSGraphicsContext.restoreGraphicsState()

        let border = isDark
            ? NSColor(calibratedWhite: 1.0, alpha: 0.14 * a)
            : NSColor(calibratedWhite: 0.0, alpha: 0.07 * a)
        border.setStroke()
        capPath.lineWidth = 1
        capPath.stroke()

        // Clip internal content to morphing capsule so expanding inner pill never bleeds outside
        ctx.saveGState()
        capPath.addClip()

        let titleColor = (isDark ? NSColor.white : NSColor(calibratedRed: 0.09, green: 0.10, blue: 0.13, alpha: 1.0)).withAlphaComponent(a)
        let subColor = (isDark ? NSColor(calibratedWhite: 0.68, alpha: 1.0) : NSColor(calibratedRed: 0.44, green: 0.46, blue: 0.51, alpha: 1.0)).withAlphaComponent(a)
        let btnFill = isDark ? NSColor(calibratedWhite: 1.0, alpha: 0.10 * a) : NSColor(calibratedRed: 0.925, green: 0.933, blue: 0.950, alpha: a)
        let btnHoverFill = isDark ? NSColor(calibratedWhite: 1.0, alpha: 0.18 * a) : NSColor(calibratedRed: 0.87, green: 0.88, blue: 0.91, alpha: a)
        let btnActiveFill = isDark ? NSColor(calibratedWhite: 0.48, alpha: a) : NSColor(calibratedRed: 0.62, green: 0.64, blue: 0.67, alpha: a)
        let iconTint = (isDark ? NSColor(calibratedWhite: 0.86, alpha: 1.0) : NSColor(calibratedRed: 0.42, green: 0.44, blue: 0.49, alpha: 1.0)).withAlphaComponent(a)
        let cardSolidFill = isDark
            ? NSColor(calibratedRed: 0.11, green: 0.13, blue: 0.16, alpha: 1.0)
            : NSColor(calibratedWhite: 0.995, alpha: 1.0)

        let rowCenterY = topRowCenterY

        switch mode {
        case let .running(title, statusText, _):
            let secRect = secondaryRightButtonRect() ?? primaryRightButtonRect()
            let textLeft = cap.minX + 18
            let textRight = secRect.minX - 8
            let textW = max(50, textRight - textLeft)

            let titleRect = NSRect(x: textLeft, y: rowCenterY + 1, width: textW, height: 18)
            drawSingleLine(title, in: titleRect, font: .systemFont(ofSize: 13.5, weight: .semibold), color: titleColor)
            drawRightFadeMask(over: titleRect, fadeTo: cardSolidFill)

            let statusRect = NSRect(x: textLeft, y: rowCenterY - 17, width: textW, height: 16)
            drawSingleLine(statusText, in: statusRect, font: .systemFont(ofSize: 12, weight: .regular), color: subColor)
            drawRightFadeMask(over: statusRect, fadeTo: cardSolidFill)

            if let retRect = secondaryRightButtonRect() {
                let fill = isFollowUpOpen ? btnActiveFill : (hoveredButton == 1 ? btnHoverFill : btnFill)
                let tint = (isFollowUpOpen ? NSColor.white : iconTint).withAlphaComponent(a)
                fill.setFill()
                NSBezierPath(ovalIn: retRect).fill()
                drawRightAngleReturnArrow(in: retRect, tint: tint)
            }

            let stopRect = primaryRightButtonRect()
            (hoveredButton == 2 ? btnHoverFill : btnFill).setFill()
            NSBezierPath(ovalIn: stopRect).fill()
            drawSFSymbol("stop.fill", center: NSPoint(x: stopRect.midX, y: stopRect.midY), size: 10.5, weight: .medium, tint: iconTint)

        case let .result(item):
            let retRect = primaryRightButtonRect()
            let badgeSize: CGFloat = 15
            let badgeX = cap.minX + 16
            let badgeY = snap(rowCenterY + 2)
            let badgeRect = NSRect(x: badgeX, y: badgeY, width: badgeSize, height: badgeSize)

            let badgeColor = (item.isError
                ? NSColor(calibratedRed: 0.94, green: 0.27, blue: 0.27, alpha: 1.0)
                : NSColor(calibratedRed: 0.03, green: 0.72, blue: 0.36, alpha: 1.0)).withAlphaComponent(a)
            badgeColor.setFill()
            NSBezierPath(ovalIn: badgeRect).fill()
            drawSFSymbol(item.isError ? "exclamationmark" : "checkmark",
                         center: NSPoint(x: badgeRect.midX, y: badgeRect.midY),
                         size: 8.5,
                         weight: .bold,
                         tint: NSColor(calibratedWhite: 1.0, alpha: a))

            let titleLeft = badgeRect.maxX + 6
            let textRight = retRect.minX - 8
            let titleW = max(50, textRight - titleLeft)

            let titleRect = NSRect(x: titleLeft, y: rowCenterY, width: titleW, height: 18)
            drawSingleLine(item.promptText, in: titleRect, font: .systemFont(ofSize: 13.5, weight: .semibold), color: titleColor)
            drawRightFadeMask(over: titleRect, fadeTo: cardSolidFill)

            let previewLeft = cap.minX + 16
            let previewW = max(50, textRight - previewLeft)
            let previewRect = NSRect(x: previewLeft, y: rowCenterY - 17, width: previewW, height: 16)
            drawSingleLine(item.previewText, in: previewRect, font: .systemFont(ofSize: 12, weight: .regular), color: subColor)
            drawRightFadeMask(over: previewRect, fadeTo: cardSolidFill)

            let fill = isFollowUpOpen ? btnActiveFill : (hoveredButton == 2 ? btnHoverFill : btnFill)
            let tint = (isFollowUpOpen ? NSColor.white : iconTint).withAlphaComponent(a)
            fill.setFill()
            NSBezierPath(ovalIn: retRect).fill()
            drawRightAngleReturnArrow(in: retRect, tint: tint)
        }

        // Morphing inner follow-up input pill
        let innerAlpha = a * max(0, min(1, (p - 0.14) / 0.66))
        if innerAlpha > 0.01 {
            let inner = followUpInnerPillRect()
            let innerFill = isDark
                ? NSColor(calibratedWhite: 1.0, alpha: 0.12 * innerAlpha)
                : NSColor(calibratedRed: 0.89, green: 0.90, blue: 0.92, alpha: innerAlpha)
            innerFill.setFill()
            NSBezierPath(roundedRect: inner, xRadius: inner.height / 2, yRadius: inner.height / 2).fill()
            followUpField.textColor = titleColor
        }

        ctx.restoreGState()

        // Top-left perched × button
        let closeRect = closeButtonRect()
        NSGraphicsContext.saveGraphicsState()
        let closeShadow = NSShadow()
        closeShadow.shadowColor = NSColor(calibratedWhite: 0.0, alpha: (isDark ? 0.45 : 0.16) * a)
        closeShadow.shadowOffset = NSSize(width: 0, height: -1)
        closeShadow.shadowBlurRadius = 3
        closeShadow.set()
        let closeBg = hoveredButton == 0
            ? (isDark ? NSColor(calibratedRed: 0.24, green: 0.26, blue: 0.31, alpha: a) : NSColor(calibratedWhite: 0.94, alpha: a))
            : cardFill
        closeBg.setFill()
        NSBezierPath(ovalIn: closeRect).fill()
        NSGraphicsContext.restoreGraphicsState()

        border.setStroke()
        let closeRing = NSBezierPath(ovalIn: closeRect)
        closeRing.lineWidth = 0.8
        closeRing.stroke()

        drawSFSymbol("xmark", center: NSPoint(x: closeRect.midX, y: closeRect.midY), size: 8.5, weight: .bold, tint: titleColor)

        // Top-right symmetrical perched ‹ 1/N › pager pill
        if let pagerRect = pagerPillRect() {
            let pPath = NSBezierPath(roundedRect: pagerRect, xRadius: pagerRect.height / 2, yRadius: pagerRect.height / 2)
            NSGraphicsContext.saveGraphicsState()
            let pShadow = NSShadow()
            pShadow.shadowColor = NSColor(calibratedWhite: 0.0, alpha: (isDark ? 0.45 : 0.16) * a)
            pShadow.shadowOffset = NSSize(width: 0, height: -1)
            pShadow.shadowBlurRadius = 3
            pShadow.set()
            cardFill.setFill()
            pPath.fill()
            NSGraphicsContext.restoreGraphicsState()

            if hoveredButton == 3 && resultPageIndex > 0 {
                ctx.saveGState()
                pPath.addClip()
                let hl = NSRect(x: pagerRect.minX, y: pagerRect.minY, width: 20, height: pagerRect.height)
                (isDark ? NSColor(calibratedWhite: 1.0, alpha: 0.12 * a) : NSColor(calibratedWhite: 0.0, alpha: 0.06 * a)).setFill()
                hl.fill()
                ctx.restoreGState()
            } else if hoveredButton == 4 && resultPageIndex < resultPageCount - 1 {
                ctx.saveGState()
                pPath.addClip()
                let hl = NSRect(x: pagerRect.maxX - 20, y: pagerRect.minY, width: 20, height: pagerRect.height)
                (isDark ? NSColor(calibratedWhite: 1.0, alpha: 0.12 * a) : NSColor(calibratedWhite: 0.0, alpha: 0.06 * a)).setFill()
                hl.fill()
                ctx.restoreGState()
            }

            border.setStroke()
            pPath.lineWidth = 0.8
            pPath.stroke()

            let canPrev = resultPageIndex > 0
            let canNext = resultPageIndex < resultPageCount - 1
            let prevTint = titleColor.withAlphaComponent((canPrev ? 0.90 : 0.26) * a)
            let nextTint = titleColor.withAlphaComponent((canNext ? 0.90 : 0.26) * a)

            drawSFSymbol("chevron.left", center: NSPoint(x: pagerRect.minX + 10.5, y: pagerRect.midY), size: 8.0, weight: .bold, tint: prevTint)
            drawSFSymbol("chevron.right", center: NSPoint(x: pagerRect.maxX - 10.5, y: pagerRect.midY), size: 8.0, weight: .bold, tint: nextTint)

            let pageStr = "\(resultPageIndex + 1)/\(resultPageCount)" as NSString
            let pageAttrs: [NSAttributedString.Key: Any] = [
                .font: NSFont.monospacedDigitSystemFont(ofSize: 9.5, weight: .semibold),
                .foregroundColor: titleColor.withAlphaComponent(0.88 * a),
            ]
            let pSz = pageStr.size(withAttributes: pageAttrs)
            pageStr.draw(at: NSPoint(x: snap(pagerRect.midX - pSz.width / 2), y: snap(pagerRect.midY - pSz.height / 2 + 0.3)), withAttributes: pageAttrs)
        }
    }

    private func drawRightAngleReturnArrow(in rect: NSRect, tint: NSColor) {
        let cx = rect.midX
        let cy = rect.midY
        let path = NSBezierPath()
        path.lineWidth = 1.6
        path.lineCapStyle = .round
        path.lineJoinStyle = .round

        path.move(to: NSPoint(x: cx + 4.5, y: cy + 3.5))
        path.line(to: NSPoint(x: cx + 4.5, y: cy - 1.5))
        path.line(to: NSPoint(x: cx - 4.5, y: cy - 1.5))

        path.move(to: NSPoint(x: cx - 1.8, y: cy + 1.5))
        path.line(to: NSPoint(x: cx - 4.8, y: cy - 1.5))
        path.line(to: NSPoint(x: cx - 1.8, y: cy - 4.5))

        tint.setStroke()
        path.stroke()
    }

    private func drawSingleLine(_ text: String, in rect: NSRect, font: NSFont, color: NSColor) {
        let style = NSMutableParagraphStyle()
        style.lineBreakMode = .byClipping
        let attrs: [NSAttributedString.Key: Any] = [
            .font: font,
            .foregroundColor: color,
            .paragraphStyle: style,
        ]
        NSString(string: text).draw(in: rect, withAttributes: attrs)
    }

    private func drawSFSymbol(_ name: String, center: NSPoint, size: CGFloat, weight: NSFont.Weight, tint: NSColor) {
        let cfg = NSImage.SymbolConfiguration(pointSize: size, weight: weight)
        guard let base = NSImage(systemSymbolName: name, accessibilityDescription: nil)?.withSymbolConfiguration(cfg) else {
            return
        }
        let tinted = NSImage(size: base.size, flipped: false) { rect in
            base.draw(in: rect)
            tint.set()
            rect.fill(using: .sourceAtop)
            return true
        }
        let sz = tinted.size
        tinted.draw(in: NSRect(
            x: snap(center.x - sz.width / 2),
            y: snap(center.y - sz.height / 2),
            width: sz.width,
            height: sz.height
        ))
    }
}

final class HoverCardPanel: NSPanel {
    private let canvasView = CodexPillCanvasView()

    var onClose: (() -> Void)?
    var onSubmitFollowUp: ((String) -> Void)?
    var onStopClicked: (() -> Void)?
    var onResultBodyClicked: (() -> Void)?
    var onRunningBodyClicked: (() -> Void)?

    private var isShowingRunning = false
    private var runningTitle = ""
    private var runningStatus = ""
    private var runningConvId = ""
    private var resultItems: [CompletedResultItem] = []
    private var currentResultIndex: Int = 0
    private var displayedResultId: String?
    private var isFollowUpOpen = false
    private var isClosing = false

    private var appearSpring = SpringValue(value: 0, target: 0)
    private var followUpSpring = SpringValue(value: 0, target: 0)
    private var springTimer: Timer?
    private var lastSpringTickAt = Date()
    private var dismissCompletion: (() -> Void)?

    private let fixedWindowSize = NSSize(width: 298, height: 124)

    var isFollowUpExpanded: Bool { isFollowUpOpen }
    var isClosingCard: Bool { isClosing }
    var currentSelectedResult: CompletedResultItem? {
        guard !isShowingRunning, currentResultIndex >= 0, currentResultIndex < resultItems.count else {
            return nil
        }
        return resultItems[currentResultIndex]
    }

    init() {
        super.init(
            contentRect: NSRect(origin: .zero, size: NSSize(width: 298, height: 124)),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        isFloatingPanel = true
        level = .statusBar
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
        becomesKeyOnlyIfNeeded = false
        isOpaque = false
        backgroundColor = .clear
        hasShadow = false
        hidesOnDeactivate = false

        canvasView.frame = NSRect(origin: .zero, size: fixedWindowSize)
        canvasView.autoresizingMask = [.width, .height]
        canvasView.onClose = { [weak self] in
            self?.setFollowUpOpen(false)
            self?.onClose?()
        }
        canvasView.onToggleFollowUp = { [weak self] in
            guard let self = self else { return }
            self.setFollowUpOpen(!self.isFollowUpOpen)
        }
        canvasView.onSubmitFollowUp = { [weak self] text in
            self?.onSubmitFollowUp?(text)
        }
        canvasView.onCancelFollowUp = { [weak self] in
            self?.setFollowUpOpen(false)
        }
        canvasView.onStop = { [weak self] in
            self?.setFollowUpOpen(false)
            self?.onStopClicked?()
        }
        canvasView.onResultBodyClicked = { [weak self] in
            self?.setFollowUpOpen(false)
            self?.onResultBodyClicked?()
        }
        canvasView.onRunningBodyClicked = { [weak self] in
            self?.onRunningBodyClicked?()
        }
        canvasView.onPrevResult = { [weak self] in
            self?.stepResultPage(delta: -1)
        }
        canvasView.onNextResult = { [weak self] in
            self?.stepResultPage(delta: 1)
        }

        contentView = canvasView
    }

    override var canBecomeKey: Bool { isFollowUpOpen }
    override var canBecomeMain: Bool { false }

    var showingRunningState: Bool { isShowingRunning }
    var activeConversationId: String { runningConvId }

    func activeCapsuleScreenRect() -> NSRect {
        let local = canvasView.interactiveHitRect()
        return convertToScreen(canvasView.convert(local, to: nil))
    }

    func showRunning(title: String, statusText: String, conversationId: String, preserveFollowUp: Bool = false) {
        isClosing = false
        isShowingRunning = true
        displayedResultId = nil
        runningTitle = title
        runningStatus = statusText
        runningConvId = conversationId
        if !preserveFollowUp {
            setFollowUpOpen(false, animated: isVisible)
        }
        canvasView.mode = .running(title: title, statusText: statusText, conversationId: conversationId)
    }

    func updateRunningStatus(_ statusText: String) {
        guard isShowingRunning, !isClosing else { return }
        if runningStatus == statusText { return }
        runningStatus = statusText
        canvasView.mode = .running(title: runningTitle, statusText: statusText, conversationId: runningConvId)
    }

    func showLatestResult(_ items: [CompletedResultItem], resetToFirst: Bool = false) {
        guard !isClosing else { return }
        if items.isEmpty {
            resultItems = [CompletedResultItem(
                id: "empty",
                conversationId: "",
                project: "AGY",
                timestamp: Date(),
                durationSec: nil,
                promptText: L10n.tr("hover.emptyResultTitle"),
                replyText: "",
                previewText: L10n.tr("hover.emptyResultPreview"),
                isError: false,
                transcriptPath: nil
            )]
        } else {
            resultItems = items
        }

        let switchedFromRunning = isShowingRunning
        if resetToFirst || switchedFromRunning {
            currentResultIndex = 0
        } else if let curId = displayedResultId,
                  let matchingIdx = resultItems.firstIndex(where: { $0.id == curId }) {
            currentResultIndex = matchingIdx
        } else {
            currentResultIndex = min(currentResultIndex, max(0, resultItems.count - 1))
        }

        let targetItem = resultItems[currentResultIndex]
        let resultChanged = (displayedResultId != targetItem.id)
        isShowingRunning = false
        displayedResultId = targetItem.id

        canvasView.resultPageCount = resultItems.count
        canvasView.resultPageIndex = currentResultIndex

        if switchedFromRunning {
            setFollowUpOpen(false, animated: isVisible)
        } else if resultChanged && !isFollowUpOpen {
            setFollowUpOpen(false, animated: false)
        }

        if resultChanged || switchedFromRunning {
            canvasView.mode = .result(item: targetItem)
        }
    }

    func refreshLocalization() {
        canvasView.refreshLocalization()
        if !isShowingRunning, displayedResultId == "empty" {
            let emptyItem = CompletedResultItem(
                id: "empty",
                conversationId: "",
                project: "AGY",
                timestamp: Date(),
                durationSec: nil,
                promptText: L10n.tr("hover.emptyResultTitle"),
                replyText: "",
                previewText: L10n.tr("hover.emptyResultPreview"),
                isError: false,
                transcriptPath: nil
            )
            resultItems = [emptyItem]
            canvasView.mode = .result(item: emptyItem)
        }
    }

    func stepResultPage(delta: Int) {
        guard !isShowingRunning, resultItems.count > 1, !isClosing else { return }
        let nextIndex = max(0, min(resultItems.count - 1, currentResultIndex + delta))
        guard nextIndex != currentResultIndex else { return }

        currentResultIndex = nextIndex
        let targetItem = resultItems[currentResultIndex]
        displayedResultId = targetItem.id
        if isFollowUpOpen {
            setFollowUpOpen(false, animated: true)
        }
        canvasView.resultPageCount = resultItems.count
        canvasView.resultPageIndex = currentResultIndex
        canvasView.mode = .result(item: targetItem)
    }

    func presentAnimated(under petFrame: NSRect) {
        isClosing = false
        dismissCompletion = nil
        positionUnderPet(petFrame: petFrame)
        alphaValue = 1.0
        if !isVisible {
            appearSpring.snap(to: 0.0)
            canvasView.appearProgress = 0.0
            orderFrontRegardless()
        }
        appearSpring.target = 1.0
        ensureSpringTimerRunning()
    }

    func dismissAnimated(completion: (() -> Void)? = nil) {
        guard isVisible else {
            isClosing = false
            setFollowUpOpen(false, animated: false)
            appearSpring.snap(to: 0.0)
            completion?()
            return
        }
        isClosing = true
        dismissCompletion = completion
        setFollowUpOpen(false, animated: true)
        appearSpring.target = 0.0
        ensureSpringTimerRunning()
    }

    func setFollowUpOpen(_ open: Bool, animated: Bool = true) {
        guard open != isFollowUpOpen else {
            if open && isVisible && !isClosing {
                makeKeyAndOrderFront(nil)
                canvasView.focusFollowUpField()
            }
            return
        }
        isFollowUpOpen = open
        canvasView.isFollowUpOpen = open
        if !open {
            canvasView.clearFollowUpText()
            resignKey()
        }

        followUpSpring.target = open ? 1.0 : 0.0
        if animated && isVisible {
            ensureSpringTimerRunning()
        } else {
            followUpSpring.snap(to: followUpSpring.target)
            canvasView.followUpProgress = followUpSpring.value
        }

        if open && !isClosing {
            makeKeyAndOrderFront(nil)
            canvasView.focusFollowUpField()
        }
    }

    func positionUnderPet(petFrame: NSRect) {
        let screen = NSScreen.screens.first(where: { $0.frame.intersects(petFrame) })?.visibleFrame
            ?? NSScreen.main?.visibleFrame
            ?? NSRect(x: 0, y: 0, width: 1280, height: 800)

        var x = petFrame.midX - fixedWindowSize.width / 2
        x = max(screen.minX + 8, min(screen.maxX - fixedWindowSize.width - 8, x))

        var y = petFrame.minY + 40 - fixedWindowSize.height
        let minAllowedY = screen.minY - 16
        if y < minAllowedY {
            // If pet is dragged extremely low onto the bottom edge, place capsule above the pet instead of covering its face
            if petFrame.minY < screen.minY + 26 {
                y = min(screen.maxY - fixedWindowSize.height - 4, petFrame.maxY - 22)
            } else {
                y = minAllowedY
            }
        }
        setFrame(NSRect(origin: NSPoint(x: x, y: y), size: fixedWindowSize), display: false)
    }

    private func ensureSpringTimerRunning() {
        canvasView.isAnimating = true
        guard springTimer == nil else { return }
        lastSpringTickAt = Date()
        let timer = Timer(timeInterval: 1.0 / 120.0, repeats: true) { [weak self] _ in
            self?.stepSprings()
        }
        RunLoop.main.add(timer, forMode: .common)
        springTimer = timer
    }

    private func stepSprings() {
        let now = Date()
        let dt = max(1.0 / 240.0, min(0.033, now.timeIntervalSince(lastSpringTickAt)))
        lastSpringTickAt = now

        appearSpring.step(dt: dt, response: isClosing ? 0.18 : 0.23, dampingFraction: 0.94)
        followUpSpring.step(dt: dt, response: 0.25, dampingFraction: 0.90)

        canvasView.appearProgress = appearSpring.value
        canvasView.followUpProgress = followUpSpring.value

        let allSettled = appearSpring.isSettled && followUpSpring.isSettled
        if allSettled {
            canvasView.isAnimating = false
            springTimer?.invalidate()
            springTimer = nil

            if isClosing && appearSpring.target == 0.0 {
                isClosing = false
                orderOut(nil)
                let cb = dismissCompletion
                dismissCompletion = nil
                cb?()
            }
        }
    }
}
