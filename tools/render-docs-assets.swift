#!/usr/bin/env swift
import AppKit
import Foundation

struct RegistryRoot: Decodable {
    let skins: [RegistrySkin]
}

struct RegistrySkin: Decodable {
    let id: String
    let displayName: String
    let theme: String?
    let renderMode: String?
    let path: String
    let previewImage: String?
}

let args = CommandLine.arguments
let repoRoot = args.count > 1 ? URL(fileURLWithPath: args[1], isDirectory: true) : URL(fileURLWithPath: FileManager.default.currentDirectoryPath, isDirectory: true)
let docsAssetsDir = repoRoot.appendingPathComponent("docs/assets", isDirectory: true)
try FileManager.default.createDirectory(at: docsAssetsDir, withIntermediateDirectories: true)

func makeBitmapContext(width: Int, height: Int, draw: (CGContext) -> Void) -> Data? {
    guard let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: width,
        pixelsHigh: height,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: 0,
        bitsPerPixel: 0
    ) else { return nil }
    rep.size = NSSize(width: width, height: height)

    guard let ctx = NSGraphicsContext(bitmapImageRep: rep) else { return nil }
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = ctx
    ctx.shouldAntialias = true
    draw(ctx.cgContext)
    NSGraphicsContext.restoreGraphicsState()
    return rep.representation(using: .png, properties: [:])
}

func fillGradient(_ ctx: CGContext, rect: CGRect, top: NSColor, bottom: NSColor) {
    let colors = [bottom.cgColor, top.cgColor] as CFArray
    guard let grad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: [0, 1]) else { return }
    ctx.saveGState()
    ctx.addRect(rect)
    ctx.clip()
    ctx.drawLinearGradient(grad, start: CGPoint(x: rect.midX, y: rect.minY), end: CGPoint(x: rect.midX, y: rect.maxY), options: [])
    ctx.restoreGState()
}

func drawRoundedBox(_ rect: NSRect, radius: CGFloat, fill: NSColor, stroke: NSColor? = nil, lineWidth: CGFloat = 1) {
    let p = NSBezierPath(roundedRect: rect, xRadius: radius, yRadius: radius)
    fill.setFill()
    p.fill()
    if let stroke = stroke {
        stroke.setStroke()
        p.lineWidth = lineWidth
        p.stroke()
    }
}

func drawText(_ str: String, x: CGFloat, y: CGFloat, font: NSFont, color: NSColor) {
    let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color]
    NSString(string: str).draw(at: NSPoint(x: x, y: y), withAttributes: attrs)
}

func drawCenteredText(_ str: String, in rect: NSRect, font: NSFont, color: NSColor) {
    let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color]
    let ns = NSString(string: str)
    let sz = ns.size(withAttributes: attrs)
    ns.draw(at: NSPoint(x: rect.midX - sz.width / 2, y: rect.midY - sz.height / 2), withAttributes: attrs)
}

@discardableResult
func drawPill(_ text: String, x: CGFloat, y: CGFloat, height: CGFloat, padX: CGFloat, fill: NSColor, stroke: NSColor, font: NSFont, textColor: NSColor) -> CGFloat {
    let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: textColor]
    let sz = NSString(string: text).size(withAttributes: attrs)
    let w = sz.width + padX * 2
    let rect = NSRect(x: x, y: y, width: w, height: height)
    drawRoundedBox(rect, radius: height / 2, fill: fill, stroke: stroke, lineWidth: 1)
    NSString(string: text).draw(at: NSPoint(x: rect.midX - sz.width / 2, y: rect.midY - sz.height / 2 + 0.5), withAttributes: attrs)
    return w
}

func resolveSkinPreviewURL(_ skin: RegistrySkin) -> URL? {
    let fm = FileManager.default
    if let rel = skin.previewImage {
        let u = repoRoot.appendingPathComponent(rel)
        if fm.fileExists(atPath: u.path) { return u }
    }
    let dir = repoRoot.appendingPathComponent(skin.path).deletingLastPathComponent()
    for name in ["default.png", "default.webp", "default.svg"] {
        let u = dir.appendingPathComponent(name)
        if fm.fileExists(atPath: u.path) { return u }
    }
    return nil
}

func drawSkinFile(_ fileURL: URL, in rect: NSRect, pixelCrisp: Bool) {
    guard let img = NSImage(contentsOf: fileURL) else { return }
    let imgSize = img.size
    guard imgSize.width > 0 && imgSize.height > 0 else { return }

    let scale = min(rect.width / imgSize.width, rect.height / imgSize.height)
    let dw = imgSize.width * scale
    let dh = imgSize.height * scale
    let dest = NSRect(x: rect.midX - dw / 2, y: rect.minY + (rect.height - dh) * 0.45, width: dw, height: dh)

    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current?.imageInterpolation = pixelCrisp ? .none : .high
    img.draw(in: dest, from: .zero, operation: .sourceOver, fraction: 1.0)
    NSGraphicsContext.restoreGraphicsState()
}

