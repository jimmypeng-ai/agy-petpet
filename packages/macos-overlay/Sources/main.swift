import AppKit
import Foundation

final class AppDelegate: NSObject, NSApplicationDelegate {
    private var statusItem: NSStatusItem!
    private var panel: PetPanel!
    private var petView: PetView!
    private var hoverCard: HoverCardPanel!
    private var directoryWatcher: DirectoryWatcher?
    private var endpointWatcher: DirectoryWatcher?
    private var tickCount: Int = 0

    private let stateStore = StateStore()
    private let socketServer = SocketServer()
    private let localStudioServer = LocalStudioServer()
    private let agyClient = AgyClient()
    private let voiceController = VoiceInputController()
    private let windowSnapper = WindowSnapper()
    private lazy var controlCenter: PetControlCenterController = {
        let cc = PetControlCenterController()
        cc.onSelectSkinId = { [weak self] sid in
            self?.selectSkinById(sid)
        }
        cc.onSizeChanged = { [weak self] newSize in
            self?.updateWindowSize(newSize)
        }
        cc.onOpacityChanged = { [weak self] newAlpha in
            guard let self = self else { return }
            self.petOpacity = newAlpha
            self.defaults.set(Double(newAlpha), forKey: "petOpacity")
            self.panel.alphaValue = newAlpha
        }
        cc.onToggleAlwaysShowDock = { [weak self] on in
            guard let self = self else { return }
            self.petView.alwaysShowDock = on
            self.defaults.set(on, forKey: "alwaysShowDock")
            self.refreshMenu()
        }
        cc.onToggleShowBubble = { [weak self] on in
            guard let self = self else { return }
            self.petView.showBubble = on
            self.defaults.set(on, forKey: "showBubble")
            self.refreshMenu()
        }
        cc.onToggleAmbient = { [weak self] on in
            guard let self = self else { return }
            self.stateStore.ambientEnabled = on
            self.defaults.set(on, forKey: "ambientEnabled")
            self.stateStore.tick()
            self.refreshMenu()
        }
        cc.onToggleSleep = { [weak self] on in
            guard let self = self else { return }
            self.stateStore.sleepEnabled = on
            self.defaults.set(on, forKey: "sleepEnabled")
            if !on { self.stateStore.recordUserInteraction() }
            self.refreshMenu()
        }
        cc.onToggleClickThrough = { [weak self] on in
            guard let self = self else { return }
            self.clickThrough = on
            self.defaults.set(on, forKey: "clickThrough")
            self.panel.ignoresMouseEvents = on
            if on { self.closeNotificationCard() }
            self.refreshMenu()
        }
        cc.onToggleSnap = { [weak self] on in
            guard let self = self else { return }
            self.windowSnapper.isSnapEnabled = on
            if on, let target = self.windowSnapper.targetOrigin(panelSize: self.panel.frame.size, allowOffscreenFallback: true) {
                self.startSnapGlide(to: target)
            } else {
                self.isGlidingToSnap = false
            }
            self.refreshMenu()
        }
        cc.onSelectSnapCorner = { [weak self] corner in
            guard let self = self else { return }
            self.windowSnapper.corner = corner
            self.windowSnapper.clearCustomOffset()
            self.windowSnapper.isSnapEnabled = true
            if let target = self.windowSnapper.targetOrigin(panelSize: self.panel.frame.size, allowOffscreenFallback: true) {
                self.startSnapGlide(to: target)
            }
            self.refreshMenu()
        }
        cc.onSelectArchetype = { [weak self] arch in
            guard let self = self else { return }
            if let sid = self.petView.skin?.id {
                var dict = (self.defaults.dictionary(forKey: Self.archetypeOverridesKey) as? [String: String]) ?? [:]
                dict[sid] = arch.rawValue
                self.defaults.set(dict, forKey: Self.archetypeOverridesKey)
            }
            self.petView.archetypeOverride = arch
            self.triggerActiveSignatureMenu()
            self.refreshMenu()
        }
        cc.onClearArchetypeOverride = { [weak self] in
            self?.clearSkinArchetypeOverride()
        }
        cc.onTriggerSignature = { [weak self] in
            self?.triggerActiveSignatureMenu()
        }
        cc.onTriggerTrick = { [weak self] trick in
            guard let self = self else { return }
            self.stateStore.recordUserInteraction()
            self.bumpHighRate(duration: 2.0)
            self.petView.choreographer.triggerSpecialTrick(trick, bounds: self.petView.bounds, petVisualSize: self.petView.petVisualSize)
        }
        cc.onTriggerSleepPreview = { [weak self] in
            self?.triggerSleepTest()
        }
        cc.onOpenStudio = { [weak self] in
            self?.openWebStudio()
        }
        cc.onImportSkin = { [weak self] in
            self?.importSkinPackage()
        }
        cc.onReloadSkins = { [weak self] in
            self?.handleReloadSkins()
        }
        return cc
    }()
    private lazy var skinCustomizer: SkinCustomizerController = {
        let ctrl = SkinCustomizerController()
        ctrl.onOpenWebStudio = { [weak self] in
            self?.openWebStudio()
        }
        ctrl.onTriggerAiHatch = { [weak self] petName, refCG, styleEff in
            guard let self = self else { return }
            var savedRefPath: String? = nil
            if let cg = refCG, let png = SkinImageProcessor.encodePNG(cg) {
                let uploadsDir = ComposerContextState.uploadsDir
                try? FileManager.default.createDirectory(at: uploadsDir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
                let fileURL = uploadsDir.appendingPathComponent("hatch-ref-\(Int(Date().timeIntervalSince1970 * 1000)).png")
                if (try? png.write(to: fileURL, options: .atomic)) != nil {
                    savedRefPath = fileURL.path
                }
            }
            let styleKey: String
            switch styleEff {
            case .sticker: styleKey = "chibi-sticker"
            case .pixelize, .original: styleKey = "pixel-game"
            }
            let slug = SkinLoader.sanitizeSkinId(petName, fallbackPrefix: "ai-pet")
            let fullPrompt = LocalStudioServer.buildAiHatchPrompt(
                userPrompt: petName,
                stylePreset: styleKey,
                skinName: petName,
                slug: slug,
                fiveStates: false,
                refImagePath: savedRefPath
            )
            _ = self.triggerAiHatchFromBridge(prompt: fullPrompt, title: "✨ AI 孵宠: \(petName)")
        }
        return ctrl
    }()

    private var skins: [LoadedSkin] = []
    private var animTimer: Timer?
    private var tickTimer: Timer?
    private var lastFrameStepAt = Date()
    private var lastAnimTickAt = Date()
    private var lastRedrawAt = Date()
    private var lastUserDragAt: Date = .distantPast
    private var lastSnapPollAt: Date = .distantPast
    private var snapXSpring = SpringValue(value: 0, target: 0)
    private var snapYSpring = SpringValue(value: 0, target: 0)
    private var isGlidingToSnap = false
    private enum FrameGear: Equatable {
        case active60
        case calmIdle24
        case sleep12
    }
    private var currentFrameGear: FrameGear = .calmIdle24
    private var highRateHoldUntil: Date = .distantPast
    private var globalMouseMonitor: Any?
    private var localMouseMonitor: Any?
    private var workspaceObservers: [NSObjectProtocol] = []
    private var defaultCenterObservers: [NSObjectProtocol] = []

    private static let archetypeOverridesKey = "skinArchetypeOverrides"
    private var homeOrigin: NSPoint = .zero
    private var wasApplyingExcursion = false
    private let defaults = UserDefaults.standard
    private var petSize: CGFloat = 104
    private var petOpacity: CGFloat = 1.0
    private var clickThrough = false
    private var isHidden = false
    private var activeSubmittedTitle: String?
    private var activeSubmittedConvId: String?

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)

