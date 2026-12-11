import AppKit
import Foundation
import QuartzCore

enum DockMode {
    case icons
    case composer
    case voice
}

private final class PassThroughForegroundHUDView: NSView {
    var onDraw: ((CGContext) -> Void)?

    override var isFlipped: Bool { false }

    override func hitTest(_ point: NSPoint) -> NSView? {
        return nil
    }

    override func draw(_ dirtyRect: NSRect) {
        super.draw(dirtyRect)
        guard let ctx = NSGraphicsContext.current?.cgContext else { return }
        ctx.clear(bounds)
        onDraw?(ctx)
    }
}

private final class PassThrough25DSpriteView: NSView {
    private let perspectiveLayer = CALayer()
    private let depthBackLayer2 = CALayer()
    private let depthBackLayer1 = CALayer()
    private let mainSpriteLayer = CALayer()
    private let sheenGradientLayer = CAGradientLayer()
    private let sheenMaskLayer = CALayer()

    override var isFlipped: Bool { false }
    override var isOpaque: Bool { false }

    override func hitTest(_ point: NSPoint) -> NSView? {
        return nil
    }

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
        setupLayers()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        setupLayers()
    }

    private func setupLayers() {
        wantsLayer = true
        layerContentsRedrawPolicy = .onSetNeedsDisplay
        let root = CALayer()
        root.masksToBounds = false
        root.backgroundColor = NSColor.clear.cgColor
        self.layer = root

        var persp = CATransform3DIdentity
        persp.m34 = -1.0 / 340.0
        perspectiveLayer.sublayerTransform = persp
        perspectiveLayer.masksToBounds = false
        root.addSublayer(perspectiveLayer)

        for slice in [depthBackLayer2, depthBackLayer1, mainSpriteLayer] {
            slice.contentsGravity = .resize
            slice.masksToBounds = false
            perspectiveLayer.addSublayer(slice)
        }

        depthBackLayer2.opacity = 0.16
        depthBackLayer1.opacity = 0.28

        sheenGradientLayer.colors = [
            NSColor(calibratedWhite: 1.0, alpha: 0.0).cgColor,
            NSColor(calibratedWhite: 1.0, alpha: 0.24).cgColor,
            NSColor(calibratedWhite: 1.0, alpha: 0.0).cgColor,
        ]
        sheenGradientLayer.locations = [0.15, 0.5, 0.85]
        sheenGradientLayer.mask = sheenMaskLayer
        mainSpriteLayer.addSublayer(sheenGradientLayer)
    }

    override func layout() {
        super.layout()
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        perspectiveLayer.frame = bounds
        CATransaction.commit()
    }

    func update(
        texture: CGImage,
        isPixelCrisp: Bool,
        drawW: CGFloat,
        drawH: CGFloat,
        footX: CGFloat,
        footY: CGFloat,
        pose: PetPose
    ) {
        let safeW = max(1, drawW)
        let safeH = max(1, drawH)
        let pivotH = safeH * 0.54
        let anchorY = pivotH / safeH
        let filter: CALayerContentsFilter = isPixelCrisp ? .nearest : .trilinear

        CATransaction.begin()
        CATransaction.setDisableActions(true)

        perspectiveLayer.frame = bounds
        perspectiveLayer.opacity = Float(max(0.0, min(1.0, pose.spriteAlpha)))

        let pos = CGPoint(x: footX + pose.offsetX, y: footY + pose.offsetY + pivotH * pose.scaleY)
        let cardBounds = CGRect(x: 0, y: 0, width: safeW, height: safeH)

        var baseT = CATransform3DIdentity
        baseT = CATransform3DTranslate(baseT, 0, 0, pose.depthOffsetZ)
        baseT = CATransform3DRotate(baseT, pose.pitchRadX, 1, 0, 0)
        baseT = CATransform3DRotate(baseT, pose.yawRadY, 0, 1, 0)
        baseT = CATransform3DRotate(baseT, pose.bodyTiltRad, 0, 0, 1)
        let flipFactor: CGFloat = pose.flipX ? -1.0 : 1.0
        baseT = CATransform3DScale(baseT, pose.scaleX * flipFactor, pose.scaleY, 1.0)
        if abs(pose.footShearX) > 0.0001 {
            var shearT = CATransform3DIdentity
            shearT.m21 = pose.footShearX
            baseT = CATransform3DConcat(shearT, baseT)
        }

        mainSpriteLayer.contents = texture
        mainSpriteLayer.magnificationFilter = filter
        mainSpriteLayer.minificationFilter = filter
        mainSpriteLayer.bounds = cardBounds
        mainSpriteLayer.anchorPoint = CGPoint(x: 0.5, y: anchorY)
        mainSpriteLayer.position = pos
        mainSpriteLayer.zPosition = 2
        mainSpriteLayer.transform = baseT

        // Subtle acrylic/clay thickness backing slices revealed when yaw/pitch tilts
        let reliefX = -sin(pose.yawRadY) * 4.5
        let reliefY = sin(pose.pitchRadX) * 3.5

        depthBackLayer1.contents = texture
        depthBackLayer1.magnificationFilter = filter
        depthBackLayer1.minificationFilter = filter
        depthBackLayer1.bounds = cardBounds
        depthBackLayer1.anchorPoint = CGPoint(x: 0.5, y: anchorY)
        depthBackLayer1.position = pos
        depthBackLayer1.zPosition = -2
        depthBackLayer1.transform = CATransform3DTranslate(baseT, reliefX, reliefY, -3.5)

        depthBackLayer2.contents = texture
        depthBackLayer2.magnificationFilter = filter
        depthBackLayer2.minificationFilter = filter
        depthBackLayer2.bounds = cardBounds
        depthBackLayer2.anchorPoint = CGPoint(x: 0.5, y: anchorY)
        depthBackLayer2.position = pos
        depthBackLayer2.zPosition = -4
        depthBackLayer2.transform = CATransform3DTranslate(baseT, reliefX * 1.9, reliefY * 1.9, -7.0)

        sheenGradientLayer.frame = cardBounds
        sheenMaskLayer.frame = cardBounds
        sheenMaskLayer.contents = texture
        sheenMaskLayer.magnificationFilter = filter
        let shift = pose.sheenOffset * 0.35
        sheenGradientLayer.startPoint = CGPoint(x: max(0.0, 0.12 + shift), y: 0.0)
        sheenGradientLayer.endPoint = CGPoint(x: min(1.0, 0.88 + shift), y: 1.0)
        let angleMag = min(1.0, abs(pose.yawRadY) * 2.2 + abs(pose.pitchRadX) * 1.6)
        sheenGradientLayer.opacity = Float(0.22 + 0.55 * angleMag)

        CATransaction.commit()
    }
}

final class PetView: NSView, NSTextFieldDelegate {
    var skin: LoadedSkin? {
        didSet {
            frameIndex = 0
            gifFrameIndex = 0
            gifFrameElapsed = 0
            syncChoreographerArchetype()
            needsDisplay = true
        }
    }
    var archetypeOverride: PetInteractionArchetype? {
        didSet {
            syncChoreographerArchetype()
        }
    }
    var homeOriginHint: NSPoint?
    var snapshot = ActiveOverlaySnapshot(state: .idle, bubble: nil, activeSessionCount: 0, unreadCount: 0, hasUnreadError: false) {
        didSet {
            if oldValue.state != snapshot.state {
                frameIndex = 0
            }
            if oldValue.state != snapshot.state || oldValue.isSleeping != snapshot.isSleeping {
                choreographer.notifyStateChanged(
                    from: oldValue.state,
                    to: snapshot.state,
                    wasSleeping: oldValue.isSleeping,
                    isSleeping: snapshot.isSleeping
                )
            }
            needsDisplay = true
        }
    }
    var showBubble = true {
        didSet { needsDisplay = true }
    }
    var gazeFollowEnabled = false
    var alwaysShowDock = false {
        didSet { needsDisplay = true }
    }
    var pixelCrispMode = false {
        didSet { needsDisplay = true }
    }
    var isNotificationCardOpen = false {
        didSet { needsDisplay = true }
    }
    var suppressDockAndBubble = false {
        didSet { needsDisplay = true }
    }
    var composerPlaceholder = L10n.tr("composer.placeholder") {
        didSet { syncComposerVisibility() }
    }

    var dockMode: DockMode = .icons {
        didSet {
            syncComposerVisibility()
            needsDisplay = true
        }
    }
    var selectedModelAlias = "flash" {
        didSet { needsDisplay = true }
    }
    var voiceAudioLevel: CGFloat = 0 {
        didSet { needsDisplay = true }
    }
    var isVoiceListening = false {
        didSet { needsDisplay = true }
    }
    private(set) var isShowingPopupMenu = false
    private(set) var isPresentingModalPanel = false

    let composerContext = ComposerContextState()

    var frameIndex = 0
    var gifFrameIndex = 0
    var gifFrameElapsed: TimeInterval = 0
    var animClock: Double = 0
    var petVisualSize: CGFloat = 104

    // Smooth 60fps spring animation progress values
    private var visSpring = SpringValue(value: 0.0, target: 0.0)
    private var expandSpring = SpringValue(value: 0.0, target: 0.0)