func drawSkinId(_ skinId: String, in rect: NSRect, pixelCrisp: Bool) {
    let dir = repoRoot.appendingPathComponent("skins/\(skinId)", isDirectory: true)
    let fm = FileManager.default
    for name in ["default.png", "default.webp", "default.svg"] {
        let u = dir.appendingPathComponent(name)
        if fm.fileExists(atPath: u.path) {
            drawSkinFile(u, in: rect, pixelCrisp: pixelCrisp)
            return
        }
    }
}

func drawWaveformBars(center: NSPoint, color: NSColor) {
    let heights: [CGFloat] = [6, 12, 17, 11, 7]
    let barW: CGFloat = 2.6
    let gap: CGFloat = 3.2
    let totalW = CGFloat(heights.count) * barW + CGFloat(heights.count - 1) * gap
    let startX = center.x - totalW / 2
    color.setFill()
    for (i, h) in heights.enumerated() {
        let bx = startX + CGFloat(i) * (barW + gap)
        let r = NSRect(x: bx, y: center.y - h / 2, width: barW, height: h)
        NSBezierPath(roundedRect: r, xRadius: barW / 2, yRadius: barW / 2).fill()
    }
}

func drawPencilSquareIcon(center: NSPoint, color: NSColor) {
    let box = NSRect(x: center.x - 8, y: center.y - 8, width: 14, height: 14)
    let p = NSBezierPath(roundedRect: box, xRadius: 3, yRadius: 3)
    color.setStroke()
    p.lineWidth = 1.8
    p.stroke()
    let line = NSBezierPath()
    line.move(to: NSPoint(x: center.x - 1, y: center.y - 1))
    line.line(to: NSPoint(x: center.x + 8, y: center.y + 8))
    line.lineWidth = 2.0
    line.lineCapStyle = .round
    line.stroke()
}

func drawBellIcon(center: NSPoint, color: NSColor) {
    let p = NSBezierPath()
    p.move(to: NSPoint(x: center.x - 7, y: center.y - 4.5))
    p.line(to: NSPoint(x: center.x + 7, y: center.y - 4.5))
    p.line(to: NSPoint(x: center.x + 5, y: center.y - 1))
    p.curve(to: NSPoint(x: center.x - 5, y: center.y - 1),
            controlPoint1: NSPoint(x: center.x + 5, y: center.y + 7.5),
            controlPoint2: NSPoint(x: center.x - 5, y: center.y + 7.5))
    p.close()
    color.setStroke()
    p.lineWidth = 1.8
    p.lineJoinStyle = .round
    p.stroke()
    NSBezierPath(ovalIn: NSRect(x: center.x - 1.8, y: center.y - 7.8, width: 3.6, height: 2.8)).fill()
}

let registryURL = repoRoot.appendingPathComponent("skins/registry.json")
let registryData = try Data(contentsOf: registryURL)
let registry = try JSONDecoder().decode(RegistryRoot.self, from: registryData)