        let savedSize = defaults.double(forKey: "petSizeV2")
        if savedSize >= 80 && savedSize <= 260 { petSize = CGFloat(savedSize) }
        let savedAlpha = defaults.double(forKey: "petOpacity")
        if savedAlpha >= 0.3 && savedAlpha <= 1.0 { petOpacity = CGFloat(savedAlpha) }
        clickThrough = defaults.bool(forKey: "clickThrough")
        stateStore.ambientEnabled = defaults.object(forKey: "ambientEnabled") as? Bool ?? true
        stateStore.sleepEnabled = defaults.object(forKey: "sleepEnabled") as? Bool ?? true

        let panelSize = NSSize(width: max(276, petSize + 52), height: petSize + 96)
        let origin: NSPoint
        if windowSnapper.isSnapEnabled,
           let snapped = windowSnapper.targetOrigin(panelSize: panelSize, allowOffscreenFallback: true) {
            origin = snapped
        } else {
            origin = loadSavedOrigin()
        }
        let frame = NSRect(origin: origin, size: panelSize)
        snapXSpring.snap(to: origin.x)
        snapYSpring.snap(to: origin.y)
        panel = PetPanel(contentRect: frame)
        panel.alphaValue = petOpacity
        panel.ignoresMouseEvents = clickThrough

        petView = PetView(frame: NSRect(origin: .zero, size: frame.size))
        petView.autoresizingMask = [.width, .height]
        homeOrigin = origin
        petView.homeOriginHint = origin
        petView.petVisualSize = petSize
        petView.showBubble = defaults.object(forKey: "showBubble") as? Bool ?? true
        petView.gazeFollowEnabled = defaults.object(forKey: "gazeFollowV2") as? Bool ?? false
        petView.alwaysShowDock = defaults.object(forKey: "alwaysShowDock") as? Bool ?? false
        petView.pixelCrispMode = defaults.object(forKey: "pixelCrispMode") as? Bool ?? false
        if let savedModel = defaults.string(forKey: "selectedModelAlias") {
            petView.selectedModelAlias = savedModel
        }

        petView.onUserInteracted = { [weak self] in
            self?.stateStore.recordUserInteraction()
        }
        petView.onPetted = { [weak self] in
            self?.stateStore.triggerPettedReaction()
        }
        petView.onDragMoved = { [weak self] newFrame in
            self?.isGlidingToSnap = false
            self?.wasApplyingExcursion = false
            self?.updateHomeOrigin(newFrame.origin)
            if self?.hoverCard.isVisible == true {
                self?.hoverCard.positionUnderPet(petFrame: newFrame)
            }
        }
        petView.onDragEnded = { [weak self] newOrigin in
            guard let self = self else { return }
            self.lastUserDragAt = Date()
            self.wasApplyingExcursion = false
            self.updateHomeOrigin(newOrigin)
            let outcome = self.windowSnapper.evaluateDragEnd(droppedOrigin: newOrigin, panelSize: self.panel.frame.size)
            if let toast = outcome.toast {
                self.stateStore.showToast(bubble: toast, state: .waving, duration: 2.2)
                self.refreshMenu()
            }
            if let target = outcome.targetOrigin {
                self.startSnapGlide(to: target)
                self.updateHomeOrigin(target)
                self.saveOrigin(target)
            } else {
                self.saveOrigin(newOrigin)
                if self.hoverCard.isVisible {
                    self.hoverCard.positionUnderPet(petFrame: self.panel.frame)
                }
            }
        }
        petView.onFocusAGY = { [weak self] in
            self?.focusAntigravity()
        }
        petView.onComposeClicked = { [weak self] in
            self?.enterComposerMode(voice: false)
        }
        petView.onVoiceClicked = { [weak self] in
            self?.enterComposerMode(voice: true)
        }
        petView.onBellClicked = { [weak self] in
            self?.toggleNotificationCard()
        }
        petView.onCancelComposer = { [weak self] in
            self?.exitComposerMode()
        }
        petView.onStopVoiceRequested = { [weak self] in
            self?.voiceController.stopListening()
        }
        petView.onModelChanged = { [weak self] alias in
            self?.defaults.set(alias, forKey: "selectedModelAlias")
        }
        petView.onSubmitPrompt = { [weak self] prompt, model in
            self?.submitNewChat(prompt: prompt, model: model)
        }
        petView.onSubmitComposer = { [weak self] prompt, title, projectId, model, autoOpen in
            self?.submitNewChat(prompt: prompt, displayTitle: title, projectId: projectId, model: model, autoOpenAgy: autoOpen)
        }
        petView.onDropRevealComposer = { [weak self] in
            self?.enterComposerMode(voice: false, clearAttachments: false)
        }
        petView.onHandOffToAgy = { [weak self] draft in
            self?.handOffDraftToAntigravity(draft)
        }
        petView.recentConversationsProvider = { [weak self] in
            return self?.agyClient.recentConversations ?? []
        }
        petView.completedResultsProvider = { [weak self] in
            return self?.stateStore.completedResultsList() ?? []
        }
        petView.knownProjectsProvider = { [weak self] in
            return self?.agyClient.knownProjectIds ?? []
        }
        petView.onContextMenuRequested = { [weak self] event in
            guard let self = self else { return }
            self.closeNotificationCard()
            NSMenu.popUpContextMenu(self.buildMenu(), with: event, for: self.petView)
        }

        panel.contentView = petView
        panel.orderFrontRegardless()

        hoverCard = HoverCardPanel()
        hoverCard.onClose = { [weak self] in
            self?.closeNotificationCard()
        }
        hoverCard.onSubmitFollowUp = { [weak self] text in
            self?.handleInlineFollowUpSubmit(text)
        }
        hoverCard.onStopClicked = { [weak self] in
            self?.handleStopFromRunningPill()
        }
        hoverCard.onResultBodyClicked = { [weak self] in
            self?.closeNotificationCard()
            self?.focusAntigravity()
        }
        hoverCard.onRunningBodyClicked = { [weak self] in
            self?.closeNotificationCard()
            self?.focusAntigravity()
        }

        voiceController.onTranscript = { [weak self] text in
            self?.petView.setPromptText(text)
        }
        voiceController.onAudioLevel = { [weak self] level in
            self?.petView.voiceAudioLevel = level
        }
        voiceController.onError = { [weak self] msg in
            guard let self = self else { return }
            self.petView.isVoiceListening = false
            self.stateStore.showToast(bubble: msg, state: .failed, duration: 3.0)
        }
        voiceController.onStopped = { [weak self] in
            self?.petView.isVoiceListening = false
            self?.petView.voiceAudioLevel = 0
        }

        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let btn = statusItem.button {
            if let sym = NSImage(systemSymbolName: "pawprint.fill", accessibilityDescription: "PetPet") {
                sym.isTemplate = true
                btn.image = sym
            } else {
                btn.title = "🐾"
            }
        }

        stateStore.onChange = { [weak self] snap in
            guard let self = self else { return }
            self.petView.snapshot = snap
            self.refreshMenu()
            self.syncCardWithState(snap)
            self.bumpHighRate(duration: 0.8)
        }

        socketServer.onSyncQuery = { [weak self] payload in
            guard let self = self else { return "{}" }
            if let ctrl = payload["control"] as? String, !ctrl.isEmpty {
                return "{}"
            }
            return self.stateStore.consumeHookReply(for: payload)
        }

        socketServer.onEvent = { [weak self] payload in
            guard let self = self else { return }
            if let ctrl = payload["control"] as? String {
                if ctrl == "reloadSkin" {
                    let targetId = payload["skinId"] as? String
                    self.reloadSkins(preferSavedId: targetId, toastOnChange: true)
                    self.refreshMenu()
                    return
                }
                if ctrl == "agyEndpoint" {
                    self.agyClient.updateEndpoint(
                        address: payload["address"] as? String,
                        csrfToken: payload["csrfToken"] as? String,
                        projectId: payload["projectId"] as? String
                    )
                    self.refreshMenu()
                    return
                }
            }

            // Capture AGY endpoint piggybacked from hooks if present
            self.agyClient.updateEndpoint(
                address: payload["_agyAddress"] as? String,
                csrfToken: payload["_agyToken"] as? String,
                projectId: payload["_agyProjectId"] as? String
            )

            self.stateStore.handleHookPayload(payload)
        }
        socketServer.start()

