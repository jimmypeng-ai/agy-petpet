import AppKit
import Foundation

enum ControlCenterTab: Int, CaseIterable {
    case wardrobe = 0
    case appearance = 1
    case interactions = 2

    var title: String {
        switch self {
        case .wardrobe: return L10n.tr("cc.tab.wardrobe")
        case .appearance: return L10n.tr("cc.tab.appearance")
        case .interactions: return L10n.tr("cc.tab.interactions")
        }
    }
}

struct ControlCenterSnapshot {
    var skins: [LoadedSkin]
    var activeSkinId: String
    var languageSetting: String
    var petSize: CGFloat
    var petOpacity: CGFloat
    var alwaysShowDock: Bool
    var showBubble: Bool
    var ambientEnabled: Bool
    var sleepEnabled: Bool
    var clickThrough: Bool
    var isSnapEnabled: Bool
    var snapCorner: SnapCorner
    var activeArchetype: PetInteractionArchetype
    var archetypeOverride: PetInteractionArchetype?
    var defaultArchetype: PetInteractionArchetype
    var agyConnected: Bool
    var todayCompleted: Int
}

private final class FlippedStackContentView: NSView {
    override var isFlipped: Bool { true }
}

private final class ControlSkinCardView: NSView {
    let skinId: String
    var onClick: ((String) -> Void)?

    init(skin: LoadedSkin, thumbnail: NSImage?, isSelected: Bool, frame: NSRect) {
        self.skinId = skin.id
        super.init(frame: frame)
        wantsLayer = true
        layer?.cornerRadius = 12
        layer?.borderWidth = isSelected ? 2.0 : 1.0
        layer?.borderColor = isSelected
            ? NSColor(calibratedRed: 0.976, green: 0.451, blue: 0.086, alpha: 0.95).cgColor
            : NSColor.separatorColor.withAlphaComponent(0.35).cgColor
        layer?.backgroundColor = isSelected
            ? NSColor(calibratedRed: 0.976, green: 0.451, blue: 0.086, alpha: 0.12).cgColor
            : NSColor.controlBackgroundColor.withAlphaComponent(0.65).cgColor

        let imgView = NSImageView(frame: NSRect(x: (frame.width - 66) / 2, y: 42, width: 66, height: 66))
        imgView.imageScaling = .scaleProportionallyUpOrDown
        imgView.image = thumbnail
        addSubview(imgView)

        if isSelected {
            let pill = NSTextField(labelWithString: L10n.tr("cc.badgeInUse"))
            pill.font = .systemFont(ofSize: 9.5, weight: .bold)
            pill.textColor = .white
            pill.alignment = .center
            pill.wantsLayer = true
            pill.layer?.backgroundColor = NSColor(calibratedRed: 0.976, green: 0.451, blue: 0.086, alpha: 1.0).cgColor
            pill.layer?.cornerRadius = 6
            pill.frame = NSRect(x: frame.width - 50, y: frame.height - 20, width: 44, height: 14)
            addSubview(pill)
        } else if case .procedural3D = skin.kind {
            let b3d = NSTextField(labelWithString: L10n.tr("cc.badgeTrue3D"))
            b3d.font = .systemFont(ofSize: 9, weight: .bold)
            b3d.textColor = .white
            b3d.alignment = .center
            b3d.wantsLayer = true
            b3d.layer?.backgroundColor = NSColor(calibratedRed: 0.145, green: 0.388, blue: 0.922, alpha: 0.92).cgColor
            b3d.layer?.cornerRadius = 5
            b3d.frame = NSRect(x: frame.width - 38, y: frame.height - 19, width: 32, height: 13)
            addSubview(b3d)
        } else if case .externalModel3D = skin.kind {
            let b3d = NSTextField(labelWithString: "USDZ")
            b3d.font = .systemFont(ofSize: 8.5, weight: .bold)
            b3d.textColor = .white
            b3d.alignment = .center
            b3d.wantsLayer = true
            b3d.layer?.backgroundColor = NSColor(calibratedRed: 0.49, green: 0.23, blue: 0.93, alpha: 0.92).cgColor
            b3d.layer?.cornerRadius = 5
            b3d.frame = NSRect(x: frame.width - 42, y: frame.height - 19, width: 36, height: 13)
            addSubview(b3d)
        } else if skin.prefersPixelCrisp {
            let px = NSTextField(labelWithString: L10n.tr("cc.badgePixel"))
            px.font = .systemFont(ofSize: 9, weight: .semibold)
            px.textColor = .secondaryLabelColor
            px.alignment = .center
            px.wantsLayer = true
            px.layer?.backgroundColor = NSColor.quaternaryLabelColor.cgColor
            px.layer?.cornerRadius = 5
            px.frame = NSRect(x: frame.width - 38, y: frame.height - 19, width: 32, height: 13)
            addSubview(px)
        }

        let nameLabel = NSTextField(labelWithString: skin.localizedDisplayName)
        nameLabel.font = .systemFont(ofSize: 11.5, weight: isSelected ? .bold : .medium)
        nameLabel.textColor = .labelColor
        nameLabel.alignment = .center
        nameLabel.lineBreakMode = .byTruncatingTail
        nameLabel.frame = NSRect(x: 6, y: 18, width: frame.width - 12, height: 17)
        addSubview(nameLabel)

        let subText = skin.localizedThemeOrSource
        let subLabel = NSTextField(labelWithString: subText)
        subLabel.font = .systemFont(ofSize: 9.5, weight: .regular)
        subLabel.textColor = .tertiaryLabelColor
        subLabel.alignment = .center
        subLabel.lineBreakMode = .byTruncatingTail
        subLabel.frame = NSRect(x: 6, y: 4, width: frame.width - 12, height: 13)
        addSubview(subLabel)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError() }

    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .pointingHand)
    }

    override func mouseUp(with event: NSEvent) {
        let pt = convert(event.locationInWindow, from: nil)
        if bounds.contains(pt) {
            onClick?(skinId)
        }
    }
}