// MARK: - Asset 1: Hero Showcase (1600 x 760)
do {
    let w = 1600, h = 760
    let data = makeBitmapContext(width: w, height: h) { ctx in
        let full = CGRect(x: 0, y: 0, width: w, height: h)
        fillGradient(
            ctx,
            rect: full,
            top: NSColor(calibratedRed: 0.055, green: 0.082, blue: 0.149, alpha: 1.0),
            bottom: NSColor(calibratedRed: 0.090, green: 0.125, blue: 0.220, alpha: 1.0)
        )

        NSColor(calibratedWhite: 1.0, alpha: 0.045).setFill()
        for gx in stride(from: 36, to: w, by: 36) {
            for gy in stride(from: 36, to: h, by: 36) {
                NSBezierPath(ovalIn: NSRect(x: gx, y: gy, width: 2, height: 2)).fill()
            }
        }

        let logoURL = repoRoot.appendingPathComponent("plugin/assets/logo.png")
        if FileManager.default.fileExists(atPath: logoURL.path), let logoImg = NSImage(contentsOf: logoURL) {
            logoImg.draw(in: NSRect(x: 72, y: 642, width: 58, height: 58), from: .zero, operation: .sourceOver, fraction: 1.0)
            drawText("PetPet", x: 144, y: 650, font: .systemFont(ofSize: 54, weight: .bold), color: .white)
            drawPill(
                "v0.1.0 · MIT + CC0-1.0",
                x: 334,
                y: 664,
                height: 30,
                padX: 14,
                fill: NSColor(calibratedRed: 0.16, green: 0.36, blue: 0.72, alpha: 0.32),
                stroke: NSColor(calibratedRed: 0.38, green: 0.62, blue: 1.0, alpha: 0.50),
                font: .monospacedSystemFont(ofSize: 13, weight: .semibold),
                textColor: NSColor(calibratedRed: 0.78, green: 0.89, blue: 1.0, alpha: 1.0)
            )
        } else {
            drawText("PetPet", x: 72, y: 650, font: .systemFont(ofSize: 54, weight: .bold), color: .white)
            drawPill(
                "v0.1.0 · MIT + CC0-1.0",
                x: 262,
                y: 664,
                height: 30,
                padX: 14,
                fill: NSColor(calibratedRed: 0.16, green: 0.36, blue: 0.72, alpha: 0.32),
                stroke: NSColor(calibratedRed: 0.38, green: 0.62, blue: 1.0, alpha: 0.50),
                font: .monospacedSystemFont(ofSize: 13, weight: .semibold),
                textColor: NSColor(calibratedRed: 0.78, green: 0.89, blue: 1.0, alpha: 1.0)
            )
        }

        drawText(
            "Antigravity 开源真 3D macOS 桌宠伴侣 · 6 款原生 SceneKit 软陶/体素 3D 萌宠 + 54 套 CC0 皮肤",
            x: 74,
            y: 604,
            font: .systemFont(ofSize: 22, weight: .medium),
            color: NSColor(calibratedRed: 0.76, green: 0.82, blue: 0.92, alpha: 1.0)
        )

        let chips = [
            "原生 SceneKit 真 3D (软陶/体素)",
            "54 套 CC0 2.5D 皮肤",
            "10 种主题独立交互",
            "全 Swift 原生零 Go 依赖",
            "Arm64 + Intel 通用零编译包",
        ]
        var chipX: CGFloat = 74
        for chip in chips {
            let cw = drawPill(
                chip,
                x: chipX,
                y: 550,
                height: 32,
                padX: 14,
                fill: NSColor(calibratedWhite: 1.0, alpha: 0.08),
                stroke: NSColor(calibratedWhite: 1.0, alpha: 0.16),
                font: .systemFont(ofSize: 13.5, weight: .medium),
                textColor: NSColor(calibratedRed: 0.88, green: 0.92, blue: 0.98, alpha: 1.0)
            )
            chipX += cw + 12
        }

        let cardY: CGFloat = 62
        let cardH: CGFloat = 450
        let cardW: CGFloat = 468
        let gap: CGFloat = 26
        let startX: CGFloat = 72

        // Card 1: Idle Morphing Pill Dock
        let c1 = NSRect(x: startX, y: cardY, width: cardW, height: cardH)
        drawRoundedBox(c1, radius: 22, fill: NSColor(calibratedRed: 0.11, green: 0.15, blue: 0.25, alpha: 0.95), stroke: NSColor(calibratedWhite: 1.0, alpha: 0.13), lineWidth: 1.2)
        drawPill(
            "1 · 桌面伴侣待机胶囊",
            x: c1.minX + 24,
            y: c1.maxY - 52,
            height: 28,
            padX: 12,
            fill: NSColor(calibratedRed: 0.18, green: 0.56, blue: 0.95, alpha: 0.18),
            stroke: NSColor(calibratedRed: 0.35, green: 0.70, blue: 1.0, alpha: 0.35),
            font: .systemFont(ofSize: 13, weight: .semibold),
            textColor: NSColor(calibratedRed: 0.72, green: 0.88, blue: 1.0, alpha: 1.0)
        )
        NSColor(calibratedWhite: 0, alpha: 0.28).setFill()
        NSBezierPath(ovalIn: NSRect(x: c1.midX - 48, y: c1.minY + 178, width: 96, height: 14)).fill()
        drawSkinId("ember-sprite", in: NSRect(x: c1.midX - 96, y: c1.minY + 184, width: 192, height: 192), pixelCrisp: true)

        let pill1 = NSRect(x: c1.midX - 102, y: c1.minY + 114, width: 204, height: 50)
        drawRoundedBox(pill1, radius: 25, fill: NSColor(calibratedWhite: 0.98, alpha: 0.98), stroke: NSColor(calibratedWhite: 0.82, alpha: 0.8), lineWidth: 1)
        let ink = NSColor(calibratedRed: 0.12, green: 0.15, blue: 0.22, alpha: 1.0)
        NSColor(calibratedWhite: 0.84, alpha: 1.0).setFill()
        NSRect(x: pill1.minX + 68, y: pill1.minY + 12, width: 1, height: 26).fill()
        NSRect(x: pill1.minX + 136, y: pill1.minY + 12, width: 1, height: 26).fill()
        drawPencilSquareIcon(center: NSPoint(x: pill1.minX + 34, y: pill1.midY), color: ink)
        drawWaveformBars(center: NSPoint(x: pill1.minX + 102, y: pill1.midY), color: ink)
        drawBellIcon(center: NSPoint(x: pill1.minX + 170, y: pill1.midY), color: ink)
        let badge = NSRect(x: pill1.minX + 172, y: pill1.midY + 2, width: 19, height: 19)
        drawRoundedBox(badge, radius: 9.5, fill: NSColor(calibratedRed: 0.11, green: 0.76, blue: 0.38, alpha: 1.0))
        drawCenteredText("2", in: badge, font: .systemFont(ofSize: 11, weight: .bold), color: .white)
        drawCenteredText("左写新对话 · 中语音输入 · 右看多条结果", in: NSRect(x: c1.minX + 16, y: c1.minY + 34, width: c1.width - 32, height: 42), font: .systemFont(ofSize: 14.5, weight: .medium), color: NSColor(calibratedRed: 0.72, green: 0.79, blue: 0.90, alpha: 1.0))

        // Card 2: Wide Composer Capsule + Context
        let c2 = NSRect(x: startX + cardW + gap, y: cardY, width: cardW, height: cardH)
        drawRoundedBox(c2, radius: 22, fill: NSColor(calibratedRed: 0.11, green: 0.15, blue: 0.25, alpha: 0.95), stroke: NSColor(calibratedWhite: 1.0, alpha: 0.13), lineWidth: 1.2)
        drawPill(
            "2 · 悬浮输入与上下文联动",
            x: c2.minX + 24,
            y: c2.maxY - 52,
            height: 28,
            padX: 12,
            fill: NSColor(calibratedRed: 0.12, green: 0.72, blue: 0.55, alpha: 0.18),
            stroke: NSColor(calibratedRed: 0.28, green: 0.85, blue: 0.65, alpha: 0.35),
            font: .systemFont(ofSize: 13, weight: .semibold),
            textColor: NSColor(calibratedRed: 0.68, green: 0.96, blue: 0.84, alpha: 1.0)
        )
        drawPill(
            "@PetAnimator.swift  ·  /plan",
            x: c2.midX - 108,
            y: c2.maxY - 108,
            height: 28,
            padX: 12,
            fill: NSColor(calibratedRed: 0.16, green: 0.35, blue: 0.74, alpha: 0.45),
            stroke: NSColor(calibratedRed: 0.42, green: 0.68, blue: 1.0, alpha: 0.5),
            font: .monospacedSystemFont(ofSize: 12.5, weight: .medium),
            textColor: NSColor(calibratedRed: 0.84, green: 0.92, blue: 1.0, alpha: 1.0)
        )
        NSColor(calibratedWhite: 0, alpha: 0.28).setFill()
        NSBezierPath(ovalIn: NSRect(x: c2.midX - 48, y: c2.minY + 178, width: 96, height: 14)).fill()
        drawSkinId("cat-terminal", in: NSRect(x: c2.midX - 92, y: c2.minY + 184, width: 184, height: 184), pixelCrisp: false)

        let pill2 = NSRect(x: c2.minX + 24, y: c2.minY + 114, width: c2.width - 48, height: 52)
        drawRoundedBox(pill2, radius: 26, fill: NSColor(calibratedWhite: 0.98, alpha: 0.98), stroke: NSColor(calibratedWhite: 0.82, alpha: 0.8), lineWidth: 1)
        let plusCircle = NSRect(x: pill2.minX + 9, y: pill2.minY + 9, width: 34, height: 34)
        drawRoundedBox(plusCircle, radius: 17, fill: NSColor(calibratedRed: 0.15, green: 0.45, blue: 0.95, alpha: 0.15))
        drawCenteredText("+", in: plusCircle, font: .systemFont(ofSize: 20, weight: .semibold), color: NSColor(calibratedRed: 0.12, green: 0.42, blue: 0.92, alpha: 1.0))
        drawText("继续给当前 AGY 会话发指令...", x: pill2.minX + 54, y: pill2.midY - 9, font: .systemFont(ofSize: 14.5, weight: .regular), color: NSColor(calibratedWhite: 0.35, alpha: 1.0))
        let sendCircle = NSRect(x: pill2.maxX - 43, y: pill2.minY + 9, width: 34, height: 34)
        drawRoundedBox(sendCircle, radius: 17, fill: NSColor(calibratedRed: 0.15, green: 0.45, blue: 0.95, alpha: 1.0))
        drawCenteredText("↑", in: sendCircle, font: .systemFont(ofSize: 17, weight: .bold), color: .white)
        drawCenteredText("跨 Space 全屏置顶 · 点击外部自动收起", in: NSRect(x: c2.minX + 16, y: c2.minY + 34, width: c2.width - 32, height: 42), font: .systemFont(ofSize: 14.5, weight: .medium), color: NSColor(calibratedRed: 0.72, green: 0.79, blue: 0.90, alpha: 1.0))

        // Card 3: Completed Result Card & Signature Petting
        let c3 = NSRect(x: startX + (cardW + gap) * 2, y: cardY, width: cardW, height: cardH)
        drawRoundedBox(c3, radius: 22, fill: NSColor(calibratedRed: 0.11, green: 0.15, blue: 0.25, alpha: 0.95), stroke: NSColor(calibratedWhite: 1.0, alpha: 0.13), lineWidth: 1.2)
        drawPill(
            "3 · 多结果翻页与独立动作反馈",
            x: c3.minX + 24,
            y: c3.maxY - 52,
            height: 28,
            padX: 12,
            fill: NSColor(calibratedRed: 0.78, green: 0.48, blue: 0.96, alpha: 0.18),
            stroke: NSColor(calibratedRed: 0.85, green: 0.60, blue: 1.0, alpha: 0.35),
            font: .systemFont(ofSize: 13, weight: .semibold),
            textColor: NSColor(calibratedRed: 0.92, green: 0.78, blue: 1.0, alpha: 1.0)
        )
        drawSkinId("jade-dragon", in: NSRect(x: c3.midX - 88, y: c3.minY + 236, width: 176, height: 176), pixelCrisp: false)
        let resCard = NSRect(x: c3.minX + 24, y: c3.minY + 96, width: c3.width - 48, height: 132)
        drawRoundedBox(resCard, radius: 18, fill: NSColor(calibratedWhite: 0.98, alpha: 0.98), stroke: NSColor(calibratedWhite: 0.84, alpha: 0.8), lineWidth: 1)
        let okDot = NSRect(x: resCard.minX + 16, y: resCard.maxY - 36, width: 20, height: 20)
        drawRoundedBox(okDot, radius: 10, fill: NSColor(calibratedRed: 0.08, green: 0.74, blue: 0.40, alpha: 1.0))
        drawCenteredText("✓", in: okDot, font: .systemFont(ofSize: 12, weight: .bold), color: .white)
        drawText("已完成构建并打包 macOS 通用版本", x: resCard.minX + 44, y: resCard.maxY - 34, font: .systemFont(ofSize: 14, weight: .semibold), color: ink)
        drawText("全部 13 项引擎单测与 54 套内置皮肤校验通过，\n支持一键回到原 AGY 对话继续跟进。", x: resCard.minX + 16, y: resCard.maxY - 82, font: .systemFont(ofSize: 12.5, weight: .regular), color: NSColor(calibratedWhite: 0.35, alpha: 1.0))
        drawText("<  1 / 4  >", x: resCard.minX + 16, y: resCard.minY + 14, font: .monospacedSystemFont(ofSize: 12, weight: .medium), color: NSColor(calibratedWhite: 0.45, alpha: 1.0))
        drawPill("切回 AGY", x: resCard.maxX - 96, y: resCard.minY + 10, height: 24, padX: 10, fill: NSColor(calibratedWhite: 0.92, alpha: 1.0), stroke: NSColor(calibratedWhite: 0.82, alpha: 1.0), font: .systemFont(ofSize: 11.5, weight: .medium), textColor: ink)

        drawCenteredText("10 种主题独立动作 · 无光标拖拽歪斜变形", in: NSRect(x: c3.minX + 16, y: c3.minY + 34, width: c3.width - 32, height: 42), font: .systemFont(ofSize: 14.5, weight: .medium), color: NSColor(calibratedRed: 0.72, green: 0.79, blue: 0.90, alpha: 1.0))
    }
    try data?.write(to: docsAssetsDir.appendingPathComponent("hero-showcase.png"))
}