    let choreographer = PetChoreographer()
    private let spriteCache = SupersampledSpriteCache()
    private let stage25DView = PassThrough25DSpriteView()
    private let scene3DView = PetScene3DView(frame: .zero, options: nil)
    private let foregroundHUDView = PassThroughForegroundHUDView()
    private var lastRenderedPose = PetPose()
    private var lastRenderedPetRect: NSRect = .zero
    private var lastHeadMetrics: (headX: CGFloat, headTopY: CGFloat, drawRect: CGRect?) = (0, 0, nil)

    var isDraggingPet: Bool { choreographer.isDraggingPet }
    var currentScreenExcursion: NSPoint { choreographer.currentScreenOffset }
    var dockVisibility: CGFloat { visSpring.value }
    var expandProgress: CGFloat { expandSpring.value }

    private func syncChoreographerArchetype() {
        if let ov = archetypeOverride {
            choreographer.activeArchetype = ov
        } else if let s = skin {
            choreographer.activeArchetype = PetInteractionArchetype.defaultArchetype(
                skinId: s.id,
                displayName: s.displayName,
                theme: s.theme
            )
        }
        if let s = skin {
            choreographer.activeLocomotionProfile = PetLocomotionProfile.defaultProfile(
                skinId: s.id,
                displayName: s.displayName,
                theme: s.theme
            )
        }
    }

    func computeScreenRoomHints() -> ScreenRoomHints {
        guard let win = window else { return ScreenRoomHints() }
        let anchorOrigin = homeOriginHint ?? win.frame.origin
        let panelW = win.frame.width
        let panelH = win.frame.height
        let probeFrame = NSRect(origin: anchorOrigin, size: NSSize(width: panelW, height: panelH))
        let screen = NSScreen.screens.first(where: { $0.frame.intersects(probeFrame) })
            ?? win.screen
            ?? NSScreen.main
        guard let vf = screen?.visibleFrame else { return ScreenRoomHints() }
        return ScreenRoomHints(
            left: max(0, anchorOrigin.x - vf.minX),
            right: max(0, vf.maxX - (anchorOrigin.x + panelW)),
            up: max(0, vf.maxY - (anchorOrigin.y + panelH))
        )
    }

    var isTransitioningDock: Bool {
        let visTarget = targetDockVisibility
        let expTarget = targetExpandProgress
        return abs(visSpring.value - visTarget) > 0.001
            || abs(visSpring.velocity) > 0.005
            || abs(expandSpring.value - expTarget) > 0.001
            || abs(expandSpring.velocity) > 0.005
    }

    var isActivelyAnimating: Bool {
        return choreographer.hasActiveAnimation
    }

    var onContextMenuRequested: ((NSEvent) -> Void)?
    var onComposeClicked: (() -> Void)?
    var onVoiceClicked: (() -> Void)?
    var onBellClicked: (() -> Void)?
    var onFocusAGY: (() -> Void)?
    var onUserInteracted: (() -> Void)?
    var onPetted: (() -> Void)?
    var onDragMoved: ((NSRect) -> Void)?
    var onDragEnded: ((NSPoint) -> Void)?
    var onSubmitPrompt: ((String, String) -> Void)?
    var onCancelComposer: (() -> Void)?
    var onStopVoiceRequested: (() -> Void)?
    var onModelChanged: ((String) -> Void)?
    var onSubmitComposer: ((String, String, String?, String, Bool) -> Void)?
    var onHandOffToAgy: ((String) -> Void)?
    var onDropRevealComposer: (() -> Void)?
    var recentConversationsProvider: (() -> [RemoteConversationSummary])?
    var completedResultsProvider: (() -> [CompletedResultItem])?
    var knownProjectsProvider: (() -> [String])?

    private var trackingArea: NSTrackingArea?
    private var isHovering = false
    private var hoveredDockIndex: Int?
    private var lastMouseLocation: NSPoint = NSEvent.mouseLocation
    private var lastMouseMovedAt: Date = .distantPast
    private var dragStartMouseInScreen: NSPoint?
    private var dragStartWindowOrigin: NSPoint?
    private var didDrag = false
    private var dockModeAtMouseDown: DockMode = .icons
    private var symbolCache: [String: NSImage] = [:]