        localStudioServer.isAgyConnectedProvider = { [weak self] in
            guard let self = self else { return false }
            if !self.agyClient.isConnected {
                _ = self.agyClient.reloadFromDiskIfChanged()
            }
            return self.agyClient.isConnected
        }
        localStudioServer.onApplyLocalSkin = { [weak self] skinId in
            guard let self = self else { return }
            self.reloadSkins(preferSavedId: skinId, toastOnChange: false)
            if let active = self.petView.skin {
                self.stateStore.showToast(bubble: "已换上新皮肤: \(active.displayName) ✨")
            }
            self.refreshMenu()
            self.refreshHoverCardIfVisible()
        }
        localStudioServer.onTriggerAiHatch = { [weak self] prompt, title in
            return self?.triggerAiHatchFromBridge(prompt: prompt, title: title) ?? false
        }
        localStudioServer.start()

        agyClient.onStateChanged = { [weak self] in
            self?.refreshMenu()
        }
        agyClient.onConversationsSynced = { [weak self] list in
            self?.stateStore.reconcileRemoteConversations(list)
        }
        agyClient.probeAndSync()

        reloadSkins(preferSavedId: defaults.string(forKey: "selectedSkinId") ?? "voxel-shiba-3d", toastOnChange: false)
        refreshMenu()

        directoryWatcher = DirectoryWatcher(directories: [SkinLoader.exportsDir, SkinLoader.localSkinsDir]) { [weak self] in
            self?.handleDirectoryAutoReload()
        }
        endpointWatcher = DirectoryWatcher(directories: [AgyClient.petpetDir]) { [weak self] in
            guard let self = self else { return }
            if self.agyClient.reloadFromDiskIfChanged() {
                self.agyClient.probeAndSync(allowDiskRetry: false)
            }
        }

        scheduleAnimTimer(gear: .active60)
        highRateHoldUntil = Date().addingTimeInterval(1.0)

        let tTimer = Timer(timeInterval: 0.5, repeats: true) { [weak self] _ in
            guard let self = self else { return }
            self.stateStore.tick()
            self.tickCount &+= 1
            if self.tickCount % 16 == 0 {
                self.agyClient.probeAndSync()
            }
        }
        RunLoop.main.add(tTimer, forMode: .common)
        tickTimer = tTimer