// MARK: - Asset 2: 54 Skins across 9 Styles Gallery (1600 x 2140)
do {
    let skins = registry.skins
    var groupOrder: [String] = []
    var groups: [String: [RegistrySkin]] = [:]
    for s in skins {
        let th = s.theme ?? "精选皮肤"
        if groups[th] == nil {
            groupOrder.append(th)
            groups[th] = []
        }
        groups[th]?.append(s)
    }

    let w = 1600
    let headerArea: CGFloat = 148
    let rowBandH: CGFloat = 216
    let h = Int(headerArea) + groupOrder.count * Int(rowBandH) + 32

    let styleAccents: [String: (String, NSColor)] = [
        "元素像素幻兽": ("16-bit SNES/GBA Pixel Mascots · 像素微粒", NSColor(calibratedRed: 0.35, green: 0.68, blue: 1.0, alpha: 1.0)),
        "治愈绘本插画": ("Japanese Storybook Gouache · 手绘暖彩绘本", NSColor(calibratedRed: 0.98, green: 0.68, blue: 0.32, alpha: 1.0)),
        "潮玩盲盒 3D": ("Collectible Matte Vinyl 3D · 哑光潮玩手办", NSColor(calibratedRed: 0.95, green: 0.48, blue: 0.72, alpha: 1.0)),
        "赛博极客搭子": ("Neon Cel-Shaded Dev Buddies · 赛博程序员", NSColor(calibratedRed: 0.25, green: 0.88, blue: 0.86, alpha: 1.0)),
        "元气甜品拟人": ("Kawaii Food Sticker · 日系元气贴纸美食", NSColor(calibratedRed: 1.0, green: 0.78, blue: 0.26, alpha: 1.0)),
        "二次元奇幻宠": ("Cel-Shaded Anime Familiars · 二次元魔法", NSColor(calibratedRed: 0.76, green: 0.56, blue: 1.0, alpha: 1.0)),
        "国潮东方瑞兽": ("Modern Guochao Mythic · 国潮祥云瑞兽", NSColor(calibratedRed: 0.96, green: 0.36, blue: 0.32, alpha: 1.0)),
        "复古街机像素": ("Retro Handheld Arcade Pixel · 复古掌机点阵", NSColor(calibratedRed: 0.36, green: 0.86, blue: 0.52, alpha: 1.0)),
        "毛毡针织治愈": ("Needle-Felted & Amigurumi · 羊毛毡针织玩偶", NSColor(calibratedRed: 0.94, green: 0.64, blue: 0.54, alpha: 1.0)),
    ]

    let data = makeBitmapContext(width: w, height: h) { ctx in
        let full = CGRect(x: 0, y: 0, width: w, height: h)
        fillGradient(
            ctx,
            rect: full,
            top: NSColor(calibratedRed: 0.055, green: 0.078, blue: 0.135, alpha: 1.0),
            bottom: NSColor(calibratedRed: 0.082, green: 0.112, blue: 0.190, alpha: 1.0)
        )

        drawText(
            "内置 \(skins.count) 套 CC0-1.0 原创桌宠皮肤（\(groupOrder.count) 大精选风格）",
            x: 56,
            y: CGFloat(h) - 66,
            font: .systemFont(ofSize: 34, weight: .bold),
            color: .white
        )
        drawText(
            "覆盖 16-bit 像素、治愈绘本、3D 盲盒、赛博极客、美食贴纸、二次元魔法、国潮瑞兽、复古掌机与羊毛毡针织",
            x: 56,
            y: CGFloat(h) - 104,
            font: .systemFont(ofSize: 17.5, weight: .medium),
            color: NSColor(calibratedRed: 0.72, green: 0.79, blue: 0.91, alpha: 1.0)
        )

        let marginX: CGFloat = 56
        let gapX: CGFloat = 18
        let cols = 6
        let cardW = (CGFloat(w) - marginX * 2 - CGFloat(cols - 1) * gapX) / CGFloat(cols)
        let cardH: CGFloat = 166

        for (rowIdx, theme) in groupOrder.enumerated() {
            let bandTopY = CGFloat(h) - headerArea - CGFloat(rowIdx) * rowBandH
            let accent = styleAccents[theme]?.1 ?? NSColor(calibratedRed: 0.4, green: 0.7, blue: 1.0, alpha: 1.0)
            let subtitle = styleAccents[theme]?.0 ?? theme

            // Section title bar
            let dotRect = NSRect(x: marginX, y: bandTopY - 22, width: 10, height: 10)
            drawRoundedBox(dotRect, radius: 5, fill: accent)
            drawText(theme, x: marginX + 18, y: bandTopY - 26, font: .systemFont(ofSize: 17.5, weight: .bold), color: .white)
            drawText(subtitle, x: marginX + 150, y: bandTopY - 25, font: .systemFont(ofSize: 13.5, weight: .medium), color: NSColor(calibratedRed: 0.62, green: 0.72, blue: 0.88, alpha: 1.0))

            let items = groups[theme] ?? []
            let cardY = bandTopY - 38 - cardH
            for (colIdx, skin) in items.prefix(cols).enumerated() {
                let x = marginX + CGFloat(colIdx) * (cardW + gapX)
                let cardRect = NSRect(x: x, y: cardY, width: cardW, height: cardH)
                drawRoundedBox(
                    cardRect,
                    radius: 15,
                    fill: NSColor(calibratedRed: 0.11, green: 0.15, blue: 0.24, alpha: 0.94),
                    stroke: accent.withAlphaComponent(0.24),
                    lineWidth: 1.0
                )

                let isPixel = (skin.renderMode ?? "smooth") == "pixel"
                let spriteRect = NSRect(x: cardRect.midX - 48, y: cardRect.minY + 50, width: 96, height: 96)
                if let url = resolveSkinPreviewURL(skin) {
                    drawSkinFile(url, in: spriteRect, pixelCrisp: isPixel)
                }

                drawCenteredText(
                    skin.displayName,
                    in: NSRect(x: cardRect.minX + 8, y: cardRect.minY + 25, width: cardRect.width - 16, height: 22),
                    font: .systemFont(ofSize: 14.5, weight: .semibold),
                    color: .white
                )
                drawCenteredText(
                    skin.id,
                    in: NSRect(x: cardRect.minX + 8, y: cardRect.minY + 7, width: cardRect.width - 16, height: 16),
                    font: .monospacedSystemFont(ofSize: 10.5, weight: .regular),
                    color: NSColor(calibratedRed: 0.56, green: 0.66, blue: 0.82, alpha: 1.0)
                )
            }
        }
    }
    try data?.write(to: docsAssetsDir.appendingPathComponent("skins-gallery.png"))
}