final class PetControlCenterController: NSWindowController {
    var onSelectSkinId: ((String) -> Void)?
    var onSizeChanged: ((CGFloat) -> Void)?
    var onOpacityChanged: ((CGFloat) -> Void)?
    var onToggleAlwaysShowDock: ((Bool) -> Void)?
    var onToggleShowBubble: ((Bool) -> Void)?
    var onToggleAmbient: ((Bool) -> Void)?
    var onToggleSleep: ((Bool) -> Void)?
    var onToggleClickThrough: ((Bool) -> Void)?
    var onToggleSnap: ((Bool) -> Void)?
    var onSelectSnapCorner: ((SnapCorner) -> Void)?
    var onSelectArchetype: ((PetInteractionArchetype) -> Void)?
    var onClearArchetypeOverride: (() -> Void)?
    var onTriggerSignature: (() -> Void)?
    var onTriggerTrick: ((PetSpecialTrick) -> Void)?
    var onTriggerSleepPreview: (() -> Void)?
    var onOpenStudio: (() -> Void)?
    var onImportSkin: (() -> Void)?
    var onReloadSkins: (() -> Void)?
    var onSelectLanguage: ((String) -> Void)?

    private var currentTab: ControlCenterTab = .wardrobe
    private var selectedThemeFilterKey: String = "__all__"
    private var activeThemeFilterKeys: [String] = []
    private var snapshot: ControlCenterSnapshot?
    private var thumbCache: [String: NSImage] = [:]

    private let titleLabel = NSTextField(labelWithString: "")
    private let headerSubtitleLabel = NSTextField(labelWithString: "")
    private let statusBadgeLabel = NSTextField(labelWithString: "")
    private let tabControl = NSSegmentedControl(labels: ControlCenterTab.allCases.map(\.title), trackingMode: .selectOne, target: nil, action: nil)
    private let tabContainer = NSView()

    // Appearance controls kept as references for smooth live slider feedback
    private let sizeValueLabel = NSTextField(labelWithString: "104 px")
    private let opacityValueLabel = NSTextField(labelWithString: "100%")