        // Click anywhere outside the composer or open result capsule to smoothly collapse it
        globalMouseMonitor = NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown]) { [weak self] _ in
            DispatchQueue.main.async {
                self?.handleAnyMouseDown(at: NSEvent.mouseLocation)
            }
        }
        localMouseMonitor = NSEvent.addLocalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown]) { [weak self] event in
            self?.handleAnyMouseDown(at: NSEvent.mouseLocation)
            return event
        }

        let wsCenter = NSWorkspace.shared.notificationCenter
        workspaceObservers.append(wsCenter.addObserver(
            forName: NSWorkspace.activeSpaceDidChangeNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.handleSpaceOrWindowEnvironmentChange(isSpaceSwitch: true)
        })
        workspaceObservers.append(wsCenter.addObserver(
            forName: NSWorkspace.didActivateApplicationNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.handleSpaceOrWindowEnvironmentChange(isSpaceSwitch: false)
        })

        defaultCenterObservers.append(NotificationCenter.default.addObserver(
            forName: NSApplication.didChangeScreenParametersNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.handleSpaceOrWindowEnvironmentChange(isSpaceSwitch: true)
        })
    }

    func applicationWillTerminate(_ notification: Notification) {
        if let mon = globalMouseMonitor {
            NSEvent.removeMonitor(mon)
            globalMouseMonitor = nil
        }
        if let mon = localMouseMonitor {
            NSEvent.removeMonitor(mon)
            localMouseMonitor = nil
        }
        let wsCenter = NSWorkspace.shared.notificationCenter
        for obs in workspaceObservers {
            wsCenter.removeObserver(obs)
        }
        workspaceObservers.removeAll()
        for obs in defaultCenterObservers {
            NotificationCenter.default.removeObserver(obs)
        }
        defaultCenterObservers.removeAll()
        voiceController.stopListening()
        directoryWatcher?.stop()
        endpointWatcher?.stop()
        socketServer.stop()
        localStudioServer.stop()
        animTimer?.invalidate()
        tickTimer?.invalidate()
    }

    private func handleAnyMouseDown(at mouse: NSPoint) {
        guard !petView.isShowingPopupMenu && !petView.isPresentingModalPanel else { return }

        if petView.dockMode != .icons && !petView.activeDockScreenRect().contains(mouse) {
            exitComposerMode()
        }

        if hoverCard.isVisible && !hoverCard.isClosingCard {
            if hoverCard.activeCapsuleScreenRect().contains(mouse) {
                return
            }
            if petView.dockMode == .icons && petView.dockVisibility > 0.25 && petView.bellButtonScreenRect().contains(mouse) {
                return
            }
            if hoverCard.showingRunningState {
                if hoverCard.isFollowUpExpanded {
                    hoverCard.setFollowUpOpen(false)
                }
            } else {
                closeNotificationCard()
            }
        }
    }

    private func updateHomeOrigin(_ pt: NSPoint) {
        homeOrigin = pt
        petView.homeOriginHint = pt
    }

    private func syncArchetypeOverrideForActiveSkin() {
        guard let sid = petView.skin?.id else {
            petView.archetypeOverride = nil
            return
        }
        let dict = defaults.dictionary(forKey: Self.archetypeOverridesKey) as? [String: String]
        if let raw = dict?[sid], let arch = PetInteractionArchetype(rawValue: raw) {
            petView.archetypeOverride = arch
        } else {
            petView.archetypeOverride = nil
        }
    }

    private func handleSpaceOrWindowEnvironmentChange(isSpaceSwitch: Bool) {
        windowSnapper.noteSpaceOrAppTransition()
        isGlidingToSnap = false
        petView.choreographer.cancelScreenExcursion()
        if wasApplyingExcursion {
            panel.setFrameOrigin(homeOrigin)
            wasApplyingExcursion = false
        }
        ensurePanelVisibleAndOnScreen()
        if isSpaceSwitch {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.38) { [weak self] in
                self?.ensurePanelVisibleAndOnScreen()
            }
        }
    }

    private func ensurePanelVisibleAndOnScreen() {
        guard !isHidden else { return }
        let curFrame = panel.frame
        let hasValidOverlap = NSScreen.screens.contains { scr in
            let inter = scr.visibleFrame.intersection(curFrame)
            return !inter.isNull && inter.width >= 64 && inter.height >= 64
        }
        if !hasValidOverlap, !wasApplyingExcursion, let targetScreen = panel.screen ?? NSScreen.main ?? NSScreen.screens.first {
            let vf = targetScreen.visibleFrame
            let clampedX = max(vf.minX + 8, min(vf.maxX - curFrame.width - 8, curFrame.origin.x))
            let clampedY = max(vf.minY + 8, min(vf.maxY - curFrame.height - 8, curFrame.origin.y))
            let fixed = NSPoint(x: clampedX, y: clampedY)
            panel.setFrameOrigin(fixed)
            updateHomeOrigin(fixed)
            saveOrigin(fixed)
        }
        panel.orderFrontRegardless()
        if hoverCard.isVisible && !hoverCard.isClosingCard {
            hoverCard.positionUnderPet(petFrame: panel.frame)
            hoverCard.orderFrontRegardless()
        }
    }

    // MARK: - Composer & Voice Modes

    private func enterComposerMode(voice: Bool, placeholder: String = "开始新聊天", clearAttachments: Bool = true) {
        stateStore.recordUserInteraction()
        petView.choreographer.cancelScreenExcursion()
        if wasApplyingExcursion {
            panel.setFrameOrigin(homeOrigin)
            wasApplyingExcursion = false
        }
        closeNotificationCard()
        if clearAttachments {
            petView.composerContext.clearTurnAttachments()
        }

        panel.allowsKeyInput = true
        panel.makeKeyAndOrderFront(nil)

        petView.composerPlaceholder = placeholder
        petView.setPromptText("")
        if voice {
            petView.isVoiceListening = true
            petView.dockMode = .voice
            voiceController.startListening()
        } else {
            petView.isVoiceListening = false
            petView.dockMode = .composer
        }
    }

    private func handleInlineFollowUpSubmit(_ text: String) {
        stateStore.recordUserInteraction()
        if hoverCard.showingRunningState {
            let cid = hoverCard.activeConversationId.isEmpty ? activeSubmittedConvId : hoverCard.activeConversationId
            stateStore.enqueueFollowUp(text: text, conversationId: cid)
            hoverCard.updateRunningStatus("已追加跟进 · 正在思考")
            return
        }

        if !agyClient.isConnected {
            _ = agyClient.reloadFromDiskIfChanged()
        }
        guard agyClient.isConnected else {
            stateStore.showToast(bubble: "请先在 AGY 中发一次消息以建立连接", state: .waiting, duration: 3.0)
            return
        }

        let target = hoverCard.currentSelectedResult ?? stateStore.completedResultsList().first
        let targetConvId = target?.conversationId ?? ""
        let fallbackPrompt: String
        if let prev = target {
            let cleanReply = String(prev.replyText.prefix(500))
            let transcriptRef = prev.transcriptPath.map { ", transcript: \($0)" } ?? ""
            fallbackPrompt = "【延续指定对话上下文】\n[Referenced Conversation: \"\(prev.promptText)\" (id: \(prev.conversationId)\(transcriptRef))]\n该轮问题：\(prev.promptText)\n该轮回复：\(cleanReply)\n\n继续跟进：\(text)"
        } else {
            fallbackPrompt = text
        }

        let pendingId = "pending-\(Int(Date().timeIntervalSince1970))"
        activeSubmittedTitle = text
        activeSubmittedConvId = pendingId
        stateStore.registerLocalSubmittedTurn(conversationId: pendingId, prompt: text)
        showRunningCard(title: text, statusText: "正在续写对话", conversationId: pendingId)

        let autoOpen = petView.composerContext.autoOpenAgyAfterSend
        agyClient.continueConversation(
            conversationId: targetConvId,
            followUpText: text,
            fallbackPrompt: fallbackPrompt,
            displayTitle: text,
            projectId: nil,
            model: petView.selectedModelAlias
        ) { [weak self] result in
            guard let self = self else { return }
            switch result {
            case let .success(res):
                self.activeSubmittedConvId = res.conversationId
                self.stateStore.registerLocalSubmittedTurn(
                    conversationId: res.conversationId,
                    replacingPendingId: pendingId,
                    prompt: text
                )
                if self.hoverCard.isVisible && self.hoverCard.showingRunningState {
                    let status = res.continuedInPlace ? "已续写原对话 · 正在思考" : "正在思考"
                    self.hoverCard.showRunning(title: text, statusText: status, conversationId: res.conversationId, preserveFollowUp: true)
                }
                if autoOpen {
                    self.focusAntigravity()
                }
            case let .failure(err):
                self.activeSubmittedTitle = nil
                self.activeSubmittedConvId = nil
                self.closeNotificationCard()
                self.stateStore.showToast(bubble: err.localizedDescription, state: .failed, duration: 4.0)
            }
        }
    }

    private func handleStopFromRunningPill() {
        let cid = hoverCard.activeConversationId.isEmpty ? activeSubmittedConvId : hoverCard.activeConversationId
        stateStore.requestStop(conversationId: cid)
        activeSubmittedTitle = nil
        activeSubmittedConvId = nil
        stateStore.clearAllActiveSessions()
        closeNotificationCard()
        focusAntigravity()
    }

    private func exitComposerMode() {
        voiceController.stopListening()
        petView.isVoiceListening = false
        petView.composerPlaceholder = "开始新聊天"
        petView.setPromptText("")
        petView.composerContext.clearTurnAttachments()
        petView.dockMode = .icons
        panel.allowsKeyInput = false
        panel.resignKey()
    }

    private func handOffDraftToAntigravity(_ draft: String) {
        if !draft.isEmpty {
            let pb = NSPasteboard.general
            pb.clearContents()
            pb.setString(draft, forType: .string)
        }
        exitComposerMode()
        focusAntigravity()
        if !draft.isEmpty {
            stateStore.showToast(bubble: "草稿已复制，请在 AGY 中 ⌘V 粘贴", state: .waving, duration: 3.0)
        }
    }

    private func resizePanelKeepingCenter(width: CGFloat, height: CGFloat) {
        let cur = panel.frame
        let midX = cur.midX
        var x = midX - width / 2
        if let screen = panel.screen ?? NSScreen.main {
            let vf = screen.visibleFrame
            x = max(vf.minX + 8, min(vf.maxX - width - 8, x))
        }
        panel.setFrame(NSRect(x: x, y: cur.origin.y, width: width, height: height), display: true)
        updateHomeOrigin(NSPoint(x: x, y: cur.origin.y))
    }

    @discardableResult
    private func triggerAiHatchFromBridge(prompt: String, title: String) -> Bool {
        if !agyClient.isConnected {
            _ = agyClient.reloadFromDiskIfChanged()
        }
        guard agyClient.isConnected else {
            let pb = NSPasteboard.general
            pb.clearContents()
            pb.setString(prompt, forType: .string)
            stateStore.showToast(bubble: "AGY 尚未连接，已复制 AI 孵宠提示词", state: .waiting, duration: 3.5)
            return false
        }
        submitNewChat(prompt: prompt, displayTitle: title, model: petView.selectedModelAlias, autoOpenAgy: false)
        return true
    }

    private func submitNewChat(
        prompt: String,
        displayTitle: String? = nil,
        projectId: String? = nil,
        model: String,
        autoOpenAgy: Bool = false
    ) {
        if !agyClient.isConnected {
            _ = agyClient.reloadFromDiskIfChanged()
        }
        guard agyClient.isConnected else {
            stateStore.showToast(bubble: "请先在 AGY 中发一次消息以建立连接", state: .waiting, duration: 3.0)
            return
        }

        let title = displayTitle ?? prompt
        exitComposerMode()
        let pendingId = "pending-\(Int(Date().timeIntervalSince1970))"
        activeSubmittedTitle = title
        activeSubmittedConvId = pendingId
        stateStore.registerLocalSubmittedTurn(conversationId: pendingId, prompt: title)

        showRunningCard(title: title, statusText: "正在思考", conversationId: pendingId)

        agyClient.createConversation(prompt: prompt, title: title, projectId: projectId, model: model) { [weak self] result in
            guard let self = self else { return }
            switch result {
            case let .success(convId):
                self.activeSubmittedConvId = convId
                self.stateStore.registerLocalSubmittedTurn(conversationId: convId, replacingPendingId: pendingId, prompt: title)
                if self.hoverCard.isVisible && self.hoverCard.showingRunningState {
                    self.hoverCard.showRunning(title: title, statusText: "正在思考", conversationId: convId, preserveFollowUp: true)
                }
                if autoOpenAgy {
                    self.focusAntigravity()
                }
            case let .failure(err):
                self.activeSubmittedTitle = nil
                self.activeSubmittedConvId = nil
                self.closeNotificationCard()
                self.stateStore.showToast(bubble: err.localizedDescription, state: .failed, duration: 4.0)
            }
        }
    }

    // MARK: - Animation & Reload

    private func bumpHighRate(duration: TimeInterval = 0.6) {
        let nextUntil = Date().addingTimeInterval(duration)
        if nextUntil > highRateHoldUntil {
            highRateHoldUntil = nextUntil
        }
        if currentFrameGear != .active60 {
            scheduleAnimTimer(gear: .active60)
        }
    }

    private func scheduleAnimTimer(gear: FrameGear) {
        if gear == currentFrameGear && animTimer != nil {
            return
        }
        currentFrameGear = gear
        animTimer?.invalidate()
        let interval: TimeInterval
        switch gear {
        case .active60: interval = 1.0 / 60.0
        case .calmIdle24: interval = 1.0 / 24.0
        case .sleep12: interval = 1.0 / 12.0
        }
        let aTimer = Timer(timeInterval: interval, repeats: true) { [weak self] _ in
            self?.stepAnimation()
        }
        RunLoop.main.add(aTimer, forMode: .common)
        animTimer = aTimer
    }

    private func startSnapGlide(to target: NSPoint) {
        bumpHighRate(duration: 0.8)
        if !isGlidingToSnap {
            snapXSpring.value = panel.frame.origin.x
            snapYSpring.value = panel.frame.origin.y
            snapXSpring.velocity = 0
            snapYSpring.velocity = 0
        }
        snapXSpring.target = target.x
        snapYSpring.target = target.y
        isGlidingToSnap = true
    }

    private func stepAnimation() {
        let now = Date()
        let dt = max(0, min(0.12, now.timeIntervalSince(lastAnimTickAt)))
        lastAnimTickAt = now
        petView.animClock += dt
        petView.pollMouseActivity(dt: dt)
        petView.advanceGif(dt: dt)
        petView.stepDockTransitions(dt: dt)
        petView.stepPhysics(dt: dt)

        let snap = petView.snapshot
        let state = snap.state
        let effectiveFps = snap.isSleeping ? 2.0 : state.fps
        let interval = 1.0 / max(1.0, effectiveFps)
        if now.timeIntervalSince(lastFrameStepAt) >= interval {
            lastFrameStepAt = now
            petView.frameIndex &+= 1
        }

        if !windowSnapper.isSnapEnabled,
           !snap.isSleeping,
           !isGlidingToSnap,
           petView.dockMode == .icons,
           (state == .runningRight || state == .runningLeft),
           Date().timeIntervalSince(lastUserDragAt) > 10.0,
           let screen = panel.screen ?? NSScreen.main {
            let visible = screen.visibleFrame
            let delta: CGFloat = (state == .runningRight) ? 1.4 : -1.4
            var nextX = panel.frame.origin.x + delta
            let minX = visible.minX + 16
            let maxX = visible.maxX - panel.frame.width - 16
            nextX = max(minX, min(maxX, nextX))
            let nextPatrolPt = NSPoint(x: nextX, y: panel.frame.origin.y)
            panel.setFrameOrigin(nextPatrolPt)
            updateHomeOrigin(nextPatrolPt)
        }

        if windowSnapper.isSnapEnabled && !petView.isDraggingPet && !isHidden {
            if now.timeIntervalSince(lastSnapPollAt) >= 0.10 {
                lastSnapPollAt = now
                if let target = windowSnapper.targetOrigin(panelSize: panel.frame.size, allowOffscreenFallback: false) {
                    let curTarget = isGlidingToSnap ? NSPoint(x: snapXSpring.target, y: snapYSpring.target) : panel.frame.origin
                    if hypot(target.x - curTarget.x, target.y - curTarget.y) > 0.75 {
                        startSnapGlide(to: target)
                    }
                } else {
                    isGlidingToSnap = false
                }
            }
            if isGlidingToSnap {
                snapXSpring.step(dt: dt, response: 0.18, dampingFraction: 0.92)
                snapYSpring.step(dt: dt, response: 0.18, dampingFraction: 0.92)
                let nextPt = NSPoint(x: round(snapXSpring.value * 2.0) / 2.0, y: round(snapYSpring.value * 2.0) / 2.0)
                panel.setFrameOrigin(nextPt)
                updateHomeOrigin(nextPt)
                if hoverCard.isVisible {
                    hoverCard.positionUnderPet(petFrame: panel.frame)
                }
                if snapXSpring.isSettled && snapYSpring.isSettled {
                    let finalPt = NSPoint(x: snapXSpring.target, y: snapYSpring.target)
                    panel.setFrameOrigin(finalPt)
                    updateHomeOrigin(finalPt)
                    saveOrigin(finalPt)
                    if hoverCard.isVisible {
                        hoverCard.positionUnderPet(petFrame: panel.frame)
                    }
                    isGlidingToSnap = false
                }
            }
        }

        if !petView.isDraggingPet && !isGlidingToSnap && !isHidden {
            let exc = petView.currentScreenExcursion
            if abs(exc.x) > 0.2 || abs(exc.y) > 0.2 {
                let targetScreen = panel.screen ?? NSScreen.main ?? NSScreen.screens.first
                var nx = homeOrigin.x + exc.x
                var ny = homeOrigin.y + exc.y
                if let vf = targetScreen?.visibleFrame {
                    nx = max(vf.minX + 6, min(vf.maxX - panel.frame.width - 6, nx))
                    ny = max(vf.minY + 6, min(vf.maxY - panel.frame.height - 6, ny))
                }
                panel.setFrameOrigin(NSPoint(x: nx, y: ny))
                wasApplyingExcursion = true
                if hoverCard.isVisible {
                    hoverCard.positionUnderPet(petFrame: panel.frame)
                }
            } else if wasApplyingExcursion {
                panel.setFrameOrigin(homeOrigin)
                wasApplyingExcursion = false
                if hoverCard.isVisible {
                    hoverCard.positionUnderPet(petFrame: panel.frame)
                }
            }
        }

        let cursorNearWindow = panel.frame.insetBy(dx: -44, dy: -44).contains(NSEvent.mouseLocation)
        let wantsActive60 = petView.isTransitioningDock
            || petView.isActivelyAnimating
            || petView.isVoiceListening
            || isGlidingToSnap
            || cursorNearWindow
            || (!snap.isSleeping && state != .idle)

        if wantsActive60 {
            bumpHighRate(duration: 0.6)
        } else if now > highRateHoldUntil {
            let targetGear: FrameGear = snap.isSleeping ? .sleep12 : .calmIdle24
            if currentFrameGear != targetGear {
                scheduleAnimTimer(gear: targetGear)
            }
        }
        lastRedrawAt = now
        petView.needsDisplay = true
    }

    private func handleDirectoryAutoReload() {
        let prevIds = Set(skins.map(\.id))
        let prevCurrentMod = petView.skin?.modifiedAt
        let prevCurrentId = petView.skin?.id

        let fresh = SkinLoader.loadAllSkins()
        let added = fresh.first(where: { !prevIds.contains($0.id) })

        skins = fresh
        if let newSkin = added {
            petView.skin = newSkin
            defaults.set(newSkin.id, forKey: "selectedSkinId")
            stateStore.showToast(bubble: "已加载新皮肤: \(newSkin.displayName)")
        } else if let curId = prevCurrentId, let updated = fresh.first(where: { $0.id == curId }) {
            petView.skin = updated
            if let prevMod = prevCurrentMod, updated.modifiedAt > prevMod {
                stateStore.showToast(bubble: "已更新皮肤: \(updated.displayName)")
            }
        } else if let first = fresh.first {
            petView.skin = first
            defaults.set(first.id, forKey: "selectedSkinId")
        }
        syncArchetypeOverrideForActiveSkin()
        refreshMenu()
        refreshHoverCardIfVisible()
    }

    private func reloadSkins(preferSavedId: String?, toastOnChange: Bool) {
        skins = SkinLoader.loadAllSkins()
        if let pref = preferSavedId, let match = skins.first(where: { $0.id == pref }) {
            petView.skin = match
            defaults.set(match.id, forKey: "selectedSkinId")
            if toastOnChange {
                stateStore.showToast(bubble: "已切换皮肤: \(match.displayName)")
            }
        } else if let first = skins.first {
            petView.skin = first
            defaults.set(first.id, forKey: "selectedSkinId")
            if toastOnChange {
                stateStore.showToast(bubble: "已刷新皮肤: \(first.displayName)")
            }
        }
        syncArchetypeOverrideForActiveSkin()
    }

    private func showRunningCard(title: String, statusText: String, conversationId: String) {
        hoverCard.showRunning(title: title, statusText: statusText, conversationId: conversationId)
        hoverCard.presentAnimated(under: panel.frame)
        petView.isNotificationCardOpen = true
        petView.suppressDockAndBubble = true
    }

    private func toggleNotificationCard() {
        stateStore.recordUserInteraction()
        if hoverCard.isVisible && !hoverCard.isClosingCard {
            closeNotificationCard()
            return
        }
        stateStore.markNotificationsRead()
        hoverCard.showLatestResult(stateStore.completedResultsList(), resetToFirst: true)
        hoverCard.presentAnimated(under: panel.frame)
        petView.isNotificationCardOpen = true
        petView.suppressDockAndBubble = true
    }

    private func closeNotificationCard() {
        petView.isNotificationCardOpen = false
        petView.suppressDockAndBubble = false
        hoverCard.dismissAnimated()
    }

    private func syncCardWithState(_ snap: ActiveOverlaySnapshot) {
        guard hoverCard.isVisible, !hoverCard.isClosingCard else { return }

        if hoverCard.showingRunningState {
            if snap.state == .jumping || snap.state == .failed {
                activeSubmittedTitle = nil
                activeSubmittedConvId = nil
                stateStore.markNotificationsRead()
                hoverCard.showLatestResult(stateStore.completedResultsList())
                hoverCard.positionUnderPet(petFrame: panel.frame)
            } else if snap.state == .idle {
                activeSubmittedTitle = nil
                activeSubmittedConvId = nil
                closeNotificationCard()
            } else {
                let status = snap.bubble ?? snap.state.displayLabel
                hoverCard.updateRunningStatus(status)
            }
        } else {
            hoverCard.showLatestResult(stateStore.completedResultsList())
            hoverCard.positionUnderPet(petFrame: panel.frame)
        }
    }

    private func refreshHoverCardIfVisible() {
        syncCardWithState(stateStore.snapshot())
    }

    private func focusAntigravity() {
        let apps = NSWorkspace.shared.runningApplications.filter { app in
            guard app.activationPolicy == .regular else { return false }
            let name = (app.localizedName ?? "").lowercased()
            let bid = (app.bundleIdentifier ?? "").lowercased()
            return name.contains("antigravity") || bid.contains("antigravity")
        }

        if let agy = apps.first {
            if #available(macOS 14.0, *) {
                agy.activate()
            } else {
                agy.activate(options: [.activateIgnoringOtherApps])
            }
            return
        }

        let candidates = [
            "/Applications/Antigravity.app",
            FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Desktop/Antigravity.app").path,
        ]
        for path in candidates where FileManager.default.fileExists(atPath: path) {
            NSWorkspace.shared.open(URL(fileURLWithPath: path))
            return
        }
    }

    private func loadSavedOrigin() -> NSPoint {
        if defaults.object(forKey: "winX") != nil {
            let x = defaults.double(forKey: "winX")
            let y = defaults.double(forKey: "winY")
            return NSPoint(x: x, y: y)
        }
        let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
        return NSPoint(x: screen.maxX - 240, y: screen.minY + 40)
    }

    private func saveOrigin(_ origin: NSPoint) {
        defaults.set(Double(origin.x), forKey: "winX")
        defaults.set(Double(origin.y), forKey: "winY")
    }

    private func updateWindowSize(_ newSize: CGFloat) {
        petSize = newSize
        defaults.set(Double(newSize), forKey: "petSizeV2")
        petView.petVisualSize = newSize
        resizePanelKeepingCenter(width: max(276, newSize + 52), height: newSize + 96)
        if windowSnapper.isSnapEnabled,
           let target = windowSnapper.targetOrigin(panelSize: panel.frame.size, allowOffscreenFallback: true) {
            startSnapGlide(to: target)
        }
        refreshMenu()
        refreshHoverCardIfVisible()
    }

    private func refreshMenu() {
        statusItem.menu = buildMenu()
        controlCenter.updateIfVisible(snapshot: makeControlCenterSnapshot())
    }

    private func makeControlCenterSnapshot() -> ControlCenterSnapshot {
        let activeSkin = petView.skin
        let defArch: PetInteractionArchetype = activeSkin.map {
            PetInteractionArchetype.defaultArchetype(skinId: $0.id, displayName: $0.displayName, theme: $0.theme)
        } ?? .cozyPurrLoaf
        return ControlCenterSnapshot(
            skins: skins,
            activeSkinId: activeSkin?.id ?? "",
            petSize: petSize,
            petOpacity: petOpacity,
            alwaysShowDock: petView.alwaysShowDock,
            showBubble: petView.showBubble,
            ambientEnabled: stateStore.ambientEnabled,
            sleepEnabled: stateStore.sleepEnabled,
            clickThrough: clickThrough,
            isSnapEnabled: windowSnapper.isSnapEnabled,
            snapCorner: windowSnapper.corner,
            activeArchetype: petView.choreographer.activeArchetype,
            archetypeOverride: petView.archetypeOverride,
            defaultArchetype: defArch,
            agyConnected: agyClient.isVerifiedLive,
            todayCompleted: stateStore.todayCompletedCount
        )
    }

    private func buildMenu() -> NSMenu {
        let menu = NSMenu()
        let snap = stateStore.snapshot()
        let skinName = petView.skin?.displayName ?? "无皮肤"
        let connTag = agyClient.isVerifiedLive ? "已连接 AGY" : "待连接 AGY"
        let info = NSMenuItem(
            title: "PetPet · \(skinName) · \(snap.statusDisplayLabel) (\(connTag))",
            action: nil,
            keyEquivalent: ""
        )
        info.isEnabled = false
        menu.addItem(info)

        let centerItem = NSMenuItem(title: "打开宠物控制中心…", action: #selector(openControlCenterAppearance), keyEquivalent: ",")
        centerItem.target = self
        menu.addItem(centerItem)

        let wardrobeItem = NSMenuItem(title: "换装衣橱（\(skins.count) 款宠物）…", action: #selector(openControlCenterWardrobe), keyEquivalent: "")
        wardrobeItem.target = self
        menu.addItem(wardrobeItem)

        let playItem = NSMenuItem(title: "互动玩法与动作…", action: #selector(openControlCenterInteractions), keyEquivalent: "")
        playItem.target = self
        menu.addItem(playItem)

        menu.addItem(NSMenuItem.separator())

        let newChatItem = NSMenuItem(title: "开始新对话", action: #selector(handleNewChatMenu), keyEquivalent: "")
        newChatItem.target = self
        menu.addItem(newChatItem)

        let focusItem = NSMenuItem(title: "切回 Antigravity", action: #selector(handleFocusAGYMenu), keyEquivalent: "")
        focusItem.target = self
        menu.addItem(focusItem)

        let studioItem = NSMenuItem(title: "AI 捏宠 / 传图定制 (Studio)…", action: #selector(openWebStudio), keyEquivalent: "")
        studioItem.target = self
        menu.addItem(studioItem)

        menu.addItem(NSMenuItem.separator())

        let passthroughToggle = NSMenuItem(title: "鼠标穿透（不挡底层点击）", action: #selector(toggleClickThrough), keyEquivalent: "")
        passthroughToggle.target = self
        passthroughToggle.state = clickThrough ? .on : .off
        menu.addItem(passthroughToggle)

        let hideItem = NSMenuItem(title: isHidden ? "显示悬浮宠物" : "暂时隐藏宠物", action: #selector(toggleHidden), keyEquivalent: "")
        hideItem.target = self
        menu.addItem(hideItem)

        menu.addItem(NSMenuItem.separator())

        // Developer & Advanced Submenu
        let devMenu = NSMenu()
        let reconnectItem = NSMenuItem(title: "立即重连 / 同步 AGY", action: #selector(handleReconnectAgy), keyEquivalent: "")
        reconnectItem.target = self
        devMenu.addItem(reconnectItem)

        let clearSessionsItem = NSMenuItem(title: "清空活跃会话状态", action: #selector(handleClearSessions), keyEquivalent: "")
        clearSessionsItem.target = self
        devMenu.addItem(clearSessionsItem)

        let crispToggle = NSMenuItem(title: "像素锐利渲染（适合像素宠）", action: #selector(togglePixelCrisp), keyEquivalent: "")
        crispToggle.target = self
        crispToggle.state = petView.pixelCrispMode ? .on : .off
        devMenu.addItem(crispToggle)

        let gazeToggle = NSMenuItem(title: "鼠标移动时眼神追随 (v2)", action: #selector(toggleGaze), keyEquivalent: "")
        gazeToggle.target = self
        gazeToggle.state = petView.gazeFollowEnabled ? .on : .off
        devMenu.addItem(gazeToggle)

        let customToolItem = NSMenuItem(title: "原生快速抠图工具…", action: #selector(openSkinCustomizer), keyEquivalent: "")
        customToolItem.target = self
        devMenu.addItem(customToolItem)

        let importItem = NSMenuItem(title: "导入皮肤包 (.zip / GIF / PNG)…", action: #selector(importSkinPackage), keyEquivalent: "")
        importItem.target = self
        devMenu.addItem(importItem)

        let reloadItem = NSMenuItem(title: "刷新皮肤列表", action: #selector(handleReloadSkins), keyEquivalent: "r")
        reloadItem.target = self
        devMenu.addItem(reloadItem)

        let openLocalItem = NSMenuItem(title: "打开本地皮肤目录 (~/.petpet/local-skins)", action: #selector(openLocalSkinsFolder), keyEquivalent: "")
        openLocalItem.target = self
        devMenu.addItem(openLocalItem)

        let openExportsItem = NSMenuItem(title: "打开 Studio 导出目录", action: #selector(openExportsFolder), keyEquivalent: "")
        openExportsItem.target = self
        devMenu.addItem(openExportsItem)

        let testMenu = NSMenu()
        let tests: [(String, PetVisualState, String?)] = [
            ("待机 (Idle)", .idle, nil),
            ("向右散步 (Walk R)", .runningRight, nil),
            ("向左散步 (Walk L)", .runningLeft, nil),
            ("干活中 (Running)", .running, "[petpet] 改 App.tsx · 8s"),
            ("思考中 (Review)", .review, "[petpet] 思考中 · 4s"),
            ("等待确认 (Waiting)", .waiting, "等你确认执行"),
            ("任务完成 (Jumping)", .jumping, "[petpet] 完成 · 14s"),
            ("报错提醒 (Failed)", .failed, "[petpet] 报错 · 6s"),
            ("打招呼 (Waving)", .waving, "你好呀 👋"),
        ]
        for (idx, t) in tests.enumerated() {
            let item = NSMenuItem(title: t.0, action: #selector(triggerTestState(_:)), keyEquivalent: "")
            item.target = self
            item.tag = idx
            testMenu.addItem(item)
        }
        let sleepTestItem = NSMenuItem(title: "休眠打盹 (Sleep Zzz)", action: #selector(triggerSleepTest), keyEquivalent: "")
        sleepTestItem.target = self
        testMenu.addItem(sleepTestItem)
        let testRoot = NSMenuItem(title: "测试状态动效", action: nil, keyEquivalent: "")
        testRoot.submenu = testMenu
        devMenu.addItem(testRoot)

        let devRoot = NSMenuItem(title: "开发者与调试", action: nil, keyEquivalent: "")
        devRoot.submenu = devMenu
        menu.addItem(devRoot)

        menu.addItem(NSMenuItem.separator())
        let quitItem = NSMenuItem(title: "退出 PetPet", action: #selector(quitApp), keyEquivalent: "q")
        quitItem.target = self
        menu.addItem(quitItem)
        return menu
    }

    @objc private func openControlCenterWardrobe() {
        controlCenter.showTab(.wardrobe, snapshot: makeControlCenterSnapshot())
    }

    @objc private func openControlCenterAppearance() {
        controlCenter.showTab(.appearance, snapshot: makeControlCenterSnapshot())
    }

    @objc private func openControlCenterInteractions() {
        controlCenter.showTab(.interactions, snapshot: makeControlCenterSnapshot())
    }

    private func selectSkinById(_ sid: String) {
        guard let chosen = skins.first(where: { $0.id == sid }) else { return }
        petView.skin = chosen
        defaults.set(chosen.id, forKey: "selectedSkinId")
        syncArchetypeOverrideForActiveSkin()
        refreshMenu()
        refreshHoverCardIfVisible()
    }

    @objc private func handleNewChatMenu() {
        enterComposerMode(voice: false)
    }
    @objc private func handleFocusAGYMenu() { focusAntigravity() }

    @objc private func handleReconnectAgy() {
        _ = agyClient.reloadFromDiskIfChanged()
        agyClient.probeAndSync { [weak self] ok in
            guard let self = self else { return }
            self.refreshMenu()
            if ok {
                self.stateStore.showToast(bubble: "AGY 已连接 (\(self.agyClient.recentConversations.count) 条会话)")
            } else {
                self.stateStore.showToast(bubble: "暂未检测到 AGY 端点，请在 AGY 发一次消息", state: .waiting, duration: 3.0)
            }
        }
    }

    @objc private func handleClearSessions() {
        stateStore.clearAllActiveSessions()
        refreshHoverCardIfVisible()
    }

    @objc private func openSkinCustomizer() {
        closeNotificationCard()
        exitComposerMode()
        stateStore.recordUserInteraction()
        skinCustomizer.present { [weak self] savedId in
            guard let self = self else { return }
            self.reloadSkins(preferSavedId: savedId, toastOnChange: false)
            if let active = self.petView.skin {
                self.stateStore.showToast(bubble: "已换上定制皮肤: \(active.displayName)")
            }
            self.refreshMenu()
            self.refreshHoverCardIfVisible()
        }
    }

    @objc private func importSkinPackage() {
        closeNotificationCard()
        exitComposerMode()
        stateStore.recordUserInteraction()
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            if #available(macOS 14.0, *) {
                NSApp.activate()
            } else {
                NSApp.activate(ignoringOtherApps: true)
            }
            let picker = NSOpenPanel()
            picker.title = "选择皮肤包 (.zip / 目录 / GIF / PNG / USDZ)"
            picker.canChooseFiles = true
            picker.canChooseDirectories = true
            picker.allowsMultipleSelection = false
            picker.level = NSWindow.Level(rawValue: NSWindow.Level.statusBar.rawValue + 1)
            if picker.runModal() == .OK, let url = picker.url {
                do {
                    let importedId = try SkinLoader.importSkinFileOrArchive(from: url)
                    self.reloadSkins(preferSavedId: importedId, toastOnChange: false)
                    if let active = self.petView.skin {
                        self.stateStore.showToast(bubble: "已导入并启用: \(active.displayName)")
                    }
                    self.refreshMenu()
                    self.refreshHoverCardIfVisible()
                } catch {
                    self.stateStore.showToast(bubble: error.localizedDescription, state: .failed, duration: 3.5)
                }
            }
        }
    }

    @objc private func openWebStudio() {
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
        if let target = candidates.first(where: { fm.fileExists(atPath: $0.path) }) {
            NSWorkspace.shared.open(target)
        }
    }

    @objc private func revealCurrentCustomSkin(_ sender: NSMenuItem) {
        if let url = sender.representedObject as? URL {
            NSWorkspace.shared.activateFileViewerSelecting([url])
        }
    }

    @objc private func selectSkin(_ sender: NSMenuItem) {
        let idx = sender.tag
        guard idx >= 0 && idx < skins.count else { return }
        let chosen = skins[idx]
        petView.skin = chosen
        defaults.set(chosen.id, forKey: "selectedSkinId")
        syncArchetypeOverrideForActiveSkin()
        refreshMenu()
        refreshHoverCardIfVisible()
    }

    @objc private func handleReloadSkins() {
        reloadSkins(preferSavedId: petView.skin?.id, toastOnChange: true)
        refreshMenu()
        refreshHoverCardIfVisible()
    }

    @objc private func openLocalSkinsFolder() {
        SkinLoader.ensureLocalSkinsDirExists()
        NSWorkspace.shared.open(SkinLoader.localSkinsDir)
    }

    @objc private func openExportsFolder() {
        try? FileManager.default.createDirectory(at: SkinLoader.exportsDir, withIntermediateDirectories: true)
        NSWorkspace.shared.open(SkinLoader.exportsDir)
    }

    @objc private func selectSize(_ sender: NSMenuItem) {
        updateWindowSize(CGFloat(sender.tag))
    }

    @objc private func selectOpacity(_ sender: NSMenuItem) {
        petOpacity = CGFloat(sender.tag) / 100.0
        defaults.set(Double(petOpacity), forKey: "petOpacity")
        panel.alphaValue = petOpacity
        refreshMenu()
    }

    @objc private func toggleAlwaysShowDock() {
        petView.alwaysShowDock.toggle()
        defaults.set(petView.alwaysShowDock, forKey: "alwaysShowDock")
        refreshMenu()
    }

    @objc private func togglePixelCrisp() {
        petView.pixelCrispMode.toggle()
        defaults.set(petView.pixelCrispMode, forKey: "pixelCrispMode")
        refreshMenu()
    }

    @objc private func toggleAmbient() {
        stateStore.ambientEnabled.toggle()
        defaults.set(stateStore.ambientEnabled, forKey: "ambientEnabled")
        stateStore.tick()
        refreshMenu()
    }

    @objc private func toggleBubble() {
        petView.showBubble.toggle()
        defaults.set(petView.showBubble, forKey: "showBubble")
        refreshMenu()
    }

    @objc private func toggleGaze() {
        petView.gazeFollowEnabled.toggle()
        defaults.set(petView.gazeFollowEnabled, forKey: "gazeFollowV2")
        refreshMenu()
    }

    @objc private func toggleClickThrough() {
        clickThrough.toggle()
        defaults.set(clickThrough, forKey: "clickThrough")
        panel.ignoresMouseEvents = clickThrough
        if clickThrough { closeNotificationCard() }
        refreshMenu()
    }

    @objc private func toggleHidden() {
        isHidden.toggle()
        if isHidden {
            closeNotificationCard()
            panel.orderOut(nil)
        } else {
            panel.orderFrontRegardless()
        }
        refreshMenu()
    }

    @objc private func toggleSleepEnabled() {
        stateStore.sleepEnabled.toggle()
        defaults.set(stateStore.sleepEnabled, forKey: "sleepEnabled")
        if !stateStore.sleepEnabled {
            stateStore.recordUserInteraction()
        }
        refreshMenu()
    }

    @objc private func toggleSnapToAgy() {
        windowSnapper.isSnapEnabled.toggle()
        if windowSnapper.isSnapEnabled {
            if let target = windowSnapper.targetOrigin(panelSize: panel.frame.size, allowOffscreenFallback: true) {
                startSnapGlide(to: target)
                stateStore.showToast(bubble: "已吸附 AGY 窗口 · \(windowSnapper.corner.displayName)")
            } else {
                stateStore.showToast(bubble: "未检测到可见的 AGY 窗口", state: .waiting, duration: 2.5)
            }
        } else {
            isGlidingToSnap = false
        }
        refreshMenu()
    }

    @objc private func selectSnapCorner(_ sender: NSMenuItem) {
        let all = SnapCorner.allCases
        guard sender.tag >= 0 && sender.tag < all.count else { return }
        let chosen = all[sender.tag]
        windowSnapper.corner = chosen
        windowSnapper.clearCustomOffset()
        windowSnapper.isSnapEnabled = true
        if let target = windowSnapper.targetOrigin(panelSize: panel.frame.size, allowOffscreenFallback: true) {
            startSnapGlide(to: target)
            stateStore.showToast(bubble: "已吸附 AGY 窗口 · \(chosen.displayName)")
        } else {
            stateStore.showToast(bubble: "未检测到可见的 AGY 窗口", state: .waiting, duration: 2.5)
        }
        refreshMenu()
    }

    @objc private func toggleMagneticSnap() {
        windowSnapper.magneticSnapEnabled.toggle()
        refreshMenu()
    }

    @objc private func triggerActiveSignatureMenu() {
        stateStore.recordUserInteraction()
        bumpHighRate(duration: 2.6)
        petView.choreographer.triggerSignatureReaction(
            petView.choreographer.activeArchetype,
            cursorSide: 0.0,
            room: petView.computeScreenRoomHints(),
            bounds: petView.bounds,
            petVisualSize: petView.petVisualSize
        )
    }

    @objc private func clearSkinArchetypeOverride() {
        if let sid = petView.skin?.id {
            var dict = (defaults.dictionary(forKey: Self.archetypeOverridesKey) as? [String: String]) ?? [:]
            dict.removeValue(forKey: sid)
            defaults.set(dict, forKey: Self.archetypeOverridesKey)
        }
        syncArchetypeOverrideForActiveSkin()
        triggerActiveSignatureMenu()
        refreshMenu()
    }

    @objc private func selectSkinArchetypeOverride(_ sender: NSMenuItem) {
        let all = PetInteractionArchetype.allCases
        guard sender.tag >= 0 && sender.tag < all.count else { return }
        let chosen = all[sender.tag]
        if let sid = petView.skin?.id {
            var dict = (defaults.dictionary(forKey: Self.archetypeOverridesKey) as? [String: String]) ?? [:]
            dict[sid] = chosen.rawValue
            defaults.set(dict, forKey: Self.archetypeOverridesKey)
        }
        petView.archetypeOverride = chosen
        triggerActiveSignatureMenu()
        refreshMenu()
    }

    @objc private func triggerRandomTrick() {
        stateStore.recordUserInteraction()
        bumpHighRate(duration: 2.0)
        petView.choreographer.triggerNextSpecialTrick(bounds: petView.bounds, petVisualSize: petView.petVisualSize)
    }

    @objc private func triggerMenuSpecialTrick(_ sender: NSMenuItem) {
        guard let trick = PetSpecialTrick(rawValue: sender.tag) else { return }
        stateStore.recordUserInteraction()
        bumpHighRate(duration: 2.0)
        petView.choreographer.triggerSpecialTrick(trick, bounds: petView.bounds, petVisualSize: petView.petVisualSize)
    }

    @objc private func triggerMenuVignette(_ sender: NSMenuItem) {
        guard let vig = PetIdleVignette(rawValue: sender.tag) else { return }
        stateStore.recordUserInteraction()
        bumpHighRate(duration: 2.8)
        petView.choreographer.triggerIdleVignette(vig)
    }

    @objc private func triggerSleepTest() {
        stateStore.triggerSleepPreview()
        refreshMenu()
    }

    @objc private func triggerTestState(_ sender: NSMenuItem) {
        let tests: [(PetVisualState, String?)] = [
            (.idle, nil),
            (.runningRight, nil),
            (.runningLeft, nil),
            (.running, "[petpet] 改 App.tsx · 8s"),
            (.review, "[petpet] 思考中 · 4s"),
            (.waiting, "等你确认执行"),
            (.jumping, "[petpet] 完成 · 14s"),
            (.failed, "[petpet] 报错 · 6s"),
            (.waving, "你好呀 👋"),
        ]
        guard sender.tag >= 0 && sender.tag < tests.count else { return }
        let chosen = tests[sender.tag]
        stateStore.triggerManualPreview(state: chosen.0, bubble: chosen.1)
    }

    @objc private func quitApp() {
        NSApp.terminate(nil)
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.run()