// MARK: - Asset 3: Multi-Style Showcase & Customizer Pipeline (1600 x 560)
do {
    let w = 1600, h = 560
    let data = makeBitmapContext(width: w, height: h) { ctx in
        let full = CGRect(x: 0, y: 0, width: w, height: h)
        fillGradient(
            ctx,
            rect: full,
            top: NSColor(calibratedRed: 0.055, green: 0.080, blue: 0.145, alpha: 1.0),
            bottom: NSColor(calibratedRed: 0.086, green: 0.118, blue: 0.205, alpha: 1.0)
        )

        drawText(
            "PetPet Studio + hatch-pet：1–5 张图 30 秒生成即插即用桌面宠物",
            x: 56,
            y: 486,
            font: .systemFont(ofSize: 32, weight: .bold),
            color: .white
        )
        drawText(
            "从真实宠物照片 / 一句话提示词到 Vision 智能抠图、白边贴纸与桌面毫秒级热切换的完整流水线",
            x: 56,
            y: 450,
            font: .systemFont(ofSize: 17, weight: .medium),
            color: NSColor(calibratedRed: 0.72, green: 0.79, blue: 0.91, alpha: 1.0)
        )

        let pY: CGFloat = 54
        let pH: CGFloat = 368
        let p1 = NSRect(x: 56, y: pY, width: 400, height: pH)
        let p2 = NSRect(x: 510, y: pY, width: 590, height: pH)
        let p3 = NSRect(x: 1154, y: pY, width: 390, height: pH)

        drawCenteredText("→", in: NSRect(x: p1.maxX, y: pY, width: p2.minX - p1.maxX, height: pH), font: .systemFont(ofSize: 32, weight: .bold), color: NSColor(calibratedRed: 0.45, green: 0.68, blue: 1.0, alpha: 0.9))
        drawCenteredText("→", in: NSRect(x: p2.maxX, y: pY, width: p3.minX - p2.maxX, height: pH), font: .systemFont(ofSize: 32, weight: .bold), color: NSColor(calibratedRed: 0.45, green: 0.68, blue: 1.0, alpha: 0.9))

        // Panel 1
        drawRoundedBox(p1, radius: 20, fill: NSColor(calibratedRed: 0.11, green: 0.15, blue: 0.25, alpha: 0.95), stroke: NSColor(calibratedWhite: 1.0, alpha: 0.12))
        drawText("STEP 1 · 素材输入与智能去底", x: p1.minX + 24, y: p1.maxY - 44, font: .systemFont(ofSize: 17, weight: .bold), color: NSColor(calibratedRed: 0.68, green: 0.86, blue: 1.0, alpha: 1.0))

        let inputRows = [
            ("一句话 AI 生宠", "hatch-pet 重绘为 2 头身 Q 版 / 像素"),
            ("真宠照片萌化", "提取花纹与姿态重绘高对比形象"),
            ("Vision AI 主体抠图", "petpet-clean-sprite 去背 + 白边贴纸"),
            ("特征保留像素化", "可调像素网格粒度并保留高光轮廓"),
        ]
        for (idx, item) in inputRows.enumerated() {
            let rowRect = NSRect(x: p1.minX + 22, y: p1.maxY - 122 - CGFloat(idx) * 70, width: p1.width - 44, height: 58)
            drawRoundedBox(rowRect, radius: 12, fill: NSColor(calibratedWhite: 1.0, alpha: 0.055), stroke: NSColor(calibratedWhite: 1.0, alpha: 0.08))
            drawText(item.0, x: rowRect.minX + 14, y: rowRect.maxY - 24, font: .systemFont(ofSize: 14.5, weight: .semibold), color: .white)
            drawText(item.1, x: rowRect.minX + 14, y: rowRect.minY + 11, font: .systemFont(ofSize: 12.5, weight: .regular), color: NSColor(calibratedRed: 0.68, green: 0.76, blue: 0.88, alpha: 1.0))
        }

        // Panel 2: Sample 5 Art Styles Rendered Live
        drawRoundedBox(p2, radius: 20, fill: NSColor(calibratedRed: 0.11, green: 0.15, blue: 0.25, alpha: 0.95), stroke: NSColor(calibratedWhite: 1.0, alpha: 0.12))
        drawText("STEP 2 · 九大画风即选即用 · 五态动效烘焙", x: p2.minX + 24, y: p2.maxY - 44, font: .systemFont(ofSize: 17, weight: .bold), color: NSColor(calibratedRed: 0.68, green: 0.95, blue: 0.82, alpha: 1.0))

        let featured: [(String, String, Bool)] = [
            ("ember-sprite", "16-bit 像素", true),
            ("capy-zen", "绘本水彩", false),
            ("astro-bear", "潮玩盲盒", false),
            ("boba-duck", "美食贴纸", false),
            ("wool-lamb", "羊毛毡玩偶", false),
        ]
        let slotGap: CGFloat = 10
        let slotW = (p2.width - 48 - slotGap * 4) / 5
        for (idx, st) in featured.enumerated() {
            let sx = p2.minX + 24 + CGFloat(idx) * (slotW + slotGap)
            let sRect = NSRect(x: sx, y: p2.minY + 128, width: slotW, height: 174)
            drawRoundedBox(sRect, radius: 14, fill: NSColor(calibratedWhite: 1.0, alpha: 0.06), stroke: NSColor(calibratedWhite: 1.0, alpha: 0.10))
            drawSkinId(st.0, in: NSRect(x: sRect.minX + 8, y: sRect.minY + 42, width: slotW - 16, height: slotW - 16), pixelCrisp: st.2)
            drawCenteredText(st.1, in: NSRect(x: sRect.minX + 2, y: sRect.minY + 12, width: slotW - 4, height: 22), font: .systemFont(ofSize: 12, weight: .semibold), color: NSColor(calibratedRed: 0.86, green: 0.92, blue: 1.0, alpha: 1.0))
        }
        drawText("1–5 张图自动生成 OpenPets v1/v2 动作表（1536×1872 / 1536×2288）\n以及 Simple 源码包导出，内置 192×208 单元格透视与透明留白校验。", x: p2.minX + 24, y: p2.minY + 46, font: .systemFont(ofSize: 13.5, weight: .regular), color: NSColor(calibratedRed: 0.72, green: 0.79, blue: 0.90, alpha: 1.0))

        // Panel 3: Hot Switch & Privacy
        drawRoundedBox(p3, radius: 20, fill: NSColor(calibratedRed: 0.11, green: 0.15, blue: 0.25, alpha: 0.95), stroke: NSColor(calibratedWhite: 1.0, alpha: 0.12))
        drawText("STEP 3 · 热切换与隐私边界", x: p3.minX + 24, y: p3.maxY - 44, font: .systemFont(ofSize: 17, weight: .bold), color: NSColor(calibratedRed: 0.92, green: 0.78, blue: 1.0, alpha: 1.0))

        let outCards = [
            ("本地 HTTP 桥接热切换", "Studio 通过 127.0.0.1:19823 直连桌宠换装"),
            ("私有皮肤隔离 (~/.petpet/)", "个人写真、自制图与导出 ZIP 不进入 Git 仓库"),
            ("开源合规校验 (validate:skins)", "PR 贡献至 skins/ 仅接受 CC0-1.0 原创素材"),
        ]
        for (idx, item) in outCards.enumerated() {
            let r = NSRect(x: p3.minX + 22, y: p3.maxY - 140 - CGFloat(idx) * 92, width: p3.width - 44, height: 78)
            drawRoundedBox(r, radius: 12, fill: NSColor(calibratedWhite: 1.0, alpha: 0.055), stroke: NSColor(calibratedWhite: 1.0, alpha: 0.08))
            drawText(item.0, x: r.minX + 14, y: r.maxY - 28, font: .systemFont(ofSize: 14.5, weight: .semibold), color: .white)
            drawText(item.1, x: r.minX + 14, y: r.minY + 14, font: .systemFont(ofSize: 12.5, weight: .regular), color: NSColor(calibratedRed: 0.68, green: 0.76, blue: 0.88, alpha: 1.0))
        }
    }
    try data?.write(to: docsAssetsDir.appendingPathComponent("studio-pipeline.png"))
}

print("Rendered hero-showcase.png, skins-gallery.png, and studio-pipeline.png to \(docsAssetsDir.path)")