    private let promptField = PasteAwareTextField()

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
        wantsLayer = true
        registerForDraggedTypes([.fileURL, .png, .tiff])
        setupLayerHosts()
        setupPromptField()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        wantsLayer = true
        registerForDraggedTypes([.fileURL, .png, .tiff])
        setupLayerHosts()
        setupPromptField()
    }

    private func setupLayerHosts() {
        stage25DView.frame = bounds
        stage25DView.autoresizingMask = [.width, .height]
        addSubview(stage25DView)

        scene3DView.frame = bounds
        scene3DView.autoresizingMask = [.width, .height]
        scene3DView.isHidden = true
        addSubview(scene3DView)

        foregroundHUDView.frame = bounds
        foregroundHUDView.autoresizingMask = [.width, .height]
        foregroundHUDView.onDraw = { [weak self] ctx in
            self?.drawForegroundHUD(ctx: ctx)
        }
        addSubview(foregroundHUDView)
    }

    override var needsDisplay: Bool {
        get { super.needsDisplay }
        set {
            super.needsDisplay = newValue
            if newValue {
                foregroundHUDView.needsDisplay = true
            }
        }
    }

    override func setNeedsDisplay(_ invalidRect: NSRect) {
        super.setNeedsDisplay(invalidRect)
        foregroundHUDView.setNeedsDisplay(invalidRect)
    }

    override var isFlipped: Bool { false }

    private func setupPromptField() {
        promptField.isBordered = false
        promptField.drawsBackground = false
        promptField.focusRingType = .none
        promptField.font = NSFont.systemFont(ofSize: 12.5, weight: .regular)
        promptField.placeholderString = L10n.tr("composer.placeholder")
        promptField.delegate = self
        promptField.isHidden = true
        if let cell = promptField.cell as? NSTextFieldCell {
            cell.usesSingleLineMode = true
            cell.isScrollable = true
        }
        promptField.onInterceptPaste = { [weak self] in
            guard let self = self else { return false }
            let pb = NSPasteboard.general
            let hasString = (pb.string(forType: .string)?.isEmpty == false)
            if !hasString && self.composerContext.pasteboardHasImageOrFiles(pb) {
                return self.composerContext.attachClipboardImageOrFiles()
            }
            return false
        }
        composerContext.onChange = { [weak self] in
            self?.needsDisplay = true
        }
        addSubview(promptField)
    }

    func setPromptText(_ text: String) {
        promptField.stringValue = text
        needsDisplay = true
    }

    func focusPromptInput() {
        syncComposerVisibility()
        window?.makeFirstResponder(promptField)
    }

    func refreshLocalization() {
        composerPlaceholder = L10n.tr("composer.placeholder")
        syncComposerVisibility()
        needsDisplay = true
    }

    private func syncComposerVisibility() {
        let editing = (dockMode == .composer || dockMode == .voice)
        if !editing {
            promptField.isHidden = true
        }
        if dockMode == .voice {
            promptField.placeholderString = isVoiceListening
                ? L10n.tr("voice.listeningPlaceholder")
                : L10n.tr("voice.confirmPlaceholder")
        } else {
            promptField.placeholderString = composerPlaceholder
        }
        layoutPromptField()
    }

    private func layoutPromptField() {
        let dr = wideDockRect()
        let fieldX = dr.minX + 36
        let fieldW = max(70, dr.width - 72)
        let fieldH: CGFloat = 18
        promptField.frame = NSRect(x: fieldX, y: dr.midY - fieldH / 2 - 0.5, width: fieldW, height: fieldH)
    }

    override func setFrameSize(_ newSize: NSSize) {
        super.setFrameSize(newSize)
        layoutPromptField()
    }

    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        if let existing = trackingArea {
            removeTrackingArea(existing)
        }
        let area = NSTrackingArea(
            rect: bounds,
            options: [.mouseEnteredAndExited, .mouseMoved, .activeAlways, .inVisibleRect],
            owner: self,
            userInfo: nil
        )
        addTrackingArea(area)
        trackingArea = area
    }

    private func interactivePetHitRect() -> NSRect {
        return PetPointerRegion.bounds(in: bounds, visualSize: petVisualSize,
            artwork: lastHeadMetrics.drawRect,
            offset: CGPoint(x: lastRenderedPose.offsetX, y: lastRenderedPose.offsetY))
    }

    private func petTouchZoneRect() -> NSRect { interactivePetHitRect() }

    func capturesPointer(atScreenPoint point: NSPoint) -> Bool {
        guard let win = window, win.isVisible else { return false }
        if isShowingPopupMenu || isPresentingModalPanel || dragStartMouseInScreen != nil { return true }
        let local = convert(win.convertPoint(fromScreen: point), from: nil)
        return isPointNearInteractiveZone(local)
    }

    private func isPointNearInteractiveZone(_ pt: NSPoint) -> Bool {
        if interactivePetHitRect().contains(pt) {
            return true
        }
        if dockVisibility > 0.05 && currentAnimatedDockRect().insetBy(dx: -2, dy: -2).contains(pt) {
            return true
        }
        return false
    }

    override func mouseEntered(with event: NSEvent) {
        let pt = convert(event.locationInWindow, from: nil)
        isHovering = isPointNearInteractiveZone(pt)
        updateHoveredDock(with: event)
        needsDisplay = true
    }

    override func mouseMoved(with event: NSEvent) {
        let pt = convert(event.locationInWindow, from: nil)
        let nextHover = isPointNearInteractiveZone(pt)
        if nextHover != isHovering {
            isHovering = nextHover
            needsDisplay = true
        }
        updateHoveredDock(with: event)
    }

    override func mouseExited(with event: NSEvent) {
        guard let win = window else {
            isHovering = false
            hoveredDockIndex = nil
            needsDisplay = true
            return
        }
        let localPt = convert(win.convertPoint(fromScreen: NSEvent.mouseLocation), from: nil)
        if !petTouchZoneRect().contains(localPt) {
            isHovering = false
            hoveredDockIndex = nil
            choreographer.clearTouchTargets()
            needsDisplay = true
        }
    }

    func pollMouseActivity(dt: TimeInterval) {
        let cur = NSEvent.mouseLocation
        let now = Date()
        if hypot(cur.x - lastMouseLocation.x, cur.y - lastMouseLocation.y) > 2.0 {
            lastMouseLocation = cur
            lastMouseMovedAt = now
        }

        guard let win = window,
              win.isVisible,
              !win.ignoresMouseEvents,
              !isShowingPopupMenu,
              !isPresentingModalPanel else {
            choreographer.clearTouchTargets()
            return
        }

        let nearWindow = win.frame.insetBy(dx: -36, dy: -36).contains(cur)
        if !nearWindow && !isHovering && hoveredDockIndex == nil && !choreographer.hasActiveAnimation {
            choreographer.clearTouchTargets()
            return
        }

        let winPt = win.convertPoint(fromScreen: cur)
        let localPt = convert(winPt, from: nil)

        let nextHover = bounds.insetBy(dx: -6, dy: -6).contains(localPt) && isPointNearInteractiveZone(localPt)
        if nextHover != isHovering {
            isHovering = nextHover
            needsDisplay = true
        }

        let nextSeg = bounds.contains(localPt) ? dockSegmentIndex(at: localPt) : nil
        if nextSeg != hoveredDockIndex {
            hoveredDockIndex = nextSeg
            needsDisplay = true
        }

        if NSEvent.pressedMouseButtons == 0 {
            let inTouchZone = petTouchZoneRect().contains(localPt)
            let isHoveringPet = interactivePetHitRect().contains(localPt)
            choreographer.processHoverAndTouch(
                localPt: localPt,
                inTouchZone: inTouchZone,
                isHoveringPet: isHoveringPet,
                dockIsIcons: dockMode == .icons,
                isSleeping: snapshot.isSleeping,
                state: snapshot.state,
                room: computeScreenRoomHints(),
                bounds: bounds,
                petVisualSize: petVisualSize,
                dt: dt,
                now: now,
                onPettedTriggered: { [weak self] in
                    self?.onPetted?()
                }
            )
        }
    }

    func advanceGif(dt: TimeInterval) {
        guard case let .animatedGif(frames, durations) = skin?.kind, frames.count > 1 else {
            return
        }
        let rate: Double = snapshot.isSleeping ? 0.35 : 1.0
        gifFrameElapsed += dt * rate
        let safeIdx = gifFrameIndex % durations.count
        let curDuration = durations[safeIdx]
        if gifFrameElapsed >= curDuration {
            gifFrameElapsed -= curDuration
            gifFrameIndex = (gifFrameIndex + 1) % frames.count
        }
    }

    private var targetDockVisibility: CGFloat {
        if suppressDockAndBubble { return 0.0 }
        if dockMode != .icons { return 1.0 }
        return (alwaysShowDock || isHovering || snapshot.unreadCount > 0 || snapshot.isWorking || isNotificationCardOpen) ? 1.0 : 0.0
    }

    private var targetExpandProgress: CGFloat {
        return (dockMode == .icons) ? 0.0 : 1.0
    }

    func stepDockTransitions(dt: TimeInterval) {
        visSpring.target = targetDockVisibility
        expandSpring.target = targetExpandProgress

        let hidingDock = (visSpring.target < visSpring.value)
        visSpring.step(dt: dt, response: hidingDock ? 0.17 : 0.14, dampingFraction: 0.96)
        expandSpring.step(dt: dt, response: 0.26, dampingFraction: 0.90)

        let vis = max(0, min(1, dockVisibility))
        let exp = max(0, min(1, expandProgress))

        if dockMode != .icons {
            if exp > 0.42 && vis > 0.35 {
                if promptField.isHidden {
                    promptField.isHidden = false
                    layoutPromptField()
                    window?.makeFirstResponder(promptField)
                }
                promptField.alphaValue = min(1.0, (exp - 0.42) / 0.58)
            }
        } else {
            if exp > 0.30 && !promptField.isHidden {
                promptField.alphaValue = max(0.0, (exp - 0.30) / 0.55)
            } else {
                promptField.isHidden = true
                promptField.alphaValue = 1.0
            }
        }
    }

    func stepPhysics(dt: TimeInterval) {
        choreographer.step(
            dt: dt,
            animClock: animClock,
            snapshot: snapshot,
            dockMode: dockMode,
            viewBounds: bounds,
            petVisualSize: petVisualSize
        )
    }

    private func snap(_ v: CGFloat) -> CGFloat {
        return round(v * 2.0) / 2.0
    }

    private func snapIfSettled(_ v: CGFloat) -> CGFloat {
        return isTransitioningDock ? v : snap(v)
    }

    private func iconDockRect() -> NSRect {
        let w: CGFloat = min(128, bounds.width - 12)
        let h: CGFloat = 32
        let x = snap((bounds.width - w) / 2)
        let y: CGFloat = 4
        return NSRect(x: x, y: y, width: snap(w), height: h)
    }

    private func wideDockRect() -> NSRect {
        let w: CGFloat = min(256, bounds.width - 12)
        let h: CGFloat = 36
        let x = snap((bounds.width - w) / 2)
        let y: CGFloat = 4
        return NSRect(x: x, y: y, width: snap(w), height: h)
    }

    func wideDockScreenRect() -> NSRect {
        let local = wideDockRect()
        return window?.convertToScreen(convert(local, to: nil)) ?? local
    }

    func activeDockScreenRect() -> NSRect {
        let local = currentAnimatedDockRect().insetBy(dx: -4, dy: -4)
        return window?.convertToScreen(convert(local, to: nil)) ?? local
    }

    func bellButtonScreenRect() -> NSRect {
        let dr = iconDockRect()
        let segW = dr.width / 3.0
        let local = NSRect(x: dr.minX + segW * 2.0, y: dr.minY, width: segW, height: dr.height).insetBy(dx: -2, dy: -2)
        return window?.convertToScreen(convert(local, to: nil)) ?? local
    }

    private func currentAnimatedDockRect() -> NSRect {
        let e = max(0, expandProgress)
        let v = max(0, min(1, dockVisibility))
        let r0 = iconDockRect()
        let r1 = wideDockRect()
        let baseW = r0.width + (r1.width - r0.width) * e
        let baseH = r0.height + (r1.height - r0.height) * e
        let scale = 0.94 + 0.06 * v
        let w = baseW * scale
        let h = baseH * scale
        let glideY = (1.0 - v) * -5.5
        let x = snapIfSettled((bounds.width - w) / 2)
        let y = snapIfSettled(4 + glideY)
        return NSRect(x: x, y: y, width: snapIfSettled(w), height: snapIfSettled(h))
    }

    private func wideLeftCircleRect() -> NSRect {
        let dr = currentAnimatedDockRect()
        return NSRect(x: dr.minX + 6, y: dr.midY - 12, width: 24, height: 24)
    }

    private func wideSendCircleRect() -> NSRect {
        let dr = currentAnimatedDockRect()
        return NSRect(x: dr.maxX - 30, y: dr.midY - 12, width: 24, height: 24)
    }

    private func dockSegmentIndex(at localPoint: NSPoint) -> Int? {
        guard dockMode == .icons, dockVisibility > 0.25 else { return nil }
        let dr = iconDockRect()
        guard dr.contains(localPoint) else { return nil }
        let segW = dr.width / 3.0
        let idx = Int((localPoint.x - dr.minX) / segW)
        return max(0, min(2, idx))
    }

    private func updateHoveredDock(with event: NSEvent) {
        let pt = convert(event.locationInWindow, from: nil)
        let next = dockSegmentIndex(at: pt)
        if next != hoveredDockIndex {
            hoveredDockIndex = next
            needsDisplay = true
        }
    }

    override func draw(_ dirtyRect: NSRect) {
        super.draw(dirtyRect)
        guard let ctx = NSGraphicsContext.current?.cgContext else { return }
        ctx.clear(bounds)

        let dockZoneHeight: CGFloat = 40
        let contextChip = (dockMode != .icons) ? composerContext.summaryBadgeText : nil
        let activeBubbleText = (showBubble && snapshot.bubble?.isEmpty == false) ? snapshot.bubble : nil
        let showTopBubble = !suppressDockAndBubble && (activeBubbleText != nil || contextChip != nil)
        let bubbleHeight: CGFloat = showTopBubble ? 34 : 0
        let petRect = NSRect(
            x: 0,
            y: dockZoneHeight,
            width: bounds.width,
            height: max(40, bounds.height - dockZoneHeight - bubbleHeight - 4)
        )
        lastRenderedPetRect = petRect

        if let skin = skin {
            let isGif: Bool
            if case .animatedGif = skin.kind { isGif = true } else { isGif = false }
            let pose = choreographer.composePose(snapshot: snapshot, animClock: animClock, isGif: isGif)
            lastRenderedPose = pose
            PetMangaEffectsRenderer.drawGroundShadow(in: petRect, pose: pose, petVisualSize: petVisualSize, ctx: ctx)
            lastHeadMetrics = updateRiggedSkinLayer(skin, pose: pose, in: petRect)
        } else {
            stage25DView.isHidden = true
            scene3DView.isHidden = true
            lastRenderedPose = PetPose()
            lastHeadMetrics = (petRect.midX, petRect.minY + petVisualSize, nil)
        }
    }

    private func drawForegroundHUD(ctx: CGContext) {
        let dockZoneHeight: CGFloat = 40
        let contextChip = (dockMode != .icons) ? composerContext.summaryBadgeText : nil
        let activeBubbleText = (showBubble && snapshot.bubble?.isEmpty == false) ? snapshot.bubble : nil
        let showTopBubble = !suppressDockAndBubble && (activeBubbleText != nil || contextChip != nil)
        let bubbleHeight: CGFloat = showTopBubble ? 34 : 0
        let petRect = NSRect(
            x: 0,
            y: dockZoneHeight,
            width: bounds.width,
            height: max(40, bounds.height - dockZoneHeight - bubbleHeight - 4)
        )

        if lastRenderedPose.blushAlpha > 0.03, let dRect = lastHeadMetrics.drawRect {
            ctx.saveGState()
            ctx.translateBy(x: lastRenderedPose.offsetX, y: lastRenderedPose.offsetY)
            PetMangaEffectsRenderer.drawCheekBlush(alpha: lastRenderedPose.blushAlpha, drawRect: dRect, ctx: ctx)
            ctx.restoreGState()
        }

        if skin != nil {
            PetMangaEffectsRenderer.drawMangaEmote(
                lastRenderedPose.mangaEmote,
                headX: lastHeadMetrics.headX,
                headTopY: lastHeadMetrics.headTopY,
                petVisualSize: petVisualSize,
                ctx: ctx
            )
        }

        if choreographer.activeSleepAmt > 0.02 {
            drawSleepingZzz(in: petRect, alpha: choreographer.activeSleepAmt, ctx: ctx)
        }

        if !choreographer.particles.isEmpty {
            PetMangaEffectsRenderer.drawParticles(choreographer.particles, ctx: ctx)
        }

        if showTopBubble {
            if let text = activeBubbleText {
                drawSpeechBubble(text: text, above: petRect)
            } else if let chip = contextChip {
                drawContextChipBubble(text: chip, above: petRect)
            }
        }

        if dockVisibility > 0.01 {
            drawMorphingPillDock(ctx: ctx)
        }
    }

    private func updateRiggedSkinLayer(
        _ skin: LoadedSkin,
        pose: PetPose,
        in petRect: NSRect
    ) -> (headX: CGFloat, headTopY: CGFloat, drawRect: CGRect?) {
        let footX = petRect.midX
        let footY = petRect.minY + 2

        switch skin.kind {
        case .procedural3D, .externalModel3D:
            stage25DView.isHidden = true
            scene3DView.isHidden = false
            scene3DView.frame = NSRect(
                x: 0,
                y: max(28, petRect.minY - 12),
                width: bounds.width,
                height: max(60, bounds.height - max(28, petRect.minY - 12))
            )
            scene3DView.configureIfNeeded(skin: skin)
            scene3DView.applyPose(snapshot: snapshot, pose: pose, animClock: animClock, visualSize: petVisualSize)
            let approxH = min(petRect.height * 0.85, petVisualSize)
            let headX = footX + pose.offsetX + sin(pose.yawRadY) * 8.0
            let headTopY = footY + pose.offsetY + approxH * pose.scaleY
            return (headX, headTopY, nil)
        default:
            break
        }

        scene3DView.isHidden = true
        stage25DView.isHidden = false

        let isPixelCrisp = (pixelCrispMode || skin.prefersPixelCrisp)
        let resolvedImg: CGImage?
        let targetMaxWidth: CGFloat
        switch skin.kind {
        case let .openPets(version, rows):
            var rowIdx = snapshot.state.rowIndex
            var colIdx = snapshot.isSleeping ? 0 : frameIndex
            let recentlyMoved = Date().timeIntervalSince(lastMouseMovedAt) < 1.2
            if !snapshot.isSleeping && snapshot.state == .idle && gazeFollowEnabled && recentlyMoved && version >= 2 && rows.count >= 11,
               let win = window {
                let mouse = NSEvent.mouseLocation
                let winCenter = NSPoint(x: win.frame.midX, y: win.frame.midY)
                let dx = mouse.x - winCenter.x
                let dy = winCenter.y - mouse.y
                let dist = hypot(dx, dy)
                if dist > 44 && dist < 340 {
                    var deg = atan2(dy, dx) * 180.0 / .pi
                    if deg < 0 { deg += 360.0 }
                    let sector = Int(((deg + 11.25).truncatingRemainder(dividingBy: 360.0)) / 22.5)
                    rowIdx = sector < 8 ? 9 : 10
                    colIdx = sector % 8
                }
            }
            let safeRow = min(rowIdx, rows.count - 1)
            let frames = rows[safeRow]
            resolvedImg = frames[colIdx % frames.count]
            targetMaxWidth = min(petRect.width, petVisualSize + 24)
        case let .simpleMultiState(map):
            resolvedImg = map[snapshot.state] ?? map[.idle]
            targetMaxWidth = min(petRect.width, petVisualSize)
        case let .animatedGif(frames, _):
            resolvedImg = frames[gifFrameIndex % frames.count]
            targetMaxWidth = min(petRect.width, petVisualSize)
        case let .singleImage(img):
            resolvedImg = img
            targetMaxWidth = min(petRect.width, petVisualSize)
        case .procedural3D, .externalModel3D:
            resolvedImg = nil
            targetMaxWidth = min(petRect.width, petVisualSize)
        }

        guard let img = resolvedImg else {
            return (footX, footY + petVisualSize, nil)
        }

        let aspect = CGFloat(img.width) / CGFloat(max(1, img.height))
        var drawW = targetMaxWidth
        var drawH = drawW / aspect
        if drawH > petRect.height * 0.88 {
            drawH = petRect.height * 0.88
            drawW = drawH * aspect
        }

        let drawRect = CGRect(x: footX - drawW / 2, y: footY, width: drawW, height: drawH)
        let renderTex = isPixelCrisp ? spriteCache.resolveCrispTexture(for: img) : img
        stage25DView.update(
            texture: renderTex,
            isPixelCrisp: isPixelCrisp,
            drawW: drawW,
            drawH: drawH,
            footX: footX,
            footY: footY,
            pose: pose
        )

        let headX = footX + pose.offsetX + sin(pose.yawRadY) * 6.0
        let headTopY = footY + pose.offsetY + drawH * pose.scaleY
        return (headX, headTopY, drawRect)
    }

    private func drawSleepingZzz(in petRect: NSRect, alpha: CGFloat, ctx: CGContext) {
        let startX = petRect.midX + min(42, petVisualSize * 0.24)
        let startY = petRect.minY + min(petRect.height * 0.72, petVisualSize * 0.72)
        let period = 3.0
        let phases = [0.0, 0.33, 0.66]

        for phase in phases {
            let raw = (animClock / period + phase).truncatingRemainder(dividingBy: 1.0)
            let fadeIn = min(1.0, raw / 0.22)
            let fadeOut = max(0.0, min(1.0, (1.0 - raw) / 0.30))
            let a = CGFloat(fadeIn * fadeOut) * alpha
            if a <= 0.02 { continue }

            let sz = 10.0 + CGFloat(raw) * 5.5
            let x = startX + CGFloat(raw) * 13.0 + CGFloat(sin(raw * .pi * 2.0)) * 3.8
            let y = startY + CGFloat(raw) * 30.0
            let font = NSFont.systemFont(ofSize: sz, weight: .heavy)

            ctx.saveGState()
            ctx.translateBy(x: x, y: y)
            ctx.rotate(by: -0.12)

            let haloColor = NSColor(calibratedRed: 0.08, green: 0.12, blue: 0.24, alpha: 0.55 * a)
            let haloAttrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: haloColor]
            let zStr = NSString(string: "Z")
            zStr.draw(at: NSPoint(x: -0.8, y: -0.8), withAttributes: haloAttrs)
            zStr.draw(at: NSPoint(x: 0.8, y: -0.8), withAttributes: haloAttrs)
            zStr.draw(at: NSPoint(x: 0.0, y: 0.8), withAttributes: haloAttrs)

            let mainAttrs: [NSAttributedString.Key: Any] = [
                .font: font,
                .foregroundColor: NSColor(calibratedRed: 0.76, green: 0.86, blue: 1.0, alpha: 0.98 * a),
            ]
            zStr.draw(at: .zero, withAttributes: mainAttrs)
            ctx.restoreGState()
        }
    }

    private func drawMorphingPillDock(ctx: CGContext) {
        let vis = max(0, min(1, dockVisibility))
        let exp = max(0, min(1, expandProgress))
        let dr = currentAnimatedDockRect()
        let isDark = effectiveAppearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
        let path = NSBezierPath(roundedRect: dr, xRadius: dr.height / 2, yRadius: dr.height / 2)

        NSGraphicsContext.saveGraphicsState()
        let shadow = NSShadow()
        shadow.shadowColor = NSColor(calibratedWhite: 0.0, alpha: (isDark ? 0.45 : 0.18) * vis)
        shadow.shadowOffset = NSSize(width: 0, height: -2)
        shadow.shadowBlurRadius = 8
        shadow.set()

        let fill = isDark
            ? NSColor(calibratedRed: 0.12, green: 0.14, blue: 0.18, alpha: 0.96 * vis)
            : NSColor(calibratedWhite: 0.995, alpha: 0.98 * vis)
        fill.setFill()
        path.fill()
        NSGraphicsContext.restoreGraphicsState()

        let border = isDark
            ? NSColor(calibratedWhite: 1.0, alpha: 0.15 * vis)
            : NSColor(calibratedWhite: 0.0, alpha: 0.09 * vis)
        border.setStroke()
        path.lineWidth = 1
        path.stroke()

        // Phase A: 3-icon toolbar content (fades out during first half of expansion)
        let iconsAlpha = vis * max(0, 1.0 - exp * 2.4)
        if iconsAlpha > 0.02 {
            let segW = dr.width / 3.0
            if let hovered = hoveredDockIndex, exp < 0.15 {
                ctx.saveGState()
                path.addClip()
                let segRect = NSRect(x: dr.minX + CGFloat(hovered) * segW, y: dr.minY, width: segW, height: dr.height)
                let hoverFill = isDark
                    ? NSColor(calibratedWhite: 1.0, alpha: 0.09 * iconsAlpha)
                    : NSColor(calibratedWhite: 0.0, alpha: 0.05 * iconsAlpha)
                hoverFill.setFill()
                segRect.fill()
                ctx.restoreGState()
            }

            let dividerColor = isDark
                ? NSColor(calibratedWhite: 1.0, alpha: 0.12 * iconsAlpha)
                : NSColor(calibratedWhite: 0.0, alpha: 0.09 * iconsAlpha)
            dividerColor.setFill()
            for i in 1...2 {
                let dx = snap(dr.minX + CGFloat(i) * segW)
                NSRect(x: dx, y: dr.minY + 8, width: 1, height: dr.height - 16).fill()
            }

            let iconTint = isDark
                ? NSColor(calibratedWhite: 0.92, alpha: iconsAlpha)
                : NSColor(calibratedRed: 0.10, green: 0.12, blue: 0.16, alpha: iconsAlpha)

            drawSFSymbol("square.and.pencil", center: NSPoint(x: dr.minX + segW * 0.5, y: dr.midY), size: 13.5, tint: iconTint)

            let waveTint = snapshot.isWorking
                ? NSColor(calibratedRed: 0.06, green: 0.65, blue: 0.91, alpha: iconsAlpha)
                : iconTint
            drawWaveformIcon(
                center: NSPoint(x: dr.minX + segW * 1.5, y: dr.midY),
                active: snapshot.isWorking,
                level: snapshot.isWorking ? 0.65 : 0,
                tint: waveTint
            )

            let bellCenter = NSPoint(x: dr.minX + segW * 2.5, y: dr.midY)
            drawSFSymbol("bell", center: bellCenter, size: 13.5, tint: iconTint)

            if snapshot.unreadCount > 0 {
                let badgeText = snapshot.unreadCount > 9 ? "9+" : "\(snapshot.unreadCount)"
                let badgeColor = snapshot.hasUnreadError
                    ? NSColor(calibratedRed: 0.94, green: 0.27, blue: 0.27, alpha: iconsAlpha)
                    : NSColor(calibratedRed: 0.13, green: 0.77, blue: 0.37, alpha: iconsAlpha)
                let badgeW: CGFloat = badgeText.count > 1 ? 16 : 13.5
                let badgeH: CGFloat = 13.5
                let bx = snap(bellCenter.x + 1.5)
                let by = snap(bellCenter.y + 0.5)
                let bRect = NSRect(x: bx, y: by, width: badgeW, height: badgeH)
                let bPath = NSBezierPath(roundedRect: bRect, xRadius: badgeH / 2, yRadius: badgeH / 2)
                badgeColor.setFill()
                bPath.fill()

                let bAttrs: [NSAttributedString.Key: Any] = [
                    .font: NSFont.systemFont(ofSize: 9.5, weight: .bold),
                    .foregroundColor: NSColor(calibratedWhite: 1.0, alpha: iconsAlpha),
                ]
                let bStr = NSString(string: badgeText)
                let bSz = bStr.size(withAttributes: bAttrs)
                bStr.draw(
                    at: NSPoint(x: bRect.midX - bSz.width / 2, y: bRect.midY - bSz.height / 2 + 0.3),
                    withAttributes: bAttrs
                )
            }
        }

        // Phase B: Wide input pill controls (fade in cleanly as capsule widens)
        let inputAlpha = vis * max(0, min(1, (exp - 0.25) / 0.75))
        if inputAlpha > 0.02 {
            promptField.textColor = isDark ? .white : .labelColor

            let leftRect = wideLeftCircleRect()
            let leftPath = NSBezierPath(ovalIn: leftRect)
            if dockMode == .voice && isVoiceListening {
                NSColor(calibratedRed: 0.94, green: 0.27, blue: 0.27, alpha: 0.16 * inputAlpha).setFill()
                leftPath.fill()
                drawWaveformIcon(
                    center: NSPoint(x: leftRect.midX, y: leftRect.midY),
                    active: true,
                    level: max(0.25, voiceAudioLevel),
                    tint: NSColor(calibratedRed: 0.94, green: 0.27, blue: 0.27, alpha: inputAlpha)
                )
            } else {
                let itemCount = composerContext.activeItemCount
                let leftBg: NSColor
                let plusTint: NSColor
                if itemCount > 0 {
                    leftBg = isDark
                        ? NSColor(calibratedRed: 0.22, green: 0.52, blue: 0.98, alpha: 0.28 * inputAlpha)
                        : NSColor(calibratedRed: 0.15, green: 0.45, blue: 0.95, alpha: 0.14 * inputAlpha)
                    plusTint = isDark
                        ? NSColor(calibratedRed: 0.52, green: 0.76, blue: 1.0, alpha: inputAlpha)
                        : NSColor(calibratedRed: 0.12, green: 0.42, blue: 0.92, alpha: inputAlpha)
                } else {
                    leftBg = isDark
                        ? NSColor(calibratedWhite: 1.0, alpha: 0.10 * inputAlpha)
                        : NSColor(calibratedWhite: 0.93, alpha: inputAlpha)
                    plusTint = isDark
                        ? NSColor(calibratedWhite: 0.9, alpha: inputAlpha)
                        : NSColor(calibratedWhite: 0.25, alpha: inputAlpha)
                }
                leftBg.setFill()
                leftPath.fill()
                drawSFSymbol("plus", center: NSPoint(x: leftRect.midX, y: leftRect.midY), size: 12, tint: plusTint)

                if itemCount > 0 {
                    let countStr = itemCount > 9 ? "9+" : "\(itemCount)"
                    let bW: CGFloat = countStr.count > 1 ? 14 : 11.5
                    let bH: CGFloat = 11.5
                    let bRect = NSRect(x: leftRect.maxX - 8, y: leftRect.maxY - 8, width: bW, height: bH)
                    NSColor(calibratedRed: 0.15, green: 0.45, blue: 0.95, alpha: inputAlpha).setFill()
                    NSBezierPath(roundedRect: bRect, xRadius: bH / 2, yRadius: bH / 2).fill()
                    let bAttrs: [NSAttributedString.Key: Any] = [
                        .font: NSFont.systemFont(ofSize: 8.0, weight: .bold),
                        .foregroundColor: NSColor(calibratedWhite: 1.0, alpha: inputAlpha),
                    ]
                    let str = NSString(string: countStr)
                    let sz = str.size(withAttributes: bAttrs)
                    str.draw(at: NSPoint(x: bRect.midX - sz.width / 2, y: bRect.midY - sz.height / 2 + 0.2), withAttributes: bAttrs)
                }
            }

            let sendRect = wideSendCircleRect()
            let hasText = composerContext.hasSendableContent(promptText: promptField.stringValue)
            let sendBg = hasText
                ? NSColor(calibratedRed: 0.15, green: 0.45, blue: 0.95, alpha: inputAlpha)
                : NSColor(calibratedRed: 0.62, green: 0.74, blue: 0.95, alpha: 0.85 * inputAlpha)
            sendBg.setFill()
            NSBezierPath(ovalIn: sendRect).fill()
            drawSFSymbol("arrow.up", center: NSPoint(x: sendRect.midX, y: sendRect.midY), size: 11.5, tint: NSColor(calibratedWhite: 1.0, alpha: inputAlpha))
        }
    }

    private func drawSFSymbol(_ name: String, center: NSPoint, size: CGFloat, tint: NSColor) {
        let srgb = tint.usingColorSpace(.sRGB) ?? tint
        let r = Int(round(srgb.redComponent * 255))
        let g = Int(round(srgb.greenComponent * 255))
        let b = Int(round(srgb.blueComponent * 255))
        let a = Int(round(srgb.alphaComponent * 255))
        let key = "\(name)-\(Int(size * 10))-\(r)-\(g)-\(b)-\(a)"

        let tinted: NSImage
        if let cached = symbolCache[key] {
            tinted = cached
        } else {
            let cfg = NSImage.SymbolConfiguration(pointSize: size, weight: .medium)
            guard let base = NSImage(systemSymbolName: name, accessibilityDescription: nil)?.withSymbolConfiguration(cfg) else {
                return
            }
            let rendered = NSImage(size: base.size, flipped: false) { rect in
                base.draw(in: rect)
                tint.set()
                rect.fill(using: .sourceAtop)
                return true
            }
            if symbolCache.count > 96 {
                symbolCache.removeAll()
            }
            symbolCache[key] = rendered
            tinted = rendered
        }
        let sz = tinted.size
        let dest = NSRect(
            x: snap(center.x - sz.width / 2),
            y: snap(center.y - sz.height / 2),
            width: sz.width,
            height: sz.height
        )
        tinted.draw(in: dest)
    }

    private func drawWaveformIcon(center: NSPoint, active: Bool, level: CGFloat, tint: NSColor) {
        let baseHeights: [CGFloat] = [5, 9, 13, 8, 5]
        let barW: CGFloat = 2.0
        let gap: CGFloat = 2.2
        let totalW = CGFloat(baseHeights.count) * barW + CGFloat(baseHeights.count - 1) * gap
        let startX = center.x - totalW / 2

        tint.setFill()
        for (i, bh) in baseHeights.enumerated() {
            let h: CGFloat
            if active {
                let wave = CGFloat((sin(animClock * 10.0 + Double(i) * 1.15) + 1.0) * 0.5)
                h = 4.0 + wave * (4.0 + level * 8.0)
            } else {
                h = bh
            }
            let x = snap(startX + CGFloat(i) * (barW + gap))
            let y = snap(center.y - h / 2)
            let rect = NSRect(x: x, y: y, width: barW, height: h)
            NSBezierPath(roundedRect: rect, xRadius: 1, yRadius: 1).fill()
        }
    }

    private func drawSpeechBubble(text: String, above petRect: NSRect) {
        let attrs: [NSAttributedString.Key: Any] = [
            .font: NSFont.systemFont(ofSize: 11.5, weight: .semibold),
            .foregroundColor: NSColor.white,
        ]
        let str = NSString(string: text)
        let textSize = str.size(withAttributes: attrs)
        let padX: CGFloat = 10
        let padY: CGFloat = 5
        let w = min(bounds.width - 4, textSize.width + padX * 2)
        let h = textSize.height + padY * 2
        let x = snap(max(2, (bounds.width - w) / 2))
        let y = snap(min(bounds.height - h - 2, petRect.maxY + 2))

        let bgColor: NSColor
        switch snapshot.state {
        case .failed: bgColor = NSColor(calibratedRed: 0.86, green: 0.16, blue: 0.16, alpha: 0.92)
        case .waiting: bgColor = NSColor(calibratedRed: 0.85, green: 0.50, blue: 0.05, alpha: 0.92)
        case .jumping: bgColor = NSColor(calibratedRed: 0.06, green: 0.65, blue: 0.45, alpha: 0.92)
        default: bgColor = NSColor(calibratedWhite: 0.08, alpha: 0.86)
        }

        let rect = NSRect(x: x, y: y, width: snap(w), height: snap(h))
        let path = NSBezierPath(roundedRect: rect, xRadius: h / 2, yRadius: h / 2)
        bgColor.setFill()
        path.fill()

        NSColor(calibratedWhite: 1.0, alpha: 0.22).setStroke()
        path.lineWidth = 1
        path.stroke()

        let textRect = NSRect(x: x + padX, y: y + padY - 0.5, width: w - padX * 2, height: textSize.height)
        str.draw(in: textRect, withAttributes: attrs)
    }

    private func drawContextChipBubble(text: String, above petRect: NSRect) {
        let isDark = effectiveAppearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
        let attrs: [NSAttributedString.Key: Any] = [
            .font: NSFont.systemFont(ofSize: 11.0, weight: .medium),
            .foregroundColor: isDark
                ? NSColor(calibratedRed: 0.80, green: 0.90, blue: 1.0, alpha: 0.98)
                : NSColor(calibratedRed: 0.10, green: 0.34, blue: 0.78, alpha: 1.0),
        ]
        let str = NSString(string: text)
        let textSize = str.size(withAttributes: attrs)
        let padX: CGFloat = 10
        let padY: CGFloat = 4
        let w = min(bounds.width - 8, textSize.width + padX * 2)
        let h = textSize.height + padY * 2
        let x = snap(max(4, (bounds.width - w) / 2))
        let y = snap(min(bounds.height - h - 2, petRect.maxY + 2))

        let rect = NSRect(x: x, y: y, width: snap(w), height: snap(h))
        let path = NSBezierPath(roundedRect: rect, xRadius: h / 2, yRadius: h / 2)
        let bg = isDark
            ? NSColor(calibratedRed: 0.14, green: 0.22, blue: 0.35, alpha: 0.94)
            : NSColor(calibratedRed: 0.92, green: 0.95, blue: 1.0, alpha: 0.96)
        bg.setFill()
        path.fill()

        let border = isDark
            ? NSColor(calibratedRed: 0.35, green: 0.60, blue: 1.0, alpha: 0.35)
            : NSColor(calibratedRed: 0.15, green: 0.45, blue: 0.95, alpha: 0.24)
        border.setStroke()
        path.lineWidth = 1
        path.stroke()

        let textRect = NSRect(x: x + padX, y: y + padY - 0.5, width: w - padX * 2, height: textSize.height)
        str.draw(in: textRect, withAttributes: attrs)
    }

    // MARK: - Drag & Drop

    override func draggingEntered(_ sender: NSDraggingInfo) -> NSDragOperation {
        return composerContext.pasteboardHasImageOrFiles(sender.draggingPasteboard) ? .copy : []
    }

    override func performDragOperation(_ sender: NSDraggingInfo) -> Bool {
        guard composerContext.attachFromPasteboard(sender.draggingPasteboard) else { return false }
        if dockMode == .icons {
            onDropRevealComposer?()
        }
        focusPromptInput()
        needsDisplay = true
        return true
    }

    // MARK: - NSTextFieldDelegate

    func controlTextDidChange(_ obj: Notification) {
        needsDisplay = true
    }

    func control(_ control: NSControl, textView: NSTextView, doCommandBy commandSelector: Selector) -> Bool {
        if commandSelector == #selector(NSResponder.insertNewline(_:)) {
            submitCurrentPrompt()
            return true
        }
        if commandSelector == #selector(NSResponder.cancelOperation(_:)) {
            onCancelComposer?()
            return true
        }
        return false
    }

    private func submitCurrentPrompt() {
        let raw = promptField.stringValue
        guard composerContext.hasSendableContent(promptText: raw) else { return }
        let payload = composerContext.buildSubmission(rawText: raw)
        let autoOpen = composerContext.autoOpenAgyAfterSend
        composerContext.clearTurnAttachments()
        if let onSubmitComposer = onSubmitComposer {
            onSubmitComposer(payload.finalPrompt, payload.displayTitle, payload.projectId, selectedModelAlias, autoOpen)
        } else {
            onSubmitPrompt?(payload.finalPrompt, selectedModelAlias)
        }
    }

    private final class MenuBox: NSObject {
        let value: Any
        init(_ value: Any) { self.value = value }
    }

    private func showAddContextMenu(at event: NSEvent) {
        let menu = NSMenu()

        // 1. Active context items & quick clear
        if composerContext.activeItemCount > 0 {
            let hdr = NSMenuItem(
                title: L10n.fmt("composer.attachedHeader", ["count": "\(composerContext.activeItemCount)"]),
                action: nil,
                keyEquivalent: ""
            )
            hdr.isEnabled = false
            menu.addItem(hdr)

            if let cmd = composerContext.slashCommand {
                let item = NSMenuItem(
                    title: L10n.fmt("composer.removeSlash", ["cmd": cmd]),
                    action: #selector(menuClearSlashCommand),
                    keyEquivalent: ""
                )
                item.target = self
                item.state = .on
                menu.addItem(item)
            }
            if let wp = composerContext.selectedWorkspacePath {
                let name = URL(fileURLWithPath: wp).lastPathComponent
                let item = NSMenuItem(
                    title: L10n.fmt("composer.clearWorkspace", ["name": name]),
                    action: #selector(menuClearWorkspace),
                    keyEquivalent: ""
                )
                item.target = self
                item.state = .on
                menu.addItem(item)
            }
            for (idx, att) in composerContext.attachments.enumerated() {
                let item = NSMenuItem(title: att.menuTitle, action: #selector(menuRemoveAttachment(_:)), keyEquivalent: "")
                item.target = self
                item.tag = idx
                item.state = .on
                menu.addItem(item)
            }
            let clearAll = NSMenuItem(title: L10n.tr("composer.clearAllAttachments"), action: #selector(menuClearAllAttachments), keyEquivalent: "")
            clearAll.target = self
            menu.addItem(clearAll)
            menu.addItem(NSMenuItem.separator())
        }

        // 2. Media & Clipboard
        let addFilesItem = NSMenuItem(title: L10n.tr("composer.addImagesOrFiles"), action: #selector(menuAddImagesOrFiles), keyEquivalent: "")
        addFilesItem.target = self
        menu.addItem(addFilesItem)

        let pasteImgItem = NSMenuItem(title: L10n.tr("composer.pasteImage"), action: #selector(menuPasteClipboardImage), keyEquivalent: "")
        pasteImgItem.target = self
        pasteImgItem.isEnabled = composerContext.clipboardHasImageOrFiles()
        menu.addItem(pasteImgItem)

        let quoteItem = NSMenuItem(title: L10n.tr("composer.quoteText"), action: #selector(menuQuoteClipboardText), keyEquivalent: "")
        quoteItem.target = self
        quoteItem.isEnabled = (composerContext.clipboardPlainText() != nil)
        menu.addItem(quoteItem)

        // 3. @ Mentions submenu
        let mentionsRoot = NSMenuItem(title: L10n.tr("composer.mentionsRoot"), action: nil, keyEquivalent: "")
        let mentionsMenu = NSMenu()

        let mentionPathItem = NSMenuItem(title: L10n.tr("composer.mentionPaths"), action: #selector(menuMentionFilesOrFolders), keyEquivalent: "")
        mentionPathItem.target = self
        mentionsMenu.addItem(mentionPathItem)

        // Rules submenu
        let rulesRoot = NSMenuItem(title: L10n.tr("composer.rulesRoot"), action: nil, keyEquivalent: "")
        let rulesMenu = NSMenu()
        let discoveredRules = ComposerContextState.discoverRules(workspacePath: composerContext.selectedWorkspacePath)
        if discoveredRules.isEmpty {
            let emptyRule = NSMenuItem(title: L10n.tr("composer.noRules"), action: nil, keyEquivalent: "")
            emptyRule.isEnabled = false
            rulesMenu.addItem(emptyRule)
        } else {
            for r in discoveredRules {
                let rItem = NSMenuItem(title: r.name, action: #selector(menuAttachRule(_:)), keyEquivalent: "")
                rItem.target = self
                rItem.representedObject = MenuBox((r.name, r.url))
                rulesMenu.addItem(rItem)
            }
        }
        rulesRoot.submenu = rulesMenu
        mentionsMenu.addItem(rulesRoot)

        // Past conversations submenu
        let convsRoot = NSMenuItem(title: L10n.tr("composer.convsRoot"), action: nil, keyEquivalent: "")
        let convsMenu = NSMenu()
        let mergedConvs = collectRecentConversationsForMenu()
        if mergedConvs.isEmpty {
            let emptyConv = NSMenuItem(title: L10n.tr("composer.noConvs"), action: nil, keyEquivalent: "")
            emptyConv.isEnabled = false
            convsMenu.addItem(emptyConv)
        } else {
            for c in mergedConvs {
                let shortTitle = c.title.count > 32 ? String(c.title.prefix(31)) + "…" : c.title
                let cItem = NSMenuItem(title: shortTitle, action: #selector(menuAttachConversation(_:)), keyEquivalent: "")
                cItem.target = self
                cItem.representedObject = MenuBox((c.id, c.title))
                convsMenu.addItem(cItem)
            }
        }
        convsRoot.submenu = convsMenu
        mentionsMenu.addItem(convsRoot)

        mentionsRoot.submenu = mentionsMenu
        menu.addItem(mentionsRoot)

        // 4. / Slash Commands submenu
        let slashRoot = NSMenuItem(title: L10n.tr("composer.slashRoot"), action: nil, keyEquivalent: "")
        let slashMenu = NSMenu()
        let noSlash = NSMenuItem(title: L10n.tr("composer.noSlash"), action: #selector(menuClearSlashCommand), keyEquivalent: "")
        noSlash.target = self
        noSlash.state = (composerContext.slashCommand == nil) ? .on : .off
        slashMenu.addItem(noSlash)
        slashMenu.addItem(NSMenuItem.separator())
        for entry in ComposerContextState.slashCommands {
            let sItem = NSMenuItem(title: "\(entry.cmd)  —  \(entry.desc)", action: #selector(menuPickSlashCommand(_:)), keyEquivalent: "")
            sItem.target = self
            sItem.representedObject = MenuBox(entry.cmd)
            sItem.state = (composerContext.slashCommand == entry.cmd) ? .on : .off
            slashMenu.addItem(sItem)
        }
        slashRoot.submenu = slashMenu
        menu.addItem(slashRoot)

        menu.addItem(NSMenuItem.separator())

        // 5. Workspace / Project submenu
        let wsRoot = NSMenuItem(title: L10n.tr("composer.workspaceRoot"), action: nil, keyEquivalent: "")
        let wsMenu = NSMenu()
        let defaultWs = NSMenuItem(title: L10n.tr("composer.defaultWorkspace"), action: #selector(menuSelectDefaultWorkspace), keyEquivalent: "")
        defaultWs.target = self
        defaultWs.state = (composerContext.selectedWorkspacePath == nil && composerContext.selectedProjectId.isEmpty) ? .on : .off
        wsMenu.addItem(defaultWs)

        let recentPaths = composerContext.recentWorkspaces
        if !recentPaths.isEmpty {
            wsMenu.addItem(NSMenuItem.separator())
            for wp in recentPaths {
                let name = URL(fileURLWithPath: wp).lastPathComponent
                let wItem = NSMenuItem(title: "📁 \(name) (\(wp))", action: #selector(menuPickWorkspacePath(_:)), keyEquivalent: "")
                wItem.target = self
                wItem.representedObject = MenuBox(wp)
                wItem.state = (composerContext.selectedWorkspacePath == wp) ? .on : .off
                wsMenu.addItem(wItem)
            }
        }

        let projIds = knownProjectsProvider?() ?? []
        if !projIds.isEmpty {
            wsMenu.addItem(NSMenuItem.separator())
            for pid in projIds {
                let pItem = NSMenuItem(title: L10n.fmt("composer.projectPrefix", ["id": pid]), action: #selector(menuPickProjectId(_:)), keyEquivalent: "")
                pItem.target = self
                pItem.representedObject = MenuBox(pid)
                pItem.state = (composerContext.selectedProjectId == pid) ? .on : .off
                wsMenu.addItem(pItem)
            }
        }

        wsMenu.addItem(NSMenuItem.separator())
        let pickFolder = NSMenuItem(title: L10n.tr("composer.chooseWorkspace"), action: #selector(menuChooseWorkspaceFolder), keyEquivalent: "")
        pickFolder.target = self
        wsMenu.addItem(pickFolder)

        wsRoot.submenu = wsMenu
        menu.addItem(wsRoot)

        // 6. Model selector submenu
        let modelRoot = NSMenuItem(title: L10n.fmt("composer.modelRoot", ["model": selectedModelLabel()]), action: nil, keyEquivalent: "")
        let modelMenu = NSMenu()
        let models: [(String, String)] = [
            (L10n.tr("composer.modelFlash"), "flash"),
            (L10n.tr("composer.modelPro"), "pro"),
            (L10n.tr("composer.modelFlashLite"), "flash_lite"),
        ]
        for (idx, m) in models.enumerated() {
            let item = NSMenuItem(title: m.0, action: #selector(pickModel(_:)), keyEquivalent: "")
            item.target = self
            item.tag = idx
            item.state = (selectedModelAlias == m.1) ? .on : .off
            modelMenu.addItem(item)
        }
        modelRoot.submenu = modelMenu
        menu.addItem(modelRoot)

        menu.addItem(NSMenuItem.separator())

        // 7. Handoff & collapse
        let autoFocusItem = NSMenuItem(title: L10n.tr("composer.autoOpenAgy"), action: #selector(menuToggleAutoOpenAgy), keyEquivalent: "")
        autoFocusItem.target = self
        autoFocusItem.state = composerContext.autoOpenAgyAfterSend ? .on : .off
        menu.addItem(autoFocusItem)

        let handoffItem = NSMenuItem(title: L10n.tr("composer.handoffDraft"), action: #selector(menuHandOffDraftToAgy), keyEquivalent: "")
        handoffItem.target = self
        menu.addItem(handoffItem)

        let cancelItem = NSMenuItem(title: L10n.tr("composer.collapse"), action: #selector(handleCancelFromMenu), keyEquivalent: "")
        cancelItem.target = self
        menu.addItem(cancelItem)

        isShowingPopupMenu = true
        NSMenu.popUpContextMenu(menu, with: event, for: self)
        isShowingPopupMenu = false
    }

    private func selectedModelLabel() -> String {
        switch selectedModelAlias {
        case "pro": return "Pro"
        case "flash_lite": return "Flash Lite"
        default: return "Flash"
        }
    }

    private func collectRecentConversationsForMenu() -> [(id: String, title: String)] {
        var merged: [(id: String, title: String)] = []
        var seen = Set<String>()

        for r in recentConversationsProvider?() ?? [] {
            if !seen.contains(r.id) {
                seen.insert(r.id)
                merged.append((r.id, r.title))
            }
        }
        for c in completedResultsProvider?() ?? [] {
            if !c.conversationId.isEmpty && !seen.contains(c.conversationId) {
                seen.insert(c.conversationId)
                merged.append((c.conversationId, c.promptText))
            }
        }
        return Array(merged.prefix(10))
    }

    private func presentOpenPanel(title: String, chooseFiles: Bool, chooseDirectories: Bool, allowMultiple: Bool, onSelected: @escaping ([URL]) -> Void) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.isPresentingModalPanel = true
            if #available(macOS 14.0, *) {
                NSApp.activate()
            } else {
                NSApp.activate(ignoringOtherApps: true)
            }
            let panel = NSOpenPanel()
            panel.title = title
            panel.canChooseFiles = chooseFiles
            panel.canChooseDirectories = chooseDirectories
            panel.allowsMultipleSelection = allowMultiple
            panel.resolvesAliases = true
            panel.level = NSWindow.Level(rawValue: NSWindow.Level.statusBar.rawValue + 1)

            let response = panel.runModal()
            self.isPresentingModalPanel = false
            if response == .OK, !panel.urls.isEmpty {
                onSelected(panel.urls)
            }
            self.window?.makeKeyAndOrderFront(nil)
            self.focusPromptInput()
        }
    }

    @objc private func menuClearSlashCommand() {
        composerContext.slashCommand = nil
    }

    @objc private func menuClearWorkspace() {
        composerContext.selectedWorkspacePath = nil
        composerContext.selectedProjectId = ""
    }

    @objc private func menuRemoveAttachment(_ sender: NSMenuItem) {
        composerContext.removeAttachment(at: sender.tag)
    }

    @objc private func menuClearAllAttachments() {
        composerContext.clearTurnAttachments()
    }

    @objc private func menuAddImagesOrFiles() {
        presentOpenPanel(title: L10n.tr("composer.panelAttachFiles"), chooseFiles: true, chooseDirectories: false, allowMultiple: true) { [weak self] urls in
            self?.composerContext.addFiles(urls: urls)
        }
    }

    @objc private func menuPasteClipboardImage() {
        _ = composerContext.attachClipboardImageOrFiles()
        focusPromptInput()
    }

    @objc private func menuQuoteClipboardText() {
        _ = composerContext.attachClipboardQuote()
        focusPromptInput()
    }

    @objc private func menuMentionFilesOrFolders() {
        presentOpenPanel(title: L10n.tr("composer.panelMentionPaths"), chooseFiles: true, chooseDirectories: true, allowMultiple: true) { [weak self] urls in
            self?.composerContext.addFiles(urls: urls)
        }
    }

    @objc private func menuAttachRule(_ sender: NSMenuItem) {
        guard let box = sender.representedObject as? MenuBox,
              let pair = box.value as? (String, URL) else { return }
        composerContext.addAttachment(.rule(name: pair.0, url: pair.1))
    }

    @objc private func menuAttachConversation(_ sender: NSMenuItem) {
        guard let box = sender.representedObject as? MenuBox,
              let pair = box.value as? (String, String) else { return }
        composerContext.addAttachment(.conversation(id: pair.0, title: pair.1))
    }

    @objc private func menuPickSlashCommand(_ sender: NSMenuItem) {
        guard let box = sender.representedObject as? MenuBox,
              let cmd = box.value as? String else { return }
        composerContext.slashCommand = cmd
    }

    @objc private func menuSelectDefaultWorkspace() {
        composerContext.selectedWorkspacePath = nil
        composerContext.selectedProjectId = ""
    }

    @objc private func menuPickWorkspacePath(_ sender: NSMenuItem) {
        guard let box = sender.representedObject as? MenuBox,
              let path = box.value as? String else { return }
        composerContext.selectedWorkspacePath = path
    }

    @objc private func menuPickProjectId(_ sender: NSMenuItem) {
        guard let box = sender.representedObject as? MenuBox,
              let pid = box.value as? String else { return }
        composerContext.selectedProjectId = pid
    }

    @objc private func menuChooseWorkspaceFolder() {
        presentOpenPanel(title: L10n.tr("composer.panelChooseWorkspace"), chooseFiles: false, chooseDirectories: true, allowMultiple: false) { [weak self] urls in
            if let dir = urls.first {
                self?.composerContext.selectedWorkspacePath = dir.path
            }
        }
    }

    @objc private func menuToggleAutoOpenAgy() {
        composerContext.autoOpenAgyAfterSend.toggle()
    }

    @objc private func menuHandOffDraftToAgy() {
        let draft = promptField.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
        let built: String
        if composerContext.hasSendableContent(promptText: draft) {
            built = composerContext.buildSubmission(rawText: draft).finalPrompt
        } else {
            built = ""
        }
        composerContext.clearTurnAttachments()
        onHandOffToAgy?(built)
    }

    @objc private func pickModel(_ sender: NSMenuItem) {
        let aliases = ["flash", "pro", "flash_lite"]
        guard sender.tag >= 0 && sender.tag < aliases.count else { return }
        selectedModelAlias = aliases[sender.tag]
        onModelChanged?(selectedModelAlias)
    }

    @objc private func handleCancelFromMenu() {
        onCancelComposer?()
    }

    // MARK: - Mouse Handling

    override func mouseDown(with event: NSEvent) {
        dragStartMouseInScreen = NSEvent.mouseLocation
        dragStartWindowOrigin = window?.frame.origin
        choreographer.beginDragTracking(mouse: NSEvent.mouseLocation)
        didDrag = false
        dockModeAtMouseDown = dockMode
        onUserInteracted?()

        let localPt = convert(event.locationInWindow, from: nil)
        if dockMode == .icons && dockSegmentIndex(at: localPt) == nil && interactivePetHitRect().contains(localPt) {
            choreographer.handleMouseDownOnPet()
            needsDisplay = true
        }
    }

    override func mouseDragged(with event: NSEvent) {
        guard let startMouse = dragStartMouseInScreen,
              let startOrigin = dragStartWindowOrigin,
              let win = window else { return }
        let cur = NSEvent.mouseLocation
        let startedNow = !didDrag && hypot(cur.x - startMouse.x, cur.y - startMouse.y) > 3.0
        if startedNow {
            didDrag = true
        }
        choreographer.updateDragTracking(mouse: cur, startedDraggingNow: startedNow)
        let nextOrigin = NSPoint(
            x: startOrigin.x + (cur.x - startMouse.x),
            y: startOrigin.y + (cur.y - startMouse.y)
        )
        win.setFrameOrigin(nextOrigin)
        onDragMoved?(win.frame)
    }

    override func mouseUp(with event: NSEvent) {
        if didDrag {
            choreographer.endDragTracking(bounds: bounds, petVisualSize: petVisualSize)
            if let origin = window?.frame.origin {
                onDragEnded?(origin)
            }
        } else {
            let localPt = convert(event.locationInWindow, from: nil)
            if dockMode == .icons {
                if let seg = dockSegmentIndex(at: localPt) {
                    switch seg {
                    case 0: onComposeClicked?()
                    case 1: onVoiceClicked?()
                    case 2: onBellClicked?()
                    default: break
                    }
                } else if dockModeAtMouseDown == .icons {
                    let frontBid = (NSWorkspace.shared.frontmostApplication?.bundleIdentifier ?? "").lowercased()
                    let frontName = (NSWorkspace.shared.frontmostApplication?.localizedName ?? "").lowercased()
                    let agyAlreadyFront = frontBid.contains("antigravity") || frontName.contains("antigravity")
                    choreographer.triggerTapReaction(
                        allowSpecialTrick: (event.clickCount >= 2 || agyAlreadyFront),
                        room: computeScreenRoomHints(),
                        bounds: bounds,
                        petVisualSize: petVisualSize
                    )
                    needsDisplay = true
                    onFocusAGY?()
                }
            } else {
                if wideLeftCircleRect().contains(localPt) {
                    if dockMode == .voice && isVoiceListening {
                        onStopVoiceRequested?()
                    } else {
                        showAddContextMenu(at: event)
                    }
                } else if wideSendCircleRect().contains(localPt) {
                    submitCurrentPrompt()
                } else if wideDockRect().contains(localPt) {
                    focusPromptInput()
                } else {
                    // Clicking outside the input bar (e.g., on the pet) smoothly collapses the input bar
                    onCancelComposer?()
                }
            }
        }
        dragStartMouseInScreen = nil
        dragStartWindowOrigin = nil
        didDrag = false
    }

    override func rightMouseDown(with event: NSEvent) {
        onContextMenuRequested?(event)
    }
}

final class PetPanel: NSPanel {
    var allowsKeyInput = false

    init(contentRect: NSRect) {
        super.init(
            contentRect: contentRect,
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
        isMovableByWindowBackground = false
        hidesOnDeactivate = false
        acceptsMouseMovedEvents = true
    }

    override var canBecomeKey: Bool { allowsKeyInput }
    override var canBecomeMain: Bool { false }
}