    init() {
        let win = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 720, height: 570),
            styleMask: [.titled, .closable, .miniaturizable, .fullSizeContentView],
            backing: .buffered,
            defer: false
        )
        win.title = L10n.tr("cc.windowTitle")
        win.titleVisibility = .hidden
        win.titlebarAppearsTransparent = true
        win.isReleasedWhenClosed = false
        win.minSize = NSSize(width: 680, height: 520)
        super.init(window: win)
        setupRootUI()
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError() }

    func showTab(_ tab: ControlCenterTab, snapshot: ControlCenterSnapshot) {
        self.currentTab = tab
        self.snapshot = snapshot
        tabControl.selectedSegment = tab.rawValue
        renderHeaderAndActiveTab()
        window?.center()
        NSApp.activate(ignoringOtherApps: true)
        showWindow(nil)
        window?.makeKeyAndOrderFront(nil)
    }

    func updateIfVisible(snapshot: ControlCenterSnapshot) {
        self.snapshot = snapshot
        guard window?.isVisible == true else { return }
        renderHeaderAndActiveTab()
    }

    private func setupRootUI() {
        guard let contentView = window?.contentView else { return }
        let fx = NSVisualEffectView(frame: contentView.bounds)
        fx.autoresizingMask = [.width, .height]
        fx.material = .windowBackground
        fx.blendingMode = .behindWindow
        fx.state = .active
        contentView.addSubview(fx)

        // Header strip
        let header = NSView()
        header.translatesAutoresizingMaskIntoConstraints = false
        fx.addSubview(header)

        let logoView = NSImageView()
        logoView.translatesAutoresizingMaskIntoConstraints = false
        logoView.imageScaling = .scaleProportionallyUpOrDown
        logoView.image = Self.loadAppLogoImage()
        header.addSubview(logoView)

        titleLabel.stringValue = L10n.tr("cc.windowTitle")
        titleLabel.translatesAutoresizingMaskIntoConstraints = false
        titleLabel.font = .systemFont(ofSize: 17, weight: .bold)
        titleLabel.textColor = .labelColor
        header.addSubview(titleLabel)

        headerSubtitleLabel.translatesAutoresizingMaskIntoConstraints = false
        headerSubtitleLabel.font = .systemFont(ofSize: 12, weight: .regular)
        headerSubtitleLabel.textColor = .secondaryLabelColor
        header.addSubview(headerSubtitleLabel)

        statusBadgeLabel.translatesAutoresizingMaskIntoConstraints = false
        statusBadgeLabel.font = .systemFont(ofSize: 11, weight: .semibold)
        statusBadgeLabel.alignment = .center
        statusBadgeLabel.wantsLayer = true
        statusBadgeLabel.layer?.cornerRadius = 10
        header.addSubview(statusBadgeLabel)

        tabControl.translatesAutoresizingMaskIntoConstraints = false
        tabControl.segmentStyle = .rounded
        tabControl.target = self
        tabControl.action = #selector(handleTabChanged)
        tabControl.selectedSegment = currentTab.rawValue
        header.addSubview(tabControl)

        let divider = NSBox()
        divider.translatesAutoresizingMaskIntoConstraints = false
        divider.boxType = .separator
        fx.addSubview(divider)

        tabContainer.translatesAutoresizingMaskIntoConstraints = false
        fx.addSubview(tabContainer)

        NSLayoutConstraint.activate([
            header.topAnchor.constraint(equalTo: fx.topAnchor, constant: 26),
            header.leadingAnchor.constraint(equalTo: fx.leadingAnchor, constant: 22),
            header.trailingAnchor.constraint(equalTo: fx.trailingAnchor, constant: -22),
            header.heightAnchor.constraint(equalToConstant: 82),

            logoView.leadingAnchor.constraint(equalTo: header.leadingAnchor),
            logoView.topAnchor.constraint(equalTo: header.topAnchor, constant: 2),
            logoView.widthAnchor.constraint(equalToConstant: 40),
            logoView.heightAnchor.constraint(equalToConstant: 40),

            titleLabel.leadingAnchor.constraint(equalTo: logoView.trailingAnchor, constant: 12),
            titleLabel.topAnchor.constraint(equalTo: header.topAnchor, constant: 1),

            headerSubtitleLabel.leadingAnchor.constraint(equalTo: titleLabel.leadingAnchor),
            headerSubtitleLabel.topAnchor.constraint(equalTo: titleLabel.bottomAnchor, constant: 2),

            statusBadgeLabel.trailingAnchor.constraint(equalTo: header.trailingAnchor),
            statusBadgeLabel.centerYAnchor.constraint(equalTo: logoView.centerYAnchor),
            statusBadgeLabel.widthAnchor.constraint(greaterThanOrEqualToConstant: 112),
            statusBadgeLabel.heightAnchor.constraint(equalToConstant: 22),

            tabControl.leadingAnchor.constraint(equalTo: header.leadingAnchor),
            tabControl.trailingAnchor.constraint(equalTo: header.trailingAnchor),
            tabControl.bottomAnchor.constraint(equalTo: header.bottomAnchor),

            divider.topAnchor.constraint(equalTo: header.bottomAnchor, constant: 10),
            divider.leadingAnchor.constraint(equalTo: fx.leadingAnchor),
            divider.trailingAnchor.constraint(equalTo: fx.trailingAnchor),

            tabContainer.topAnchor.constraint(equalTo: divider.bottomAnchor, constant: 12),
            tabContainer.leadingAnchor.constraint(equalTo: fx.leadingAnchor, constant: 22),
            tabContainer.trailingAnchor.constraint(equalTo: fx.trailingAnchor, constant: -22),
            tabContainer.bottomAnchor.constraint(equalTo: fx.bottomAnchor, constant: -18),
        ])
    }

    private func renderHeaderAndActiveTab() {
        guard let snap = snapshot else { return }
        window?.title = L10n.tr("cc.windowTitle")
        titleLabel.stringValue = L10n.tr("cc.windowTitle")
        for tab in ControlCenterTab.allCases {
            tabControl.setLabel(tab.title, forSegment: tab.rawValue)
        }

        let activeName = snap.skins.first(where: { $0.id == snap.activeSkinId })?.localizedDisplayName ?? snap.activeSkinId
        headerSubtitleLabel.stringValue = L10n.fmt(
            "cc.headerSub",
            ["name": activeName, "count": "\(snap.todayCompleted)"]
        )

        if snap.agyConnected {
            statusBadgeLabel.stringValue = L10n.tr("cc.statusConnected")
            statusBadgeLabel.textColor = NSColor(calibratedRed: 0.04, green: 0.56, blue: 0.30, alpha: 1.0)
            statusBadgeLabel.layer?.backgroundColor = NSColor(calibratedRed: 0.08, green: 0.72, blue: 0.42, alpha: 0.14).cgColor
        } else {
            statusBadgeLabel.stringValue = L10n.tr("cc.statusStandalone")
            statusBadgeLabel.textColor = .secondaryLabelColor
            statusBadgeLabel.layer?.backgroundColor = NSColor.quaternaryLabelColor.cgColor
        }

        tabContainer.subviews.forEach { $0.removeFromSuperview() }
        switch currentTab {
        case .wardrobe:
            buildWardrobeTab(in: tabContainer, snap: snap)
        case .appearance:
            buildAppearanceTab(in: tabContainer, snap: snap)
        case .interactions:
            buildInteractionsTab(in: tabContainer, snap: snap)
        }
    }

    // MARK: - Tab 1: Wardrobe

    private func buildWardrobeTab(in root: NSView, snap: ControlCenterSnapshot) {
        var filterKeys: [String] = ["__all__"]
        let hasLocal = snap.skins.contains { $0.sourceLabel != "内置精选" }
        if hasLocal { filterKeys.append("__local__") }
        var seenTheme = Set<String>()
        for skin in snap.skins where skin.sourceLabel == "内置精选" {
            let t = skin.theme ?? "精选宠物"
            if seenTheme.insert(t).inserted {
                filterKeys.append(t)
            }
        }
        if !filterKeys.contains(selectedThemeFilterKey) {
            selectedThemeFilterKey = "__all__"
        }
        activeThemeFilterKeys = filterKeys

        // Theme filter scroll row
        let filterScroll = NSScrollView()
        filterScroll.translatesAutoresizingMaskIntoConstraints = false
        filterScroll.drawsBackground = false
        filterScroll.hasHorizontalScroller = false
        filterScroll.hasVerticalScroller = false
        root.addSubview(filterScroll)

        let filterDoc = FlippedStackContentView(frame: NSRect(x: 0, y: 0, width: 676, height: 32))
        var fx: CGFloat = 0
        for (idx, fKey) in filterKeys.enumerated() {
            let isSelected = (fKey == selectedThemeFilterKey)
            let btn = NSButton(
                title: L10n.themeFilterTitle(fKey),
                target: self,
                action: #selector(handlePickThemeFilter(_:))
            )
            btn.tag = idx
            btn.bezelStyle = .rounded
            btn.font = .systemFont(ofSize: 11.5, weight: isSelected ? .bold : .medium)
            if isSelected {
                btn.bezelColor = NSColor(calibratedRed: 0.976, green: 0.451, blue: 0.086, alpha: 1.0)
                btn.contentTintColor = .white
            }
            btn.sizeToFit()
            btn.frame = NSRect(x: fx, y: 2, width: btn.frame.width + 6, height: 26)
            filterDoc.addSubview(btn)
            fx += btn.frame.width + 6
        }
        filterDoc.frame = NSRect(x: 0, y: 0, width: max(676, fx), height: 32)
        filterScroll.documentView = filterDoc

        let filtered = snap.skins.filter { skin in
            switch selectedThemeFilterKey {
            case "__all__": return true
            case "__local__": return skin.sourceLabel != "内置精选"
            default: return (skin.theme ?? "精选宠物") == selectedThemeFilterKey && skin.sourceLabel == "内置精选"
            }
        }

        let gridScroll = NSScrollView()
        gridScroll.translatesAutoresizingMaskIntoConstraints = false
        gridScroll.hasVerticalScroller = true
        gridScroll.drawsBackground = false
        root.addSubview(gridScroll)

        let cols = 5
        let cardW: CGFloat = 122
        let cardH: CGFloat = 132
        let gap: CGFloat = 12
        let rows = max(1, Int(ceil(Double(filtered.count) / Double(cols))))
        let docHeight = CGFloat(rows) * (cardH + gap) + 8
        let docView = FlippedStackContentView(frame: NSRect(x: 0, y: 0, width: 660, height: docHeight))

        for (i, skin) in filtered.enumerated() {
            let col = i % cols
            let row = i / cols
            let rect = NSRect(
                x: CGFloat(col) * (cardW + gap),
                y: CGFloat(row) * (cardH + gap),
                width: cardW,
                height: cardH
            )
            let thumb = thumbnailForSkin(skin)
            let card = ControlSkinCardView(skin: skin, thumbnail: thumb, isSelected: skin.id == snap.activeSkinId, frame: rect)
            card.onClick = { [weak self] sid in
                self?.onSelectSkinId?(sid)
            }
            docView.addSubview(card)
        }
        gridScroll.documentView = docView

        // Footer bar
        let footer = NSView()
        footer.translatesAutoresizingMaskIntoConstraints = false
        root.addSubview(footer)

        let studioBtn = NSButton(title: L10n.tr("cc.btnOpenStudio"), target: self, action: #selector(handleOpenStudio))
        studioBtn.translatesAutoresizingMaskIntoConstraints = false
        studioBtn.bezelStyle = .rounded
        studioBtn.bezelColor = NSColor(calibratedRed: 0.145, green: 0.388, blue: 0.922, alpha: 1.0)
        studioBtn.contentTintColor = .white
        footer.addSubview(studioBtn)

        let importBtn = NSButton(title: L10n.tr("cc.btnImportSkin"), target: self, action: #selector(handleImportSkin))
        importBtn.translatesAutoresizingMaskIntoConstraints = false
        importBtn.bezelStyle = .rounded
        footer.addSubview(importBtn)

        let reloadBtn = NSButton(title: L10n.tr("cc.btnReloadWardrobe"), target: self, action: #selector(handleReloadSkins))
        reloadBtn.translatesAutoresizingMaskIntoConstraints = false
        reloadBtn.bezelStyle = .rounded
        footer.addSubview(reloadBtn)

        let countNote = NSTextField(labelWithString: L10n.fmt("cc.countTotal", ["count": "\(filtered.count)"]))
        countNote.translatesAutoresizingMaskIntoConstraints = false
        countNote.font = .systemFont(ofSize: 11.5, weight: .regular)
        countNote.textColor = .secondaryLabelColor
        footer.addSubview(countNote)

        NSLayoutConstraint.activate([
            filterScroll.topAnchor.constraint(equalTo: root.topAnchor),
            filterScroll.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            filterScroll.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            filterScroll.heightAnchor.constraint(equalToConstant: 34),

            gridScroll.topAnchor.constraint(equalTo: filterScroll.bottomAnchor, constant: 8),
            gridScroll.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            gridScroll.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            gridScroll.bottomAnchor.constraint(equalTo: footer.topAnchor, constant: -10),

            footer.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            footer.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            footer.bottomAnchor.constraint(equalTo: root.bottomAnchor),
            footer.heightAnchor.constraint(equalToConstant: 32),

            studioBtn.leadingAnchor.constraint(equalTo: footer.leadingAnchor),
            studioBtn.centerYAnchor.constraint(equalTo: footer.centerYAnchor),

            importBtn.leadingAnchor.constraint(equalTo: studioBtn.trailingAnchor, constant: 8),
            importBtn.centerYAnchor.constraint(equalTo: footer.centerYAnchor),

            reloadBtn.leadingAnchor.constraint(equalTo: importBtn.trailingAnchor, constant: 8),
            reloadBtn.centerYAnchor.constraint(equalTo: footer.centerYAnchor),

            countNote.trailingAnchor.constraint(equalTo: footer.trailingAnchor),
            countNote.centerYAnchor.constraint(equalTo: footer.centerYAnchor),
        ])
    }

    // MARK: - Tab 2: Appearance & Companion Preferences

    private func buildAppearanceTab(in root: NSView, snap: ControlCenterSnapshot) {
        let scroll = NSScrollView()
        scroll.translatesAutoresizingMaskIntoConstraints = false
        scroll.drawsBackground = false
        scroll.hasVerticalScroller = true
        root.addSubview(scroll)

        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: root.topAnchor),
            scroll.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            scroll.bottomAnchor.constraint(equalTo: root.bottomAnchor),
        ])

        let stack = NSStackView()
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 12
        stack.translatesAutoresizingMaskIntoConstraints = false

        let doc = FlippedStackContentView(frame: NSRect(x: 0, y: 0, width: 660, height: 460))
        doc.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.topAnchor.constraint(equalTo: doc.topAnchor),
            stack.leadingAnchor.constraint(equalTo: doc.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: doc.trailingAnchor, constant: -8),
        ])

        // Card 0: Interface Language
        let langCard = makeSettingsCard(title: L10n.tr("cc.cardLanguageTitle"))
        let langRow = NSStackView()
        langRow.orientation = .horizontal
        langRow.alignment = .centerY
        langRow.spacing = 12

        let langLeft = NSStackView()
        langLeft.orientation = .vertical
        langLeft.alignment = .leading
        langLeft.spacing = 1
        let langTitle = NSTextField(labelWithString: L10n.tr("cc.langLabel"))
        langTitle.font = .systemFont(ofSize: 12.5, weight: .medium)
        let langSub = NSTextField(labelWithString: L10n.tr("cc.langSubtitle"))
        langSub.font = .systemFont(ofSize: 11)
        langSub.textColor = .secondaryLabelColor
        langLeft.addArrangedSubview(langTitle)
        langLeft.addArrangedSubview(langSub)

        let langSpacer = NSView()
        langSpacer.setContentHuggingPriority(.defaultLow, for: .horizontal)

        let langOptions: [(code: String, label: String)] = [
            ("system", L10n.tr("cc.langSystemShort")),
            ("zh-CN", L10n.tr("menu.lang.zhCN")),
            ("en", L10n.tr("menu.lang.en")),
            ("ja", L10n.tr("menu.lang.ja")),
        ]
        let langSeg = NSSegmentedControl(
            labels: langOptions.map(\.label),
            trackingMode: .selectOne,
            target: self,
            action: #selector(handleLanguageSeg(_:))
        )
        let curLangCode = PetLanguageSetting.normalize(snap.languageSetting).rawValue
        if let selIdx = langOptions.firstIndex(where: { $0.code == curLangCode }) {
            langSeg.selectedSegment = selIdx
        } else {
            langSeg.selectedSegment = 0
        }

        langRow.addArrangedSubview(langLeft)
        langRow.addArrangedSubview(langSpacer)
        langRow.addArrangedSubview(langSeg)
        langCard.bodyStack.addArrangedSubview(langRow)
        langRow.widthAnchor.constraint(equalTo: langCard.bodyStack.widthAnchor).isActive = true
        stack.addArrangedSubview(langCard.box)
        langCard.box.widthAnchor.constraint(equalTo: stack.widthAnchor).isActive = true

        // Card 1: Size & Opacity
        let card1 = makeSettingsCard(title: L10n.tr("cc.cardSizeOpacityTitle"))
        sizeValueLabel.stringValue = "\(Int(snap.petSize)) px"
        let sizeSlider = NSSlider(value: Double(snap.petSize), minValue: 80, maxValue: 200, target: self, action: #selector(handleSizeSlider(_:)))
        sizeSlider.isContinuous = true
        card1.bodyStack.addArrangedSubview(makeSliderRow(title: L10n.tr("cc.sizeTitle"), subtitle: L10n.tr("cc.sizeSubtitle"), slider: sizeSlider, valueLabel: sizeValueLabel))

        opacityValueLabel.stringValue = "\(Int(round(snap.petOpacity * 100)))%"
        let opacitySlider = NSSlider(value: Double(round(snap.petOpacity * 100)), minValue: 40, maxValue: 100, target: self, action: #selector(handleOpacitySlider(_:)))
        opacitySlider.isContinuous = true
        card1.bodyStack.addArrangedSubview(makeSliderRow(title: L10n.tr("cc.opacityTitle"), subtitle: L10n.tr("cc.opacitySubtitle"), slider: opacitySlider, valueLabel: opacityValueLabel))
        stack.addArrangedSubview(card1.box)
        card1.box.widthAnchor.constraint(equalTo: stack.widthAnchor).isActive = true

        // Card 2: Companion toggles
        let card2 = makeSettingsCard(title: L10n.tr("cc.cardHabitsTitle"))
        card2.bodyStack.addArrangedSubview(makeSwitchRow(
            title: L10n.tr("cc.alwaysDockTitle"),
            subtitle: L10n.tr("cc.alwaysDockSub"),
            isOn: snap.alwaysShowDock,
            action: #selector(handleSwitchAlwaysShowDock(_:))
        ))
        card2.bodyStack.addArrangedSubview(makeSwitchRow(
            title: L10n.tr("cc.showBubbleTitle"),
            subtitle: L10n.tr("cc.showBubbleSub"),
            isOn: snap.showBubble,
            action: #selector(handleSwitchShowBubble(_:))
        ))
        card2.bodyStack.addArrangedSubview(makeSwitchRow(
            title: L10n.tr("cc.ambientTitle"),
            subtitle: L10n.tr("cc.ambientSub"),
            isOn: snap.ambientEnabled,
            action: #selector(handleSwitchAmbient(_:))
        ))
        card2.bodyStack.addArrangedSubview(makeSwitchRow(
            title: L10n.tr("cc.sleepTitle"),
            subtitle: L10n.tr("cc.sleepSub"),
            isOn: snap.sleepEnabled,
            action: #selector(handleSwitchSleep(_:))
        ))
        card2.bodyStack.addArrangedSubview(makeSwitchRow(
            title: L10n.tr("cc.clickThroughTitle"),
            subtitle: L10n.tr("cc.clickThroughSub"),
            isOn: snap.clickThrough,
            action: #selector(handleSwitchClickThrough(_:))
        ))
        stack.addArrangedSubview(card2.box)
        card2.box.widthAnchor.constraint(equalTo: stack.widthAnchor).isActive = true

        // Card 3: Window Snap
        let card3 = makeSettingsCard(title: L10n.tr("cc.cardSnapTitle"))
        card3.bodyStack.addArrangedSubview(makeSwitchRow(
            title: L10n.tr("cc.snapTitle"),
            subtitle: L10n.tr("cc.snapSub"),
            isOn: snap.isSnapEnabled,
            action: #selector(handleSwitchSnap(_:))
        ))
        let cornerSeg = NSSegmentedControl(labels: SnapCorner.allCases.map(\.displayName), trackingMode: .selectOne, target: self, action: #selector(handleCornerSeg(_:)))
        if let idx = SnapCorner.allCases.firstIndex(of: snap.snapCorner) {
            cornerSeg.selectedSegment = idx
        }
        card3.bodyStack.addArrangedSubview(cornerSeg)
        stack.addArrangedSubview(card3.box)
        card3.box.widthAnchor.constraint(equalTo: stack.widthAnchor).isActive = true

        doc.layoutSubtreeIfNeeded()
        let neededH = max(460, stack.fittingSize.height + 16)
        doc.frame = NSRect(x: 0, y: 0, width: 660, height: neededH)
        scroll.documentView = doc
    }

    // MARK: - Tab 3: Interactions

    private func buildInteractionsTab(in root: NSView, snap: ControlCenterSnapshot) {
        let activeSkin = snap.skins.first(where: { $0.id == snap.activeSkinId })
        let summaryCard = makeSettingsCard(title: L10n.tr("cc.cardPersonalityTitle"))

        let heroRow = NSStackView()
        heroRow.orientation = .horizontal
        heroRow.alignment = .centerY
        heroRow.spacing = 12

        let thumbView = NSImageView()
        thumbView.translatesAutoresizingMaskIntoConstraints = false
        thumbView.imageScaling = .scaleProportionallyUpOrDown
        thumbView.image = activeSkin.flatMap { thumbnailForSkin($0) }
        thumbView.widthAnchor.constraint(equalToConstant: 52).isActive = true
        thumbView.heightAnchor.constraint(equalToConstant: 52).isActive = true
        heroRow.addArrangedSubview(thumbView)

        let infoStack = NSStackView()
        infoStack.orientation = .vertical
        infoStack.alignment = .leading
        infoStack.spacing = 3
        let titleLbl = NSTextField(labelWithString: "\(activeSkin?.localizedDisplayName ?? snap.activeSkinId) · \(snap.activeArchetype.displayName)")
        titleLbl.font = .systemFont(ofSize: 13.5, weight: .bold)
        let subLbl = NSTextField(labelWithString: snap.archetypeOverride == nil
            ? L10n.tr("cc.personalityAutoSub")
            : L10n.fmt("cc.personalityManualSub", ["defaultName": snap.defaultArchetype.displayName]))
        subLbl.font = .systemFont(ofSize: 11.5)
        subLbl.textColor = .secondaryLabelColor
        infoStack.addArrangedSubview(titleLbl)
        infoStack.addArrangedSubview(subLbl)
        heroRow.addArrangedSubview(infoStack)

        let spacer = NSView()
        spacer.setContentHuggingPriority(.defaultLow, for: .horizontal)
        heroRow.addArrangedSubview(spacer)

        let playBtn = NSButton(title: L10n.tr("cc.btnTryNow"), target: self, action: #selector(handlePlaySignature))
        playBtn.bezelStyle = .rounded
        playBtn.bezelColor = NSColor(calibratedRed: 0.976, green: 0.451, blue: 0.086, alpha: 1.0)
        playBtn.contentTintColor = .white
        heroRow.addArrangedSubview(playBtn)

        if snap.archetypeOverride != nil {
            let resetBtn = NSButton(title: L10n.tr("cc.btnResetDefault"), target: self, action: #selector(handleClearArchetype))
            resetBtn.bezelStyle = .rounded
            heroRow.addArrangedSubview(resetBtn)
        }
        summaryCard.bodyStack.addArrangedSubview(heroRow)
        heroRow.widthAnchor.constraint(equalTo: summaryCard.bodyStack.widthAnchor).isActive = true

        // 10 Personality Grid
        let pickCard = makeSettingsCard(title: L10n.tr("cc.cardPickPersonalityTitle"))
        let allArchs = PetInteractionArchetype.allCases
        for rowIdx in stride(from: 0, to: allArchs.count, by: 2) {
            let row = NSStackView()
            row.orientation = .horizontal
            row.distribution = .fillEqually
            row.spacing = 8
            for c in 0..<2 {
                let idx = rowIdx + c
                if idx < allArchs.count {
                    let arch = allArchs[idx]
                    let isSel = (arch == snap.activeArchetype)
                    let btn = NSButton(title: arch.displayName, target: self, action: #selector(handlePickArchetype(_:)))
                    btn.tag = idx
                    btn.bezelStyle = .rounded
                    if isSel {
                        btn.bezelColor = NSColor(calibratedRed: 0.976, green: 0.451, blue: 0.086, alpha: 1.0)
                        btn.contentTintColor = .white
                    }
                    row.addArrangedSubview(btn)
                }
            }
            pickCard.bodyStack.addArrangedSubview(row)
            row.widthAnchor.constraint(equalTo: pickCard.bodyStack.widthAnchor).isActive = true
        }

        // Tricks Card
        let tricksCard = makeSettingsCard(title: L10n.tr("cc.cardTricksTitle"))
        let trickRow = NSStackView()
        trickRow.orientation = .horizontal
        trickRow.spacing = 8
        for trick in PetSpecialTrick.allCases {
            let b = NSButton(title: trick.displayName, target: self, action: #selector(handlePlayTrick(_:)))
            b.tag = trick.rawValue
            b.bezelStyle = .rounded
            trickRow.addArrangedSubview(b)
        }
        let sleepBtn = NSButton(title: L10n.tr("cc.btnSleepZzz"), target: self, action: #selector(handlePlaySleep))
        sleepBtn.bezelStyle = .rounded
        trickRow.addArrangedSubview(sleepBtn)
        tricksCard.bodyStack.addArrangedSubview(trickRow)

        let stack = NSStackView(views: [summaryCard.box, pickCard.box, tricksCard.box])
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 12
        stack.translatesAutoresizingMaskIntoConstraints = false
        root.addSubview(stack)

        NSLayoutConstraint.activate([
            stack.topAnchor.constraint(equalTo: root.topAnchor),
            stack.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            summaryCard.box.widthAnchor.constraint(equalTo: stack.widthAnchor),
            pickCard.box.widthAnchor.constraint(equalTo: stack.widthAnchor),
            tricksCard.box.widthAnchor.constraint(equalTo: stack.widthAnchor),
        ])
    }

    // MARK: - Helpers & Actions

    private func makeSettingsCard(title: String) -> (box: NSView, bodyStack: NSStackView) {
        let box = NSView()
        box.translatesAutoresizingMaskIntoConstraints = false
        box.wantsLayer = true
        box.layer?.cornerRadius = 12
        box.layer?.backgroundColor = NSColor.controlBackgroundColor.withAlphaComponent(0.68).cgColor
        box.layer?.borderWidth = 1
        box.layer?.borderColor = NSColor.separatorColor.withAlphaComponent(0.32).cgColor

        let header = NSTextField(labelWithString: title)
        header.translatesAutoresizingMaskIntoConstraints = false
        header.font = .systemFont(ofSize: 12.5, weight: .bold)
        header.textColor = .labelColor
        box.addSubview(header)

        let stack = NSStackView()
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 10
        stack.translatesAutoresizingMaskIntoConstraints = false
        box.addSubview(stack)

        NSLayoutConstraint.activate([
            header.topAnchor.constraint(equalTo: box.topAnchor, constant: 12),
            header.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 14),
            header.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -14),

            stack.topAnchor.constraint(equalTo: header.bottomAnchor, constant: 10),
            stack.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 14),
            stack.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -14),
            stack.bottomAnchor.constraint(equalTo: box.bottomAnchor, constant: -12),
        ])
        return (box, stack)
    }

    private func makeSliderRow(title: String, subtitle: String, slider: NSSlider, valueLabel: NSTextField) -> NSView {
        let row = NSStackView()
        row.orientation = .horizontal
        row.alignment = .centerY
        row.spacing = 12

        let left = NSStackView()
        left.orientation = .vertical
        left.alignment = .leading
        left.spacing = 1
        let t = NSTextField(labelWithString: title)
        t.font = .systemFont(ofSize: 12.5, weight: .medium)
        let s = NSTextField(labelWithString: subtitle)
        s.font = .systemFont(ofSize: 11)
        s.textColor = .secondaryLabelColor
        left.addArrangedSubview(t)
        left.addArrangedSubview(s)
        left.widthAnchor.constraint(equalToConstant: 210).isActive = true

        valueLabel.font = .monospacedDigitSystemFont(ofSize: 12, weight: .semibold)
        valueLabel.alignment = .right
        valueLabel.widthAnchor.constraint(equalToConstant: 56).isActive = true

        row.addArrangedSubview(left)
        row.addArrangedSubview(slider)
        row.addArrangedSubview(valueLabel)
        return row
    }

    private func makeSwitchRow(title: String, subtitle: String, isOn: Bool, action: Selector) -> NSView {
        let row = NSStackView()
        row.orientation = .horizontal
        row.alignment = .centerY
        row.spacing = 12

        let left = NSStackView()
        left.orientation = .vertical
        left.alignment = .leading
        left.spacing = 1
        let t = NSTextField(labelWithString: title)
        t.font = .systemFont(ofSize: 12.5, weight: .medium)
        let s = NSTextField(labelWithString: subtitle)
        s.font = .systemFont(ofSize: 11)
        s.textColor = .secondaryLabelColor
        left.addArrangedSubview(t)
        left.addArrangedSubview(s)

        let spacer = NSView()
        spacer.setContentHuggingPriority(.defaultLow, for: .horizontal)

        let sw = NSSwitch()
        sw.state = isOn ? .on : .off
        sw.target = self
        sw.action = action

        row.addArrangedSubview(left)
        row.addArrangedSubview(spacer)
        row.addArrangedSubview(sw)
        return row
    }

    private func thumbnailForSkin(_ skin: LoadedSkin) -> NSImage? {
        if let cached = thumbCache[skin.id] {
            return cached
        }
        let cg: CGImage?
        switch skin.kind {
        case let .singleImage(img):
            cg = img
        case let .simpleMultiState(map):
            cg = map[.idle] ?? map.values.first
        case let .openPets(_, rows):
            cg = rows.first?.first
        case let .animatedGif(frames, _):
            cg = frames.first
        case .procedural3D:
            cg = PetScene3DView.renderThumbnail(kind: skin.kind, size: 160)
        case let .externalModel3D(_, preview):
            cg = preview ?? PetScene3DView.renderThumbnail(kind: skin.kind, size: 160)
        }
        guard let image = cg else { return nil }
        let nsImg = NSImage(cgImage: image, size: NSSize(width: image.width, height: image.height))
        thumbCache[skin.id] = nsImg
        return nsImg
    }

    private static func loadAppLogoImage() -> NSImage? {
        if let res = Bundle.main.resourceURL?.appendingPathComponent("AppIcon.icns"),
           FileManager.default.fileExists(atPath: res.path),
           let img = NSImage(contentsOf: res) {
            return img
        }
        let devAsset = Bundle.main.bundleURL
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appendingPathComponent("Assets/AppIcon.png")
        if FileManager.default.fileExists(atPath: devAsset.path) {
            return NSImage(contentsOf: devAsset)
        }
        return NSApp.applicationIconImage
    }

    @objc private func handleTabChanged() {
        currentTab = ControlCenterTab(rawValue: tabControl.selectedSegment) ?? .wardrobe
        renderHeaderAndActiveTab()
    }

    @objc private func handlePickThemeFilter(_ sender: NSButton) {
        let idx = sender.tag
        guard idx >= 0 && idx < activeThemeFilterKeys.count else { return }
        selectedThemeFilterKey = activeThemeFilterKeys[idx]
        renderHeaderAndActiveTab()
    }

    @objc private func handleLanguageSeg(_ sender: NSSegmentedControl) {
        let codes = ["system", "zh-CN", "en", "ja"]
        let idx = sender.selectedSegment
        guard idx >= 0 && idx < codes.count else { return }
        onSelectLanguage?(codes[idx])
    }

    @objc private func handleSizeSlider(_ sender: NSSlider) {
        let val = CGFloat(round(sender.doubleValue / 2.0) * 2.0)
        sizeValueLabel.stringValue = "\(Int(val)) px"
        onSizeChanged?(val)
    }

    @objc private func handleOpacitySlider(_ sender: NSSlider) {
        let pct = round(sender.doubleValue)
        opacityValueLabel.stringValue = "\(Int(pct))%"
        onOpacityChanged?(CGFloat(pct / 100.0))
    }

    @objc private func handleSwitchAlwaysShowDock(_ sender: NSSwitch) { onToggleAlwaysShowDock?(sender.state == .on) }
    @objc private func handleSwitchShowBubble(_ sender: NSSwitch) { onToggleShowBubble?(sender.state == .on) }
    @objc private func handleSwitchAmbient(_ sender: NSSwitch) { onToggleAmbient?(sender.state == .on) }
    @objc private func handleSwitchSleep(_ sender: NSSwitch) { onToggleSleep?(sender.state == .on) }
    @objc private func handleSwitchClickThrough(_ sender: NSSwitch) { onToggleClickThrough?(sender.state == .on) }
    @objc private func handleSwitchSnap(_ sender: NSSwitch) { onToggleSnap?(sender.state == .on) }

    @objc private func handleCornerSeg(_ sender: NSSegmentedControl) {
        let all = SnapCorner.allCases
        let idx = sender.selectedSegment
        guard idx >= 0 && idx < all.count else { return }
        onSelectSnapCorner?(all[idx])
    }

    @objc private func handlePickArchetype(_ sender: NSButton) {
        let all = PetInteractionArchetype.allCases
        guard sender.tag >= 0 && sender.tag < all.count else { return }
        onSelectArchetype?(all[sender.tag])
    }

    @objc private func handleClearArchetype() { onClearArchetypeOverride?() }
    @objc private func handlePlaySignature() { onTriggerSignature?() }
    @objc private func handlePlayTrick(_ sender: NSButton) {
        if let t = PetSpecialTrick(rawValue: sender.tag) {
            onTriggerTrick?(t)
        }
    }
    @objc private func handlePlaySleep() { onTriggerSleepPreview?() }
    @objc private func handleOpenStudio() { onOpenStudio?() }
    @objc private func handleImportSkin() { onImportSkin?() }
    @objc private func handleReloadSkins() { onReloadSkins?() }
}
