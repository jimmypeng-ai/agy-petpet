#!/usr/bin/env swift
import AppKit
import Foundation

#if !PETSCENE_LINKED
// Self-compile alongside PetScene3DView.swift so `./tools/render-docs-assets.swift`
// and `swift tools/render-docs-assets.swift` render real SceneKit True-3D rigs out of the box.
let fm = FileManager.default
let invokedScript = URL(fileURLWithPath: CommandLine.arguments[0]).standardizedFileURL
let defaultRepoRoot = invokedScript.deletingLastPathComponent().deletingLastPathComponent()
let targetRepoRoot = CommandLine.arguments.count > 1
    ? URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true).standardizedFileURL
    : defaultRepoRoot

let petSceneSource = targetRepoRoot.appendingPathComponent("packages/macos-overlay/Sources/PetScene3DView.swift")
guard fm.fileExists(atPath: petSceneSource.path) else {
    fputs("Error: Missing PetScene3DView.swift at \(petSceneSource.path)\n", stderr)
    exit(1)
}

let tempDir = URL(fileURLWithPath: NSTemporaryDirectory(), isDirectory: true)
    .appendingPathComponent("petpet-render-docs-\(ProcessInfo.processInfo.processIdentifier)", isDirectory: true)
try fm.createDirectory(at: tempDir, withIntermediateDirectories: true)
defer {
    try? fm.removeItem(at: tempDir)
}

let tempMain = tempDir.appendingPathComponent("main.swift")
try fm.createSymbolicLink(at: tempMain, withDestinationURL: invokedScript)
let tempBin = tempDir.appendingPathComponent("petpet-render-docs")

let compileProc = Process()
compileProc.executableURL = URL(fileURLWithPath: "/usr/bin/env")
compileProc.arguments = [
    "swiftc",
    "-swift-version", "5",
    "-O",
    "-DPETSCENE_LINKED",
    "-framework", "AppKit",
    "-framework", "SceneKit",
    "-framework", "ModelIO",
    "-framework", "CoreGraphics",
    tempMain.path,
    petSceneSource.path,
    "-o", tempBin.path,
]
try compileProc.run()
compileProc.waitUntilExit()
guard compileProc.terminationStatus == 0 else {
    fputs("Error: swiftc compilation failed with status \(compileProc.terminationStatus)\n", stderr)
    exit(compileProc.terminationStatus)
}

let runProc = Process()
runProc.executableURL = tempBin
runProc.arguments = [targetRepoRoot.path]
try runProc.run()
runProc.waitUntilExit()
exit(runProc.terminationStatus)

#else
import CoreGraphics
import SceneKit

// MARK: - Minimal Companion Stubs for PetScene3DView.swift

enum PetVisualState: String {
    case idle, running, review, waiting, jumping, waving, failed, sleeping
}

enum SkinKind {
    case procedural3D(Procedural3DPetPreset)
    case externalModel3D(modelURL: URL, preview: CGImage?)
    case other
}

struct LoadedSkin {
    let kind: SkinKind
    let modifiedAt: Date
}

struct ActiveOverlaySnapshot {
    let state: PetVisualState
    let isSleeping: Bool
}

struct PetPose {
    var offsetX: CGFloat = 0
    var offsetY: CGFloat = 0
    var depthOffsetZ: CGFloat = 0
    var scaleX: CGFloat = 1
    var scaleY: CGFloat = 1
    var flipX: Bool = false
    var yawRadY: CGFloat = 0
    var pitchRadX: CGFloat = 0
    var bodyTiltRad: CGFloat = 0
    var spriteAlpha: CGFloat = 1
}

enum L10n {
    static func skinName(id: String, fallback: String) -> String { fallback }
    static func tr(_ key: String) -> String { key }
}

// MARK: - Registry & i18n Loader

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

struct EnglishI18nCatalog {
    let themeByRawKey: [String: String]
    let skinNameById: [String: String]
}

func containsCJK(_ text: String) -> Bool {
    for scalar in text.unicodeScalars {
        let v = scalar.value
        if (0x3000...0x9FFF).contains(v) || (0xF900...0xFAFF).contains(v) || (0xFF00...0xFFEF).contains(v) {
            return true
        }
    }
    return false
}

func assertPureEnglish(_ text: String, context: String = "") {
    if containsCJK(text) {
        fatalError("CJK character detected in English visual asset output [\(context)]: \(text)")
    }
}

func extractEnDictionaryBlock(from source: String, exportName: String) -> [String: String] {
    guard let exportRange = source.range(of: "export const \(exportName)") else {
        fatalError("Could not locate \(exportName) in packages/engine/src/i18n.ts")
    }
    let tail = String(source[exportRange.lowerBound...])
    guard let enRange = tail.range(of: "\n  en: {") else {
        fatalError("Could not locate `en: {` block inside \(exportName)")
    }
    let afterEn = String(tail[enRange.upperBound...])
    guard let closeRange = afterEn.range(of: "\n  },") else {
        fatalError("Could not locate closing `},` for `en` block inside \(exportName)")
    }
    let block = String(afterEn[..<closeRange.lowerBound])

    var result: [String: String] = [:]
    let pattern = #"'([^']+)'\s*:\s*'([^']+)'"#
    let regex = try! NSRegularExpression(pattern: pattern)
    let nsBlock = block as NSString
    let matches = regex.matches(in: block, range: NSRange(location: 0, length: nsBlock.length))
    for m in matches where m.numberOfRanges == 3 {
        let key = nsBlock.substring(with: m.range(at: 1))
        let val = nsBlock.substring(with: m.range(at: 2))
        assertPureEnglish(val, context: "\(exportName).en[\(key)]")
        result[key] = val
    }
    return result
}

func loadEnglishI18n(repoRoot: URL) throws -> EnglishI18nCatalog {
    let i18nURL = repoRoot.appendingPathComponent("packages/engine/src/i18n.ts")
    let source = try String(contentsOf: i18nURL, encoding: .utf8)
    let themes = extractEnDictionaryBlock(from: source, exportName: "SKIN_THEME_TRANSLATIONS")
    let skins = extractEnDictionaryBlock(from: source, exportName: "BUILTIN_SKIN_NAMES")
    precondition(themes.count >= 10, "Expected >=10 English theme translations, got \(themes.count)")
    precondition(skins.count >= 60, "Expected >=60 English skin translations, got \(skins.count)")
    return EnglishI18nCatalog(themeByRawKey: themes, skinNameById: skins)
}

// MARK: - Setup Paths

let args = CommandLine.arguments
let repoRoot = args.count > 1
    ? URL(fileURLWithPath: args[1], isDirectory: true)
    : URL(fileURLWithPath: FileManager.default.currentDirectoryPath, isDirectory: true)
let docsAssetsDir = repoRoot.appendingPathComponent("docs/assets", isDirectory: true)
try FileManager.default.createDirectory(at: docsAssetsDir, withIntermediateDirectories: true)

let i18n = try loadEnglishI18n(repoRoot: repoRoot)
let registryURL = repoRoot.appendingPathComponent("skins/registry.json")
let registry = try JSONDecoder().decode(RegistryRoot.self, from: try Data(contentsOf: registryURL))

// MARK: - Drawing Primitives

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

func drawRadialGlow(_ ctx: CGContext, center: CGPoint, radius: CGFloat, color: NSColor) {
    let clear = color.withAlphaComponent(0.0)
    let colors = [color.cgColor, clear.cgColor] as CFArray
    guard let grad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: [0, 1]) else { return }
    ctx.saveGState()
    ctx.drawRadialGradient(
        grad,
        startCenter: center,
        startRadius: 0,
        endCenter: center,
        endRadius: radius,
        options: []
    )
    ctx.restoreGState()
}

func drawDotGrid(width: Int, height: Int, step: Int = 36, alpha: CGFloat = 0.04) {
    NSColor(calibratedWhite: 1.0, alpha: alpha).setFill()
    for gx in stride(from: step, to: width, by: step) {
        for gy in stride(from: step, to: height, by: step) {
            NSBezierPath(ovalIn: NSRect(x: gx, y: gy, width: 2, height: 2)).fill()
        }
    }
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

@discardableResult
func drawText(_ str: String, x: CGFloat, y: CGFloat, font: NSFont, color: NSColor) -> NSSize {
    assertPureEnglish(str, context: "drawText")
    let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color]
    let ns = NSString(string: str)
    let sz = ns.size(withAttributes: attrs)
    ns.draw(at: NSPoint(x: x, y: y), withAttributes: attrs)
    return sz
}

@discardableResult
func drawFittedText(
    _ str: String,
    x: CGFloat,
    y: CGFloat,
    maxWidth: CGFloat,
    maxFontSize: CGFloat,
    minFontSize: CGFloat = 10.5,
    weight: NSFont.Weight,
    monospaced: Bool = false,
    color: NSColor
) -> NSSize {
    assertPureEnglish(str, context: "drawFittedText")
    var size = maxFontSize
    let ns = NSString(string: str)
    while size > minFontSize {
        let f = monospaced ? NSFont.monospacedSystemFont(ofSize: size, weight: weight) : NSFont.systemFont(ofSize: size, weight: weight)
        let w = ns.size(withAttributes: [.font: f]).width
        if w <= maxWidth { break }
        size -= 0.5
    }
    let finalFont = monospaced ? NSFont.monospacedSystemFont(ofSize: size, weight: weight) : NSFont.systemFont(ofSize: size, weight: weight)
    let attrs: [NSAttributedString.Key: Any] = [.font: finalFont, .foregroundColor: color]
    let sz = ns.size(withAttributes: attrs)
    ns.draw(at: NSPoint(x: x, y: y), withAttributes: attrs)
    return sz
}

func drawCenteredText(_ str: String, in rect: NSRect, font: NSFont, color: NSColor) {
    assertPureEnglish(str, context: "drawCenteredText")
    let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color]
    let ns = NSString(string: str)
    let sz = ns.size(withAttributes: attrs)
    ns.draw(at: NSPoint(x: rect.midX - sz.width / 2, y: rect.midY - sz.height / 2), withAttributes: attrs)
}

func drawFittedCenteredText(
    _ str: String,
    in rect: NSRect,
    maxFontSize: CGFloat,
    minFontSize: CGFloat = 10.0,
    weight: NSFont.Weight,
    monospaced: Bool = false,
    color: NSColor
) {
    assertPureEnglish(str, context: "drawFittedCenteredText")
    var size = maxFontSize
    let ns = NSString(string: str)
    while size > minFontSize {
        let f = monospaced ? NSFont.monospacedSystemFont(ofSize: size, weight: weight) : NSFont.systemFont(ofSize: size, weight: weight)
        if ns.size(withAttributes: [.font: f]).width <= rect.width { break }
        size -= 0.5
    }
    let finalFont = monospaced ? NSFont.monospacedSystemFont(ofSize: size, weight: weight) : NSFont.systemFont(ofSize: size, weight: weight)
    drawCenteredText(str, in: rect, font: finalFont, color: color)
}

@discardableResult
func drawPill(
    _ text: String,
    x: CGFloat,
    y: CGFloat,
    height: CGFloat,
    padX: CGFloat,
    fill: NSColor,
    stroke: NSColor,
    font: NSFont,
    textColor: NSColor
) -> CGFloat {
    assertPureEnglish(text, context: "drawPill")
    let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: textColor]
    let sz = NSString(string: text).size(withAttributes: attrs)
    let w = sz.width + padX * 2
    let rect = NSRect(x: x, y: y, width: w, height: height)
    drawRoundedBox(rect, radius: height / 2, fill: fill, stroke: stroke, lineWidth: 1)
    NSString(string: text).draw(at: NSPoint(x: rect.midX - sz.width / 2, y: rect.midY - sz.height / 2 + 0.5), withAttributes: attrs)
    return w
}

@discardableResult
func drawRightAlignedPill(
    _ text: String,
    maxX: CGFloat,
    y: CGFloat,
    height: CGFloat,
    padX: CGFloat,
    fill: NSColor,
    stroke: NSColor,
    font: NSFont,
    textColor: NSColor
) -> CGFloat {
    assertPureEnglish(text, context: "drawRightAlignedPill")
    let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: textColor]
    let sz = NSString(string: text).size(withAttributes: attrs)
    let w = sz.width + padX * 2
    return drawPill(text, x: maxX - w, y: y, height: height, padX: padX, fill: fill, stroke: stroke, font: font, textColor: textColor)
}

// MARK: - 2.5D & Offscreen True-3D Pet Rendering

func trimTransparentBounds(_ cgImage: CGImage, alphaThreshold: UInt8 = 6) -> CGImage {
    let w = cgImage.width
    let h = cgImage.height
    guard w > 0, h > 0 else { return cgImage }

    var pixels = [UInt8](repeating: 0, count: w * h * 4)
    guard let space = CGColorSpace(name: CGColorSpace.sRGB),
          let ctx = CGContext(
              data: &pixels,
              width: w,
              height: h,
              bitsPerComponent: 8,
              bytesPerRow: w * 4,
              space: space,
              bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
          ) else {
        return cgImage
    }
    ctx.draw(cgImage, in: CGRect(x: 0, y: 0, width: w, height: h))

    var minX = w, minY = h, maxX = -1, maxY = -1
    for y in 0..<h {
        let rowOffset = y * w * 4
        for x in 0..<w {
            let a = pixels[rowOffset + x * 4 + 3]
            if a > alphaThreshold {
                if x < minX { minX = x }
                if x > maxX { maxX = x }
                if y < minY { minY = y }
                if y > maxY { maxY = y }
            }
        }
    }
    guard maxX >= minX, maxY >= minY else { return cgImage }
    let pad = 6
    let cropX = max(0, minX - pad)
    let cropY = max(0, minY - pad)
    let cropW = min(w - cropX, (maxX - minX + 1) + pad * 2)
    let cropH = min(h - cropY, (maxY - minY + 1) + pad * 2)
    return cgImage.cropping(to: CGRect(x: cropX, y: cropY, width: cropW, height: cropH)) ?? cgImage
}

var cached3DRenders: [Procedural3DPetPreset: CGImage] = [:]

func renderTrue3DPet(_ preset: Procedural3DPetPreset, renderSize: Int = 560) -> CGImage {
    if let cached = cached3DRenders[preset] {
        return cached
    }
    // Verify PetScene3DView.renderThumbnail works and render posed, tone-mapped high-DPI SceneKit snapshot
    _ = PetScene3DView.renderThumbnail(kind: .procedural3D(preset), size: 360)

    let view = PetScene3DView(frame: NSRect(x: 0, y: 0, width: renderSize, height: renderSize))
    view.configureIfNeeded(skin: LoadedSkin(kind: .procedural3D(preset), modifiedAt: Date()))
    let clock: Double = (preset == .claySlime3D) ? 0.22 : 0.48
    view.applyPose(
        snapshot: ActiveOverlaySnapshot(state: .idle, isSleeping: false),
        pose: PetPose(yawRadY: -0.26, pitchRadX: 0.05),
        animClock: clock,
        visualSize: 118.0
    )

    guard let scene = view.scene, let camNode = view.pointOfView, let cam = camNode.camera else {
        fatalError("PetScene3DView missing scene or camera for \(preset.rawValue)")
    }
    camNode.position = SCNVector3(0.30, 0.08, 2.75)
    camNode.look(at: SCNVector3(0, -0.05, 0))
    cam.wantsHDR = true
    cam.wantsExposureAdaptation = false
    cam.exposureOffset = -0.32
    cam.contrast = 0.06
    cam.saturation = 1.08

    for child in scene.rootNode.childNodes {
        if let light = child.light {
            light.intensity *= 0.64
        }
    }

    let renderer = SCNRenderer(device: nil, options: nil)
    renderer.scene = scene
    renderer.pointOfView = camNode
    let img = renderer.snapshot(
        atTime: 0,
        with: NSSize(width: renderSize, height: renderSize),
        antialiasingMode: .multisampling4X
    )
    var rect = NSRect(origin: .zero, size: img.size)
    guard let raw = img.cgImage(forProposedRect: &rect, context: nil, hints: nil) else {
        fatalError("SceneKit SCNRenderer returned nil CGImage for \(preset.rawValue)")
    }
    let trimmed = trimTransparentBounds(raw)
    cached3DRenders[preset] = trimmed
    return trimmed
}

func drawCGImageAspectFit(_ cgImage: CGImage, in rect: NSRect, groundAlign: Bool = true) {
    let iw = CGFloat(cgImage.width)
    let ih = CGFloat(cgImage.height)
    guard iw > 0, ih > 0 else { return }
    let scale = min(rect.width / iw, rect.height / ih)
    let dw = iw * scale
    let dh = ih * scale
    let dy = groundAlign ? (rect.minY + (rect.height - dh) * 0.22) : (rect.midY - dh / 2)
    let dest = NSRect(x: rect.midX - dw / 2, y: dy, width: dw, height: dh)

    guard let ctx = NSGraphicsContext.current?.cgContext else { return }
    ctx.saveGState()
    ctx.interpolationQuality = .high
    ctx.draw(cgImage, in: dest)
    ctx.restoreGState()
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

// MARK: - UI Vector Icons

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
    p.curve(
        to: NSPoint(x: center.x - 5, y: center.y - 1),
        controlPoint1: NSPoint(x: center.x + 5, y: center.y + 7.5),
        controlPoint2: NSPoint(x: center.x - 5, y: center.y + 7.5)
    )
    p.close()
    color.setStroke()
    color.setFill()
    p.lineWidth = 1.8
    p.lineJoinStyle = .round
    p.stroke()
    NSBezierPath(ovalIn: NSRect(x: center.x - 1.8, y: center.y - 7.8, width: 3.6, height: 2.8)).fill()
}

// Pre-render all 6 flagship True-3D procedural rigs via real SceneKit SCNRenderer (>=360x360)
for preset in Procedural3DPetPreset.allCases {
    _ = renderTrue3DPet(preset, renderSize: 560)
}

// MARK: - Asset 1: Hero Showcase (1600 x 820)
do {
    let w = 1600, h = 820
    let data = makeBitmapContext(width: w, height: h) { ctx in
        let full = CGRect(x: 0, y: 0, width: w, height: h)
        fillGradient(
            ctx,
            rect: full,
            top: NSColor(calibratedRed: 0.045, green: 0.070, blue: 0.135, alpha: 1.0),
            bottom: NSColor(calibratedRed: 0.078, green: 0.112, blue: 0.200, alpha: 1.0)
        )
        drawRadialGlow(ctx, center: CGPoint(x: 280, y: 720), radius: 420, color: NSColor(calibratedRed: 0.20, green: 0.52, blue: 0.98, alpha: 0.14))
        drawRadialGlow(ctx, center: CGPoint(x: 1320, y: 680), radius: 380, color: NSColor(calibratedRed: 0.14, green: 0.80, blue: 0.62, alpha: 0.10))
        drawDotGrid(width: w, height: h, step: 36, alpha: 0.042)
        drawRoundedBox(NSRect(x: 1.5, y: 1.5, width: CGFloat(w) - 3, height: CGFloat(h) - 3), radius: 22, fill: .clear, stroke: NSColor(calibratedWhite: 1.0, alpha: 0.12), lineWidth: 1.5)

        let marginX: CGFloat = 68
        let logoURL = repoRoot.appendingPathComponent("plugin/assets/logo.png")
        var titleX = marginX
        if FileManager.default.fileExists(atPath: logoURL.path), let logoImg = NSImage(contentsOf: logoURL) {
            let logoBox = NSRect(x: marginX, y: 716, width: 60, height: 60)
            drawRoundedBox(logoBox, radius: 16, fill: NSColor(calibratedWhite: 1.0, alpha: 0.07), stroke: NSColor(calibratedWhite: 1.0, alpha: 0.16), lineWidth: 1)
            logoImg.draw(in: logoBox.insetBy(dx: 4, dy: 4), from: .zero, operation: .sourceOver, fraction: 1.0)
            titleX = marginX + 76
        }

        let titleSz = drawText("PetPet", x: titleX, y: 716, font: .systemFont(ofSize: 52, weight: .bold), color: .white)
        drawPill(
            "v0.2.0 · macOS & Windows · MIT + CC0-1.0",
            x: titleX + titleSz.width + 18,
            y: 731,
            height: 30,
            padX: 14,
            fill: NSColor(calibratedRed: 0.15, green: 0.38, blue: 0.78, alpha: 0.34),
            stroke: NSColor(calibratedRed: 0.38, green: 0.65, blue: 1.0, alpha: 0.52),
            font: .monospacedSystemFont(ofSize: 13, weight: .semibold),
            textColor: NSColor(calibratedRed: 0.80, green: 0.91, blue: 1.0, alpha: 1.0)
        )

        drawFittedText(
            "Native True-3D & 2.5D Desktop Companion for Antigravity — Floating Session Capsule & 60 Royalty-Free Pets",
            x: marginX,
            y: 672,
            maxWidth: CGFloat(w) - marginX * 2,
            maxFontSize: 19.5,
            weight: .medium,
            color: NSColor(calibratedRed: 0.77, green: 0.84, blue: 0.94, alpha: 1.0)
        )

        let chips = [
            "6 Procedural 3D Rigs (SceneKit & WPF)",
            "54 CC0-1.0 2.5D Skins",
            "Floating AGY Session Capsule",
            "1-Photo AI Pet Rescue",
            "macOS Universal & Windows x64",
        ]
        var chipX = marginX
        for chip in chips {
            let cw = drawPill(
                chip,
                x: chipX,
                y: 618,
                height: 32,
                padX: 14,
                fill: NSColor(calibratedWhite: 1.0, alpha: 0.075),
                stroke: NSColor(calibratedWhite: 1.0, alpha: 0.16),
                font: .systemFont(ofSize: 13, weight: .medium),
                textColor: NSColor(calibratedRed: 0.89, green: 0.93, blue: 0.99, alpha: 1.0)
            )
            chipX += cw + 11
        }

        let cardY: CGFloat = 46
        let cardH: CGFloat = 540
        let gap: CGFloat = 24
        let cardW = (CGFloat(w) - marginX * 2 - gap * 2) / 3.0
        let cardFill = NSColor(calibratedRed: 0.10, green: 0.14, blue: 0.24, alpha: 0.95)
        let cardStroke = NSColor(calibratedWhite: 1.0, alpha: 0.13)
        let ink = NSColor(calibratedRed: 0.11, green: 0.14, blue: 0.22, alpha: 1.0)
        let captionColor = NSColor(calibratedRed: 0.72, green: 0.80, blue: 0.91, alpha: 1.0)

        // Card 1: 01 · Compact Floating Dock (Voxel Geek Shiba 3D)
        let c1 = NSRect(x: marginX, y: cardY, width: cardW, height: cardH)
        drawRoundedBox(c1, radius: 22, fill: cardFill, stroke: cardStroke, lineWidth: 1.2)
        drawRadialGlow(ctx, center: CGPoint(x: c1.midX, y: c1.minY + 350), radius: 150, color: NSColor(calibratedRed: 0.98, green: 0.62, blue: 0.22, alpha: 0.16))
        drawPill(
            "01 · Compact Floating Dock",
            x: c1.minX + 22,
            y: c1.maxY - 48,
            height: 28,
            padX: 12,
            fill: NSColor(calibratedRed: 0.18, green: 0.56, blue: 0.95, alpha: 0.20),
            stroke: NSColor(calibratedRed: 0.36, green: 0.72, blue: 1.0, alpha: 0.38),
            font: .systemFont(ofSize: 12.5, weight: .semibold),
            textColor: NSColor(calibratedRed: 0.76, green: 0.90, blue: 1.0, alpha: 1.0)
        )
        drawRightAlignedPill(
            "3D Voxel Rig",
            maxX: c1.maxX - 22,
            y: c1.maxY - 46,
            height: 24,
            padX: 10,
            fill: NSColor(calibratedWhite: 1.0, alpha: 0.06),
            stroke: NSColor(calibratedWhite: 1.0, alpha: 0.14),
            font: .monospacedSystemFont(ofSize: 11, weight: .medium),
            textColor: NSColor(calibratedRed: 0.75, green: 0.83, blue: 0.95, alpha: 1.0)
        )

        NSColor(calibratedWhite: 0, alpha: 0.34).setFill()
        NSBezierPath(ovalIn: NSRect(x: c1.midX - 62, y: c1.minY + 234, width: 124, height: 18)).fill()
        drawCGImageAspectFit(
            renderTrue3DPet(.voxelShiba3D),
            in: NSRect(x: c1.midX - 112, y: c1.minY + 240, width: 224, height: 224)
        )

        let pill1 = NSRect(x: c1.midX - 114, y: c1.minY + 150, width: 228, height: 52)
        drawRoundedBox(pill1, radius: 26, fill: NSColor(calibratedWhite: 0.98, alpha: 0.98), stroke: NSColor(calibratedWhite: 0.82, alpha: 0.85), lineWidth: 1)
        NSColor(calibratedWhite: 0.84, alpha: 1.0).setFill()
        NSRect(x: pill1.minX + 76, y: pill1.minY + 12, width: 1, height: 28).fill()
        NSRect(x: pill1.minX + 152, y: pill1.minY + 12, width: 1, height: 28).fill()
        drawPencilSquareIcon(center: NSPoint(x: pill1.minX + 38, y: pill1.midY), color: ink)
        drawWaveformBars(center: NSPoint(x: pill1.minX + 114, y: pill1.midY), color: ink)
        drawBellIcon(center: NSPoint(x: pill1.minX + 190, y: pill1.midY), color: ink)
        let badge = NSRect(x: pill1.minX + 193, y: pill1.midY + 3, width: 19, height: 19)
        drawRoundedBox(badge, radius: 9.5, fill: NSColor(calibratedRed: 0.11, green: 0.76, blue: 0.38, alpha: 1.0))
        drawCenteredText("2", in: badge, font: .systemFont(ofSize: 11, weight: .bold), color: .white)

        drawFittedCenteredText(
            "New Chat   ·   Voice Dictation   ·   Bell Alerts (2)",
            in: NSRect(x: c1.minX + 20, y: c1.minY + 108, width: c1.width - 40, height: 22),
            maxFontSize: 12,
            weight: .medium,
            color: NSColor(calibratedRed: 0.58, green: 0.69, blue: 0.86, alpha: 1.0)
        )
        NSColor(calibratedWhite: 1.0, alpha: 0.08).setFill()
        NSRect(x: c1.minX + 24, y: c1.minY + 86, width: c1.width - 48, height: 1).fill()
        drawFittedCenteredText(
            "Click-through desktop overlay · Always on top across spaces",
            in: NSRect(x: c1.minX + 18, y: c1.minY + 30, width: c1.width - 36, height: 36),
            maxFontSize: 13.5,
            weight: .medium,
            color: captionColor
        )

        // Card 2: 02 · Context Composer & Follow-Ups (Clay Cloud Slime 3D)
        let c2 = NSRect(x: marginX + cardW + gap, y: cardY, width: cardW, height: cardH)
        drawRoundedBox(c2, radius: 22, fill: cardFill, stroke: cardStroke, lineWidth: 1.2)
        drawRadialGlow(ctx, center: CGPoint(x: c2.midX, y: c2.minY + 340), radius: 150, color: NSColor(calibratedRed: 0.18, green: 0.86, blue: 0.68, alpha: 0.16))
        drawPill(
            "02 · Context Composer & Follow-Ups",
            x: c2.minX + 22,
            y: c2.maxY - 48,
            height: 28,
            padX: 12,
            fill: NSColor(calibratedRed: 0.12, green: 0.72, blue: 0.55, alpha: 0.20),
            stroke: NSColor(calibratedRed: 0.28, green: 0.85, blue: 0.65, alpha: 0.38),
            font: .systemFont(ofSize: 12.5, weight: .semibold),
            textColor: NSColor(calibratedRed: 0.70, green: 0.96, blue: 0.85, alpha: 1.0)
        )
        drawRightAlignedPill(
            "Soft-Clay 3D",
            maxX: c2.maxX - 22,
            y: c2.maxY - 46,
            height: 24,
            padX: 10,
            fill: NSColor(calibratedWhite: 1.0, alpha: 0.06),
            stroke: NSColor(calibratedWhite: 1.0, alpha: 0.14),
            font: .monospacedSystemFont(ofSize: 11, weight: .medium),
            textColor: NSColor(calibratedRed: 0.75, green: 0.83, blue: 0.95, alpha: 1.0)
        )

        let ctxLabel = "@PetAnimator.swift · /plan"
        let ctxFont = NSFont.monospacedSystemFont(ofSize: 12.5, weight: .medium)
        let ctxW = NSString(string: ctxLabel).size(withAttributes: [.font: ctxFont]).width + 28
        drawPill(
            ctxLabel,
            x: c2.midX - ctxW / 2,
            y: c2.maxY - 94,
            height: 28,
            padX: 14,
            fill: NSColor(calibratedRed: 0.16, green: 0.35, blue: 0.74, alpha: 0.44),
            stroke: NSColor(calibratedRed: 0.42, green: 0.68, blue: 1.0, alpha: 0.52),
            font: ctxFont,
            textColor: NSColor(calibratedRed: 0.86, green: 0.93, blue: 1.0, alpha: 1.0)
        )

        NSColor(calibratedWhite: 0, alpha: 0.34).setFill()
        NSBezierPath(ovalIn: NSRect(x: c2.midX - 64, y: c2.minY + 234, width: 128, height: 18)).fill()
        drawCGImageAspectFit(
            renderTrue3DPet(.claySlime3D),
            in: NSRect(x: c2.midX - 104, y: c2.minY + 240, width: 208, height: 196)
        )

        let pill2 = NSRect(x: c2.minX + 22, y: c2.minY + 148, width: c2.width - 44, height: 54)
        drawRoundedBox(pill2, radius: 27, fill: NSColor(calibratedWhite: 0.98, alpha: 0.98), stroke: NSColor(calibratedWhite: 0.82, alpha: 0.85), lineWidth: 1)
        let plusCircle = NSRect(x: pill2.minX + 10, y: pill2.minY + 10, width: 34, height: 34)
        drawRoundedBox(plusCircle, radius: 17, fill: NSColor(calibratedRed: 0.15, green: 0.45, blue: 0.95, alpha: 0.15))
        drawCenteredText("+", in: plusCircle, font: .systemFont(ofSize: 20, weight: .semibold), color: NSColor(calibratedRed: 0.12, green: 0.42, blue: 0.92, alpha: 1.0))
        drawFittedText(
            "Send a follow-up to the active AGY session...",
            x: pill2.minX + 52,
            y: pill2.midY - 8,
            maxWidth: pill2.width - 104,
            maxFontSize: 13.5,
            weight: .regular,
            color: NSColor(calibratedWhite: 0.34, alpha: 1.0)
        )
        let sendCircle = NSRect(x: pill2.maxX - 44, y: pill2.minY + 10, width: 34, height: 34)
        drawRoundedBox(sendCircle, radius: 17, fill: NSColor(calibratedRed: 0.15, green: 0.45, blue: 0.95, alpha: 1.0))
        drawCenteredText("↑", in: sendCircle, font: .systemFont(ofSize: 17, weight: .bold), color: .white)

        drawFittedCenteredText(
            "Workspace Files   ·   Slash Commands   ·   Active Session RPC",
            in: NSRect(x: c2.minX + 20, y: c2.minY + 108, width: c2.width - 40, height: 22),
            maxFontSize: 12,
            weight: .medium,
            color: NSColor(calibratedRed: 0.58, green: 0.69, blue: 0.86, alpha: 1.0)
        )
        NSColor(calibratedWhite: 1.0, alpha: 0.08).setFill()
        NSRect(x: c2.minX + 24, y: c2.minY + 86, width: c2.width - 48, height: 1).fill()
        drawFittedCenteredText(
            "Live @file & /command autocomplete · Mid-run steering",
            in: NSRect(x: c2.minX + 18, y: c2.minY + 30, width: c2.width - 36, height: 36),
            maxFontSize: 13.5,
            weight: .medium,
            color: captionColor
        )

        // Card 3: 03 · Result Pager & Species Motion (Voxel Jade Dragon 3D)
        let c3 = NSRect(x: marginX + (cardW + gap) * 2, y: cardY, width: cardW, height: cardH)
        drawRoundedBox(c3, radius: 22, fill: cardFill, stroke: cardStroke, lineWidth: 1.2)
        drawRadialGlow(ctx, center: CGPoint(x: c3.midX, y: c3.minY + 382), radius: 145, color: NSColor(calibratedRed: 0.62, green: 0.44, blue: 0.98, alpha: 0.16))
        drawPill(
            "03 · Result Pager & Species Motion",
            x: c3.minX + 22,
            y: c3.maxY - 48,
            height: 28,
            padX: 12,
            fill: NSColor(calibratedRed: 0.76, green: 0.46, blue: 0.96, alpha: 0.20),
            stroke: NSColor(calibratedRed: 0.85, green: 0.60, blue: 1.0, alpha: 0.38),
            font: .systemFont(ofSize: 12.5, weight: .semibold),
            textColor: NSColor(calibratedRed: 0.92, green: 0.80, blue: 1.0, alpha: 1.0)
        )
        drawRightAlignedPill(
            "3D Voxel Rig",
            maxX: c3.maxX - 22,
            y: c3.maxY - 46,
            height: 24,
            padX: 10,
            fill: NSColor(calibratedWhite: 1.0, alpha: 0.06),
            stroke: NSColor(calibratedWhite: 1.0, alpha: 0.14),
            font: .monospacedSystemFont(ofSize: 11, weight: .medium),
            textColor: NSColor(calibratedRed: 0.75, green: 0.83, blue: 0.95, alpha: 1.0)
        )

        NSColor(calibratedWhite: 0, alpha: 0.34).setFill()
        NSBezierPath(ovalIn: NSRect(x: c3.midX - 58, y: c3.minY + 278, width: 116, height: 16)).fill()
        drawCGImageAspectFit(
            renderTrue3DPet(.voxelDragon3D),
            in: NSRect(x: c3.midX - 98, y: c3.minY + 284, width: 196, height: 196)
        )

        let resCard = NSRect(x: c3.minX + 22, y: c3.minY + 110, width: c3.width - 44, height: 152)
        drawRoundedBox(resCard, radius: 18, fill: NSColor(calibratedWhite: 0.98, alpha: 0.98), stroke: NSColor(calibratedWhite: 0.84, alpha: 0.85), lineWidth: 1)
        let okDot = NSRect(x: resCard.minX + 16, y: resCard.maxY - 36, width: 20, height: 20)
        drawRoundedBox(okDot, radius: 10, fill: NSColor(calibratedRed: 0.08, green: 0.74, blue: 0.40, alpha: 1.0))
        drawCenteredText("✓", in: okDot, font: .systemFont(ofSize: 12, weight: .bold), color: .white)
        drawFittedText(
            "Built macOS & Windows release bundles",
            x: resCard.minX + 44,
            y: resCard.maxY - 34,
            maxWidth: resCard.width - 60,
            maxFontSize: 14,
            weight: .semibold,
            color: ink
        )
        drawFittedText(
            "All 18 unit tests and 54 CC0-1.0 skin checks passed.",
            x: resCard.minX + 16,
            y: resCard.maxY - 68,
            maxWidth: resCard.width - 32,
            maxFontSize: 12.5,
            weight: .regular,
            color: NSColor(calibratedWhite: 0.30, alpha: 1.0)
        )
        drawFittedText(
            "Jump back into Antigravity or browse earlier completions.",
            x: resCard.minX + 16,
            y: resCard.maxY - 90,
            maxWidth: resCard.width - 32,
            maxFontSize: 12,
            weight: .regular,
            color: NSColor(calibratedWhite: 0.46, alpha: 1.0)
        )
        NSColor(calibratedWhite: 0.88, alpha: 1.0).setFill()
        NSRect(x: resCard.minX + 16, y: resCard.minY + 44, width: resCard.width - 32, height: 1).fill()
        drawText("<  1 / 4  >", x: resCard.minX + 16, y: resCard.minY + 14, font: .monospacedSystemFont(ofSize: 12, weight: .semibold), color: NSColor(calibratedWhite: 0.42, alpha: 1.0))
        drawRightAlignedPill(
            "Open in AGY",
            maxX: resCard.maxX - 16,
            y: resCard.minY + 10,
            height: 26,
            padX: 12,
            fill: NSColor(calibratedRed: 0.91, green: 0.94, blue: 0.99, alpha: 1.0),
            stroke: NSColor(calibratedRed: 0.74, green: 0.82, blue: 0.96, alpha: 1.0),
            font: .systemFont(ofSize: 11.5, weight: .semibold),
            textColor: NSColor(calibratedRed: 0.13, green: 0.34, blue: 0.76, alpha: 1.0)
        )

        NSColor(calibratedWhite: 1.0, alpha: 0.08).setFill()
        NSRect(x: c3.minX + 24, y: c3.minY + 86, width: c3.width - 48, height: 1).fill()
        drawFittedCenteredText(
            "Multi-result history pager · Click-outside auto-collapse",
            in: NSRect(x: c3.minX + 18, y: c3.minY + 30, width: c3.width - 36, height: 36),
            maxFontSize: 13.5,
            weight: .medium,
            color: captionColor
        )
    }
    try data?.write(to: docsAssetsDir.appendingPathComponent("hero-showcase.png"))
}

// MARK: - Asset 2: Native True-3D Collection Contact Sheet (1600 x 680)
do {
    struct ThreeDCardSpec {
        let preset: Procedural3DPetPreset
        let title: String
        let materialBadge: String
        let isVoxel: Bool
        let joints: String
        let detail: String
        let accent: NSColor
    }

    let cards: [ThreeDCardSpec] = [
        ThreeDCardSpec(
            preset: .voxelShiba3D,
            title: "Voxel Geek Shiba",
            materialBadge: "Articulated Voxel",
            isVoxel: true,
            joints: "Head / Ears / Tail",
            detail: "Agile trot cadence & red bandana",
            accent: NSColor(calibratedRed: 0.98, green: 0.64, blue: 0.22, alpha: 1.0)
        ),
        ThreeDCardSpec(
            preset: .claySlime3D,
            title: "Soft-Clay Cloud Slime",
            materialBadge: "Soft-Clay PBR",
            isVoxel: false,
            joints: "Orbiting Star & Bounce",
            detail: "Cloud puff crown & jelly squash",
            accent: NSColor(calibratedRed: 0.22, green: 0.86, blue: 0.68, alpha: 1.0)
        ),
        ThreeDCardSpec(
            preset: .clayCapy3D,
            title: "Soft-Clay Zen Capybara",
            materialBadge: "Soft-Clay PBR",
            isVoxel: false,
            joints: "Breathing Tangerine",
            detail: "Calm loaf posture & yuzu leaf",
            accent: NSColor(calibratedRed: 0.96, green: 0.62, blue: 0.28, alpha: 1.0)
        ),
        ThreeDCardSpec(
            preset: .voxelCat3D,
            title: "Voxel Terminal Cat",
            materialBadge: "Articulated Voxel",
            isVoxel: true,
            joints: "Emerald Eyes & Tail",
            detail: "Chest terminal badge & ear twitch",
            accent: NSColor(calibratedRed: 0.28, green: 0.80, blue: 0.98, alpha: 1.0)
        ),
        ThreeDCardSpec(
            preset: .clayBunny3D,
            title: "Soft-Clay Mochi Bunny",
            materialBadge: "Soft-Clay PBR",
            isVoxel: false,
            joints: "Floppy Ears & Carrot",
            detail: "Rose-blush cheeks & cotton tail",
            accent: NSColor(calibratedRed: 0.98, green: 0.56, blue: 0.72, alpha: 1.0)
        ),
        ThreeDCardSpec(
            preset: .voxelDragon3D,
            title: "Voxel Jade Dragon",
            materialBadge: "Articulated Voxel",
            isVoxel: true,
            joints: "Flapping Wings",
            detail: "Golden horns & floating orbit",
            accent: NSColor(calibratedRed: 0.22, green: 0.86, blue: 0.56, alpha: 1.0)
        ),
    ]

    let w = 1600, h = 680
    let data = makeBitmapContext(width: w, height: h) { ctx in
        let full = CGRect(x: 0, y: 0, width: w, height: h)
        fillGradient(
            ctx,
            rect: full,
            top: NSColor(calibratedRed: 0.048, green: 0.072, blue: 0.138, alpha: 1.0),
            bottom: NSColor(calibratedRed: 0.078, green: 0.112, blue: 0.196, alpha: 1.0)
        )
        drawRadialGlow(ctx, center: CGPoint(x: 800, y: 580), radius: 520, color: NSColor(calibratedRed: 0.24, green: 0.56, blue: 0.98, alpha: 0.11))
        drawDotGrid(width: w, height: h, step: 36, alpha: 0.038)
        drawRoundedBox(NSRect(x: 1.5, y: 1.5, width: CGFloat(w) - 3, height: CGFloat(h) - 3), radius: 22, fill: .clear, stroke: NSColor(calibratedWhite: 1.0, alpha: 0.12), lineWidth: 1.5)

        let marginX: CGFloat = 56
        let headerSz = drawText(
            "6 Native Procedural True-3D Rigs",
            x: marginX,
            y: 614,
            font: .systemFont(ofSize: 33, weight: .bold),
            color: .white
        )
        drawPill(
            "Real-Time 3-Point Studio Lighting · CC0-1.0",
            x: marginX + headerSz.width + 18,
            y: 620,
            height: 28,
            padX: 13,
            fill: NSColor(calibratedRed: 0.15, green: 0.42, blue: 0.82, alpha: 0.30),
            stroke: NSColor(calibratedRed: 0.38, green: 0.68, blue: 1.0, alpha: 0.48),
            font: .monospacedSystemFont(ofSize: 12, weight: .semibold),
            textColor: NSColor(calibratedRed: 0.80, green: 0.91, blue: 1.0, alpha: 1.0)
        )
        drawFittedText(
            "Procedural PBR meshes with independent head, ear, tail, paw, and wing joints — rendered natively without external game engines",
            x: marginX,
            y: 582,
            maxWidth: CGFloat(w) - marginX * 2,
            maxFontSize: 16,
            weight: .medium,
            color: NSColor(calibratedRed: 0.73, green: 0.80, blue: 0.92, alpha: 1.0)
        )

        let cols = 3
        let gapX: CGFloat = 20
        let gapY: CGFloat = 18
        let cardW = (CGFloat(w) - marginX * 2 - gapX * CGFloat(cols - 1)) / CGFloat(cols)
        let cardH: CGFloat = 230
        let topRowY: CGFloat = 332

        for (idx, spec) in cards.enumerated() {
            let col = idx % cols
            let row = idx / cols
            let cx = marginX + CGFloat(col) * (cardW + gapX)
            let cy = topRowY - CGFloat(row) * (cardH + gapY)
            let cardRect = NSRect(x: cx, y: cy, width: cardW, height: cardH)

            drawRoundedBox(
                cardRect,
                radius: 20,
                fill: NSColor(calibratedRed: 0.10, green: 0.14, blue: 0.24, alpha: 0.95),
                stroke: spec.accent.withAlphaComponent(0.30),
                lineWidth: 1.2
            )

            // Left 3D stage pedestal
            let stageRect = NSRect(x: cardRect.minX + 14, y: cardRect.minY + 14, width: 202, height: 202)
            drawRoundedBox(
                stageRect,
                radius: 16,
                fill: NSColor(calibratedRed: 0.068, green: 0.096, blue: 0.172, alpha: 0.95),
                stroke: NSColor(calibratedWhite: 1.0, alpha: 0.08),
                lineWidth: 1
            )
            drawRadialGlow(ctx, center: CGPoint(x: stageRect.midX, y: stageRect.midY + 6), radius: 96, color: spec.accent.withAlphaComponent(0.22))
            NSColor(calibratedWhite: 0, alpha: 0.36).setFill()
            NSBezierPath(ovalIn: NSRect(x: stageRect.midX - 52, y: stageRect.minY + 18, width: 104, height: 15)).fill()

            let cgPet = renderTrue3DPet(spec.preset, renderSize: 560)
            drawCGImageAspectFit(cgPet, in: stageRect.insetBy(dx: 14, dy: 16))

            // Right metadata column
            let metaX = stageRect.maxX + 16
            let metaW = cardRect.maxX - 16 - metaX

            let badgeFill = spec.isVoxel
                ? NSColor(calibratedRed: 0.16, green: 0.48, blue: 0.92, alpha: 0.22)
                : NSColor(calibratedRed: 0.92, green: 0.48, blue: 0.68, alpha: 0.22)
            let badgeStroke = spec.isVoxel
                ? NSColor(calibratedRed: 0.38, green: 0.72, blue: 1.0, alpha: 0.45)
                : NSColor(calibratedRed: 0.98, green: 0.64, blue: 0.80, alpha: 0.45)
            let badgeText = spec.isVoxel
                ? NSColor(calibratedRed: 0.78, green: 0.90, blue: 1.0, alpha: 1.0)
                : NSColor(calibratedRed: 1.0, green: 0.84, blue: 0.91, alpha: 1.0)

            drawPill(
                spec.materialBadge,
                x: metaX,
                y: cardRect.maxY - 46,
                height: 24,
                padX: 10,
                fill: badgeFill,
                stroke: badgeStroke,
                font: .systemFont(ofSize: 11.5, weight: .semibold),
                textColor: badgeText
            )

            drawFittedText(
                spec.title,
                x: metaX,
                y: cardRect.maxY - 82,
                maxWidth: metaW,
                maxFontSize: 18,
                weight: .bold,
                color: .white
            )
            drawFittedText(
                spec.preset.rawValue,
                x: metaX,
                y: cardRect.maxY - 105,
                maxWidth: metaW,
                maxFontSize: 12,
                weight: .medium,
                monospaced: true,
                color: NSColor(calibratedRed: 0.58, green: 0.70, blue: 0.88, alpha: 1.0)
            )
            drawFittedText(
                spec.detail,
                x: metaX,
                y: cardRect.maxY - 134,
                maxWidth: metaW,
                maxFontSize: 12.5,
                weight: .regular,
                color: NSColor(calibratedRed: 0.74, green: 0.81, blue: 0.92, alpha: 1.0)
            )

            // Joint Callout Box
            let jointBox = NSRect(x: metaX, y: cardRect.minY + 16, width: metaW, height: 52)
            drawRoundedBox(
                jointBox,
                radius: 11,
                fill: NSColor(calibratedWhite: 1.0, alpha: 0.055),
                stroke: spec.accent.withAlphaComponent(0.28),
                lineWidth: 1
            )
            drawText(
                "ARTICULATED RIG",
                x: jointBox.minX + 11,
                y: jointBox.maxY - 19,
                font: .monospacedSystemFont(ofSize: 9.5, weight: .bold),
                color: spec.accent.withAlphaComponent(0.95)
            )
            drawFittedText(
                spec.joints,
                x: jointBox.minX + 11,
                y: jointBox.minY + 8,
                maxWidth: jointBox.width - 22,
                maxFontSize: 13,
                weight: .semibold,
                color: NSColor(calibratedRed: 0.92, green: 0.95, blue: 1.0, alpha: 1.0)
            )
        }

        // Footer bar
        let footerRect = NSRect(x: marginX, y: 20, width: CGFloat(w) - marginX * 2, height: 44)
        drawRoundedBox(
            footerRect,
            radius: 14,
            fill: NSColor(calibratedWhite: 1.0, alpha: 0.055),
            stroke: NSColor(calibratedWhite: 1.0, alpha: 0.12),
            lineWidth: 1
        )
        drawFittedCenteredText(
            "macOS SceneKit + Windows .NET 8 WPF Viewport3D   ·   Drop-in .usdz / .scn / .obj local model support",
            in: footerRect.insetBy(dx: 20, dy: 4),
            maxFontSize: 14,
            weight: .semibold,
            color: NSColor(calibratedRed: 0.84, green: 0.90, blue: 0.98, alpha: 1.0)
        )
    }
    try data?.write(to: docsAssetsDir.appendingPathComponent("three-d-showcase.png"))
}

// MARK: - Asset 3: 54 CC0-1.0 2.5D Skins Gallery (1600 x 2140)
do {
    let skins = registry.skins
    var groupOrder: [String] = []
    var groups: [String: [RegistrySkin]] = [:]
    for s in skins {
        let rawTheme = s.theme ?? ""
        let enTheme = i18n.themeByRawKey[rawTheme] ?? "Featured Skins"
        assertPureEnglish(enTheme, context: "skins-gallery.theme")
        if groups[enTheme] == nil {
            groupOrder.append(enTheme)
            groups[enTheme] = []
        }
        groups[enTheme]?.append(s)
    }

    let w = 1600
    let h = 2140
    let headerArea: CGFloat = 148
    let rowBandH: CGFloat = 216

    let styleMetaByEnglishTheme: [String: (String, NSColor)] = [
        "Elemental Pixel Mons": ("16-bit SNES & GBA Pixel Mascots · Crisp Nearest-Neighbor", NSColor(calibratedRed: 0.35, green: 0.68, blue: 1.0, alpha: 1.0)),
        "Cozy Storybook": ("Warm Picture-Book Gouache Critters · Soft Hand-Painted Brushwork", NSColor(calibratedRed: 0.98, green: 0.68, blue: 0.32, alpha: 1.0)),
        "Designer Toy 3D": ("Collectible Matte Vinyl Figurines · Studio Rim Lighting", NSColor(calibratedRed: 0.95, green: 0.48, blue: 0.72, alpha: 1.0)),
        "Cyber Geek Buddies": ("Neon Cel-Shaded Developer Companions · Terminal & Hardware", NSColor(calibratedRed: 0.25, green: 0.88, blue: 0.86, alpha: 1.0)),
        "Sweet Treats": ("Die-Cut Kawaii Cafe & Dessert Stickers · Glossy Outlines", NSColor(calibratedRed: 1.0, green: 0.78, blue: 0.26, alpha: 1.0)),
        "Anime Fantasy": ("Cel-Shaded Magical Familiars · Luminous Pastel Accents", NSColor(calibratedRed: 0.76, green: 0.56, blue: 1.0, alpha: 1.0)),
        "Eastern Mythic Beasts": ("Auspicious Jade, Vermilion & Cloud-Motif Guardians", NSColor(calibratedRed: 0.96, green: 0.40, blue: 0.36, alpha: 1.0)),
        "Retro Arcade Pixel": ("Chunky Handheld & 8/16-bit Dungeon Pixel Critters", NSColor(calibratedRed: 0.36, green: 0.86, blue: 0.52, alpha: 1.0)),
        "Felted & Knitted Plush": ("Handmade Needle-Felted Wool & Crochet Amigurumi", NSColor(calibratedRed: 0.94, green: 0.64, blue: 0.54, alpha: 1.0)),
    ]

    let data = makeBitmapContext(width: w, height: h) { ctx in
        let full = CGRect(x: 0, y: 0, width: w, height: h)
        fillGradient(
            ctx,
            rect: full,
            top: NSColor(calibratedRed: 0.048, green: 0.072, blue: 0.132, alpha: 1.0),
            bottom: NSColor(calibratedRed: 0.078, green: 0.108, blue: 0.186, alpha: 1.0)
        )
        drawDotGrid(width: w, height: h, step: 40, alpha: 0.03)
        drawRoundedBox(NSRect(x: 1.5, y: 1.5, width: CGFloat(w) - 3, height: CGFloat(h) - 3), radius: 22, fill: .clear, stroke: NSColor(calibratedWhite: 1.0, alpha: 0.11), lineWidth: 1.5)

        let marginX: CGFloat = 56
        drawText(
            "54 Built-in CC0-1.0 2.5D Skins Across 9 Art Directions",
            x: marginX,
            y: CGFloat(h) - 68,
            font: .systemFont(ofSize: 33, weight: .bold),
            color: .white
        )
        drawRightAlignedPill(
            "CC0-1.0 Public Domain · Zero Attribution Required",
            maxX: CGFloat(w) - marginX,
            y: CGFloat(h) - 64,
            height: 28,
            padX: 13,
            fill: NSColor(calibratedRed: 0.14, green: 0.44, blue: 0.78, alpha: 0.28),
            stroke: NSColor(calibratedRed: 0.38, green: 0.68, blue: 1.0, alpha: 0.45),
            font: .monospacedSystemFont(ofSize: 12, weight: .semibold),
            textColor: NSColor(calibratedRed: 0.80, green: 0.91, blue: 1.0, alpha: 1.0)
        )
        drawFittedText(
            "Every built-in sprite ships with crisp pixel or smooth 2.5D depth tilt, 6 species locomotion profiles, and 10 cursor-reactive archetypes",
            x: marginX,
            y: CGFloat(h) - 104,
            maxWidth: CGFloat(w) - marginX * 2,
            maxFontSize: 16,
            weight: .medium,
            color: NSColor(calibratedRed: 0.72, green: 0.79, blue: 0.91, alpha: 1.0)
        )

        let gapX: CGFloat = 18
        let cols = 6
        let cardW = (CGFloat(w) - marginX * 2 - CGFloat(cols - 1) * gapX) / CGFloat(cols)
        let cardH: CGFloat = 166

        for (rowIdx, enTheme) in groupOrder.enumerated() {
            let bandTopY = CGFloat(h) - headerArea - CGFloat(rowIdx) * rowBandH
            let accent = styleMetaByEnglishTheme[enTheme]?.1 ?? NSColor(calibratedRed: 0.4, green: 0.7, blue: 1.0, alpha: 1.0)
            let subtitle = styleMetaByEnglishTheme[enTheme]?.0 ?? "Royalty-Free Built-in Theme"

            let dotRect = NSRect(x: marginX, y: bandTopY - 22, width: 10, height: 10)
            drawRoundedBox(dotRect, radius: 5, fill: accent)
            let titleSz = drawText(
                enTheme,
                x: marginX + 18,
                y: bandTopY - 26,
                font: .systemFont(ofSize: 17.5, weight: .bold),
                color: .white
            )
            drawText(
                subtitle,
                x: marginX + 18 + titleSz.width + 16,
                y: bandTopY - 25,
                font: .systemFont(ofSize: 13.5, weight: .medium),
                color: NSColor(calibratedRed: 0.62, green: 0.72, blue: 0.88, alpha: 1.0)
            )

            let items = groups[enTheme] ?? []
            let cardY = bandTopY - 38 - cardH
            for (colIdx, skin) in items.prefix(cols).enumerated() {
                let x = marginX + CGFloat(colIdx) * (cardW + gapX)
                let cardRect = NSRect(x: x, y: cardY, width: cardW, height: cardH)
                drawRoundedBox(
                    cardRect,
                    radius: 15,
                    fill: NSColor(calibratedRed: 0.105, green: 0.145, blue: 0.238, alpha: 0.94),
                    stroke: accent.withAlphaComponent(0.25),
                    lineWidth: 1.0
                )

                let isPixel = (skin.renderMode ?? "smooth") == "pixel"
                drawRightAlignedPill(
                    isPixel ? "PIXEL" : "2.5D",
                    maxX: cardRect.maxX - 9,
                    y: cardRect.maxY - 25,
                    height: 17,
                    padX: 6,
                    fill: NSColor(calibratedWhite: 1.0, alpha: 0.055),
                    stroke: NSColor(calibratedWhite: 1.0, alpha: 0.12),
                    font: .monospacedSystemFont(ofSize: 9.5, weight: .semibold),
                    textColor: NSColor(calibratedRed: 0.72, green: 0.81, blue: 0.94, alpha: 1.0)
                )

                let spriteRect = NSRect(x: cardRect.midX - 48, y: cardRect.minY + 52, width: 96, height: 96)
                if let url = resolveSkinPreviewURL(skin) {
                    drawSkinFile(url, in: spriteRect, pixelCrisp: isPixel)
                }

                guard let englishName = i18n.skinNameById[skin.id] else {
                    fatalError("Missing English skin name in packages/engine/src/i18n.ts for \(skin.id)")
                }
                drawFittedCenteredText(
                    englishName,
                    in: NSRect(x: cardRect.minX + 8, y: cardRect.minY + 25, width: cardRect.width - 16, height: 22),
                    maxFontSize: 14,
                    minFontSize: 11,
                    weight: .semibold,
                    color: .white
                )
                drawFittedCenteredText(
                    skin.id,
                    in: NSRect(x: cardRect.minX + 8, y: cardRect.minY + 7, width: cardRect.width - 16, height: 16),
                    maxFontSize: 10.5,
                    minFontSize: 9.5,
                    weight: .regular,
                    monospaced: true,
                    color: NSColor(calibratedRed: 0.56, green: 0.66, blue: 0.82, alpha: 1.0)
                )
            }
        }
    }
    try data?.write(to: docsAssetsDir.appendingPathComponent("skins-gallery.png"))
}

// MARK: - Asset 4: PetPet Studio & hatch-pet Pipeline (1600 x 580)
do {
    let w = 1600, h = 580
    let data = makeBitmapContext(width: w, height: h) { ctx in
        let full = CGRect(x: 0, y: 0, width: w, height: h)
        fillGradient(
            ctx,
            rect: full,
            top: NSColor(calibratedRed: 0.048, green: 0.074, blue: 0.138, alpha: 1.0),
            bottom: NSColor(calibratedRed: 0.082, green: 0.114, blue: 0.198, alpha: 1.0)
        )
        drawRadialGlow(ctx, center: CGPoint(x: 800, y: 500), radius: 480, color: NSColor(calibratedRed: 0.22, green: 0.60, blue: 0.96, alpha: 0.10))
        drawDotGrid(width: w, height: h, step: 36, alpha: 0.038)
        drawRoundedBox(NSRect(x: 1.5, y: 1.5, width: CGFloat(w) - 3, height: CGFloat(h) - 3), radius: 22, fill: .clear, stroke: NSColor(calibratedWhite: 1.0, alpha: 0.12), lineWidth: 1.5)

        let marginX: CGFloat = 56
        drawFittedText(
            "PetPet Studio & hatch-pet — Turn Any Pet Photo or Prompt into a Live Companion in 30s",
            x: marginX,
            y: 506,
            maxWidth: CGFloat(w) - marginX * 2,
            maxFontSize: 28.5,
            weight: .bold,
            color: .white
        )
        drawFittedText(
            "Local Vision AI foreground cutout, die-cut sticker borders, 8x11 OpenPets v2 sprite baking, and instant loopback hot-swap",
            x: marginX,
            y: 472,
            maxWidth: CGFloat(w) - marginX * 2,
            maxFontSize: 16.5,
            weight: .medium,
            color: NSColor(calibratedRed: 0.72, green: 0.79, blue: 0.91, alpha: 1.0)
        )

        let pY: CGFloat = 44
        let pH: CGFloat = 402
        let p1 = NSRect(x: 56, y: pY, width: 410, height: pH)
        let p2 = NSRect(x: 506, y: pY, width: 588, height: pH)
        let p3 = NSRect(x: 1134, y: pY, width: 410, height: pH)

        drawCenteredText("→", in: NSRect(x: p1.maxX, y: pY, width: p2.minX - p1.maxX, height: pH), font: .systemFont(ofSize: 30, weight: .bold), color: NSColor(calibratedRed: 0.45, green: 0.70, blue: 1.0, alpha: 0.9))
        drawCenteredText("→", in: NSRect(x: p2.maxX, y: pY, width: p3.minX - p2.maxX, height: pH), font: .systemFont(ofSize: 30, weight: .bold), color: NSColor(calibratedRed: 0.45, green: 0.70, blue: 1.0, alpha: 0.9))

        let panelFill = NSColor(calibratedRed: 0.105, green: 0.145, blue: 0.245, alpha: 0.95)
        let panelStroke = NSColor(calibratedWhite: 1.0, alpha: 0.13)

        // Panel 1: STEP 1 · Photo or Prompt Input
        drawRoundedBox(p1, radius: 20, fill: panelFill, stroke: panelStroke, lineWidth: 1.2)
        drawText(
            "STEP 1 · Photo or Prompt Input",
            x: p1.minX + 22,
            y: p1.maxY - 42,
            font: .systemFont(ofSize: 16.5, weight: .bold),
            color: NSColor(calibratedRed: 0.68, green: 0.86, blue: 1.0, alpha: 1.0)
        )

        let inputRows: [(String, String)] = [
            ("1-Sentence hatch-pet Prompt", "Generates 2-head chibi or 16-bit pixel companions"),
            ("Low-Light Real Pet Photo Rescue", "Preserves coat markings & pose from dim phone photos"),
            ("Vision AI Foreground Cutout", "Subject isolation with crisp die-cut sticker outline"),
            ("Feature-Preserving Pixelation", "Tunable pixel grid that keeps eyes & silhouette sharp"),
        ]
        for (idx, item) in inputRows.enumerated() {
            let rowRect = NSRect(x: p1.minX + 20, y: p1.maxY - 124 - CGFloat(idx) * 79, width: p1.width - 40, height: 67)
            drawRoundedBox(rowRect, radius: 12, fill: NSColor(calibratedWhite: 1.0, alpha: 0.055), stroke: NSColor(calibratedWhite: 1.0, alpha: 0.09))
            drawFittedText(item.0, x: rowRect.minX + 14, y: rowRect.maxY - 26, maxWidth: rowRect.width - 28, maxFontSize: 14, weight: .semibold, color: .white)
            drawFittedText(item.1, x: rowRect.minX + 14, y: rowRect.minY + 12, maxWidth: rowRect.width - 28, maxFontSize: 12.2, weight: .regular, color: NSColor(calibratedRed: 0.68, green: 0.77, blue: 0.89, alpha: 1.0))
        }

        // Panel 2: STEP 2 · 5 Art Presets & 8x11 Sprite Sheet
        drawRoundedBox(p2, radius: 20, fill: panelFill, stroke: panelStroke, lineWidth: 1.2)
        drawText(
            "STEP 2 · 5 Art Presets & 8x11 Sprite Sheet",
            x: p2.minX + 22,
            y: p2.maxY - 42,
            font: .systemFont(ofSize: 16.5, weight: .bold),
            color: NSColor(calibratedRed: 0.68, green: 0.95, blue: 0.82, alpha: 1.0)
        )

        let featured: [(String, String, Bool)] = [
            ("ember-sprite", "16-bit Pixel", true),
            ("capy-zen", "Storybook", false),
            ("astro-bear", "Vinyl 3D", false),
            ("boba-duck", "Food Sticker", false),
            ("wool-lamb", "Felted Plush", false),
        ]
        let slotGap: CGFloat = 10
        let slotW = (p2.width - 44 - slotGap * 4) / 5.0
        for (idx, st) in featured.enumerated() {
            let sx = p2.minX + 22 + CGFloat(idx) * (slotW + slotGap)
            let sRect = NSRect(x: sx, y: p2.minY + 142, width: slotW, height: 192)
            drawRoundedBox(sRect, radius: 14, fill: NSColor(calibratedWhite: 1.0, alpha: 0.06), stroke: NSColor(calibratedWhite: 1.0, alpha: 0.11))
            drawSkinId(st.0, in: NSRect(x: sRect.minX + 8, y: sRect.minY + 52, width: slotW - 16, height: slotW - 12), pixelCrisp: st.2)
            drawFittedCenteredText(
                st.1,
                in: NSRect(x: sRect.minX + 4, y: sRect.minY + 14, width: slotW - 8, height: 22),
                maxFontSize: 12,
                weight: .semibold,
                color: NSColor(calibratedRed: 0.88, green: 0.93, blue: 1.0, alpha: 1.0)
            )
        }

        let bakeBox = NSRect(x: p2.minX + 22, y: p2.minY + 20, width: p2.width - 44, height: 102)
        drawRoundedBox(bakeBox, radius: 14, fill: NSColor(calibratedWhite: 1.0, alpha: 0.05), stroke: NSColor(calibratedRed: 0.28, green: 0.85, blue: 0.65, alpha: 0.25))
        drawFittedText(
            "Auto-bakes OpenPets v2 1536x2288 sprite sheets with 2.5D depth preview",
            x: bakeBox.minX + 16,
            y: bakeBox.maxY - 32,
            maxWidth: bakeBox.width - 32,
            maxFontSize: 13.8,
            weight: .semibold,
            color: .white
        )
        drawFittedText(
            "11 action rows x 8 frames (192x208 cells) + 1-to-5 expression pack export",
            x: bakeBox.minX + 16,
            y: bakeBox.maxY - 58,
            maxWidth: bakeBox.width - 32,
            maxFontSize: 12.2,
            weight: .regular,
            color: NSColor(calibratedRed: 0.72, green: 0.80, blue: 0.92, alpha: 1.0)
        )
        drawFittedText(
            "Built-in alpha margin validation, motion intensity preview & crisp scaling",
            x: bakeBox.minX + 16,
            y: bakeBox.minY + 14,
            maxWidth: bakeBox.width - 32,
            maxFontSize: 12,
            weight: .regular,
            color: NSColor(calibratedRed: 0.58, green: 0.69, blue: 0.86, alpha: 1.0)
        )

        // Panel 3: STEP 3 · Instant Local Hot-Swap & Privacy
        drawRoundedBox(p3, radius: 20, fill: panelFill, stroke: panelStroke, lineWidth: 1.2)
        drawText(
            "STEP 3 · Instant Local Hot-Swap & Privacy",
            x: p3.minX + 22,
            y: p3.maxY - 42,
            font: .systemFont(ofSize: 16.5, weight: .bold),
            color: NSColor(calibratedRed: 0.92, green: 0.78, blue: 1.0, alpha: 1.0)
        )

        let outCards: [(String, String, String)] = [
            (
                "Loopback 127.0.0.1:19823 Hot-Swap",
                "Applies newly hatched skins directly to the live",
                "desktop overlay in milliseconds over localhost."
            ),
            (
                "Private Local Storage (~/.petpet/local-skins)",
                "Personal pet photos, custom 3D models & packs",
                "stay on disk and never enter the Git repository."
            ),
            (
                "Shareable .zip & OpenPets Codex Export",
                "Exports portable skin archives ready for sharing",
                "or CC0-1.0 checks via pnpm validate:skins."
            ),
        ]
        for (idx, item) in outCards.enumerated() {
            let r = NSRect(x: p3.minX + 20, y: p3.maxY - 154 - CGFloat(idx) * 108, width: p3.width - 40, height: 94)
            drawRoundedBox(r, radius: 13, fill: NSColor(calibratedWhite: 1.0, alpha: 0.055), stroke: NSColor(calibratedWhite: 1.0, alpha: 0.09))
            drawFittedText(item.0, x: r.minX + 14, y: r.maxY - 28, maxWidth: r.width - 28, maxFontSize: 13.8, weight: .semibold, color: .white)
            drawFittedText(item.1, x: r.minX + 14, y: r.minY + 32, maxWidth: r.width - 28, maxFontSize: 12.2, weight: .regular, color: NSColor(calibratedRed: 0.72, green: 0.80, blue: 0.92, alpha: 1.0))
            drawFittedText(item.2, x: r.minX + 14, y: r.minY + 13, maxWidth: r.width - 28, maxFontSize: 12.2, weight: .regular, color: NSColor(calibratedRed: 0.62, green: 0.72, blue: 0.86, alpha: 1.0))
        }
    }
    try data?.write(to: docsAssetsDir.appendingPathComponent("studio-pipeline.png"))
}

// MARK: - Asset 5: GitHub-Safe Vector Architecture Diagram (1200 x 440)
do {
    let svg = """
    <svg xmlns="http://www.w3.org/2000/svg"
         width="1200" height="440" viewBox="0 0 1200 440"
         role="img" aria-labelledby="petpet-arch-title petpet-arch-desc">
      <title id="petpet-arch-title">PetPet System Architecture and Loopback IPC Overview</title>
      <desc id="petpet-arch-desc">Three-layer local architecture connecting the Antigravity IDE layer, native macOS SceneKit and Windows .NET 8 WPF desktop overlays, and the 60 built-in plus private local 3D and 2.5D skin ecosystem.</desc>

      <defs>
        <linearGradient id="bg-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0B101E"/>
          <stop offset="100%" stop-color="#111A2E"/>
        </linearGradient>
        <linearGradient id="col-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#111A30"/>
          <stop offset="100%" stop-color="#0E1628"/>
        </linearGradient>
      </defs>

      <rect x="1.5" y="1.5" width="1197" height="437" rx="22" fill="url(#bg-grad)" stroke="#263654" stroke-width="1.5"/>

      <!-- Header -->
      <g transform="translate(32, 24)">
        <rect x="0" y="3" width="5" height="44" rx="2.5" fill="#38BDF8"/>
        <text x="18" y="22" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="22" font-weight="700">PetPet Local Architecture &amp; Security Boundary</text>
        <text x="18" y="44" fill="#94A3B8" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="13.5" font-weight="500">100% user-owned local IPC &amp; 127.0.0.1 loopback bridge — zero external cloud relay or telemetry</text>

        <rect x="850" y="6" width="286" height="28" rx="14" fill="#132544" stroke="#3B82F6" stroke-opacity="0.5" stroke-width="1"/>
        <text x="993" y="24" text-anchor="middle" fill="#BFDBFE" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11.5" font-weight="600">127.0.0.1 Loopback · Zero Cloud</text>
      </g>

      <!-- Layer 1: Antigravity IDE Layer -->
      <g transform="translate(28, 92)">
        <rect width="348" height="320" rx="18" fill="url(#col-grad)" stroke="#253B63" stroke-width="1.3"/>
        <circle cx="22" cy="24" r="5" fill="#38BDF8"/>
        <text x="36" y="29" fill="#93C5FD" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="15.5" font-weight="700">1. Antigravity IDE Layer</text>

        <g transform="translate(16, 46)">
          <rect width="316" height="78" rx="12" fill="#15223D" stroke="#2B426E" stroke-width="1"/>
          <rect x="0" y="14" width="3.5" height="50" rx="1.75" fill="#38BDF8"/>
          <text x="15" y="26" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="14.5" font-weight="700">Local LanguageServer Connect RPC</text>
          <text x="15" y="47" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="12.2" font-weight="500">Auto-discovers local --csrf_token &amp; port</text>
          <text x="15" y="65" fill="#8EA2C0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="11.8" font-weight="400">Streams capsule prompts, stops &amp; results</text>
        </g>

        <g transform="translate(16, 136)">
          <rect width="316" height="78" rx="12" fill="#15223D" stroke="#2B426E" stroke-width="1"/>
          <rect x="0" y="14" width="3.5" height="50" rx="1.75" fill="#38BDF8"/>
          <text x="15" y="26" fill="#F8FAFC" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="13.5" font-weight="700">hooks.json -&gt; petpet-emit.mjs</text>
          <text x="15" y="47" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="12.2" font-weight="500">macOS Unix socket &amp; Win HTTP /hook-event</text>
          <text x="15" y="65" fill="#8EA2C0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="11.8" font-weight="400">Non-blocking 800ms cap on turn events</text>
        </g>

        <g transform="translate(16, 226)">
          <rect width="316" height="78" rx="12" fill="#15223D" stroke="#2B426E" stroke-width="1"/>
          <rect x="0" y="14" width="3.5" height="50" rx="1.75" fill="#818CF8"/>
          <text x="15" y="26" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="14.5" font-weight="700">MCP App: PetPet Studio &amp; hatch-pet</text>
          <text x="15" y="47" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="12.2" font-weight="500">Interactive Studio UI via open_studio tool</text>
          <text x="15" y="65" fill="#8EA2C0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="11.8" font-weight="400">1-photo pet rescue &amp; 8x11 sprite baking</text>
        </g>
      </g>

      <!-- Connectors Layer 1 <-> Layer 2 -->
      <g stroke="#38BDF8" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <line x1="380" y1="177" x2="422" y2="177"/>
        <path d="M 386 172 L 380 177 L 386 182"/>
        <path d="M 416 172 L 422 177 L 416 182"/>

        <line x1="380" y1="267" x2="422" y2="267"/>
        <path d="M 416 262 L 422 267 L 416 272"/>

        <line x1="380" y1="357" x2="422" y2="357"/>
        <path d="M 386 352 L 380 357 L 386 362"/>
        <path d="M 416 352 L 422 357 L 416 362"/>
      </g>
      <text x="401" y="166" text-anchor="middle" fill="#7DD3FC" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="9.5" font-weight="600">RPC</text>
      <text x="401" y="256" text-anchor="middle" fill="#7DD3FC" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="9.5" font-weight="600">IPC</text>
      <text x="401" y="346" text-anchor="middle" fill="#7DD3FC" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="9.5" font-weight="600">HTTP</text>

      <!-- Layer 2: Native Desktop Overlay -->
      <g transform="translate(426, 92)">
        <rect width="348" height="320" rx="18" fill="url(#col-grad)" stroke="#354B78" stroke-width="1.4"/>
        <circle cx="22" cy="24" r="5" fill="#FBBF24"/>
        <text x="36" y="29" fill="#FDE68A" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="15.5" font-weight="700">2. Native Desktop Overlay</text>

        <g transform="translate(16, 46)">
          <rect width="316" height="78" rx="12" fill="#15223D" stroke="#2B426E" stroke-width="1"/>
          <rect x="0" y="14" width="3.5" height="50" rx="1.75" fill="#FBBF24"/>
          <text x="15" y="26" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="14.2" font-weight="700">macOS: Swift + SceneKit + CATransform3D</text>
          <text x="15" y="47" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="12.2" font-weight="500">Universal arm64 + x86_64 PetPetOverlay.app</text>
          <text x="15" y="65" fill="#8EA2C0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="11.8" font-weight="400">Click-through topmost panel &amp; Speech API</text>
        </g>

        <g transform="translate(16, 136)">
          <rect width="316" height="78" rx="12" fill="#15223D" stroke="#2B426E" stroke-width="1"/>
          <rect x="0" y="14" width="3.5" height="50" rx="1.75" fill="#60A5FA"/>
          <text x="15" y="26" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="13.8" font-weight="700">Windows 10/11: C# .NET 8 WPF + Viewport3D</text>
          <text x="15" y="47" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="12.2" font-weight="500">Self-contained x64 PetPetOverlay.exe</text>
          <text x="15" y="65" fill="#8EA2C0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="11.8" font-weight="400">Win32 hit-test pass-through &amp; tray menu</text>
        </g>

        <g transform="translate(16, 226)">
          <rect width="316" height="78" rx="12" fill="#15223D" stroke="#2B426E" stroke-width="1"/>
          <rect x="0" y="14" width="3.5" height="50" rx="1.75" fill="#F97316"/>
          <text x="15" y="26" fill="#F8FAFC" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="13.2" font-weight="700">127.0.0.1:19823 Origin &amp; Header Guard</text>
          <text x="15" y="47" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="12.2" font-weight="500">Strict localhost Origin allowlist validation</text>
          <text x="15" y="65" fill="#8EA2C0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="11.8" font-weight="400">Requires X-PetPet-Studio / X-PetPet-Hook</text>
        </g>
      </g>

      <!-- Connectors Layer 2 <-> Layer 3 -->
      <g stroke="#34D399" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <line x1="778" y1="177" x2="820" y2="177"/>
        <path d="M 784 172 L 778 177 L 784 182"/>
        <path d="M 814 172 L 820 177 L 814 182"/>

        <line x1="778" y1="267" x2="820" y2="267"/>
        <path d="M 784 262 L 778 267 L 784 272"/>
        <path d="M 814 262 L 820 267 L 814 272"/>

        <line x1="778" y1="357" x2="820" y2="357"/>
        <path d="M 784 352 L 778 357 L 784 362"/>
        <path d="M 814 352 L 820 357 L 814 362"/>
      </g>
      <text x="799" y="166" text-anchor="middle" fill="#6EE7B7" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="9.5" font-weight="600">3D</text>
      <text x="799" y="256" text-anchor="middle" fill="#6EE7B7" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="9.5" font-weight="600">2.5D</text>
      <text x="799" y="346" text-anchor="middle" fill="#6EE7B7" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="9.5" font-weight="600">WATCH</text>

      <!-- Layer 3: Skin & Model Ecosystem -->
      <g transform="translate(824, 92)">
        <rect width="348" height="320" rx="18" fill="url(#col-grad)" stroke="#244B48" stroke-width="1.3"/>
        <circle cx="22" cy="24" r="5" fill="#34D399"/>
        <text x="36" y="29" fill="#6EE7B7" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="15.5" font-weight="700">3. Skin &amp; Model Ecosystem</text>

        <g transform="translate(16, 46)">
          <rect width="316" height="78" rx="12" fill="#15223D" stroke="#2B426E" stroke-width="1"/>
          <rect x="0" y="14" width="3.5" height="50" rx="1.75" fill="#34D399"/>
          <text x="15" y="26" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="14.5" font-weight="700">6 Procedural True-3D Rigs</text>
          <text x="15" y="47" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="12.2" font-weight="500">Articulated Soft-Clay PBR &amp; Voxel meshes</text>
          <text x="15" y="65" fill="#8EA2C0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="11.8" font-weight="400">3-point studio lighting &amp; sub-joint motion</text>
        </g>

        <g transform="translate(16, 136)">
          <rect width="316" height="78" rx="12" fill="#15223D" stroke="#2B426E" stroke-width="1"/>
          <rect x="0" y="14" width="3.5" height="50" rx="1.75" fill="#10B981"/>
          <text x="15" y="26" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="14.5" font-weight="700">54 CC0-1.0 2.5D Skins</text>
          <text x="15" y="47" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="12.2" font-weight="500">9 art themes · 6 species motion profiles</text>
          <text x="15" y="65" fill="#8EA2C0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="11.8" font-weight="400">OpenPets v2 192x208 grid &amp; 1-5 state packs</text>
        </g>

        <g transform="translate(16, 226)">
          <rect width="316" height="78" rx="12" fill="#15223D" stroke="#2B426E" stroke-width="1"/>
          <rect x="0" y="14" width="3.5" height="50" rx="1.75" fill="#A78BFA"/>
          <text x="15" y="26" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="14.0" font-weight="700">Private Local .usdz / .png / .zip (~/.petpet)</text>
          <text x="15" y="47" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="12.2" font-weight="500">Drop-in .usdz / .scn / .obj 3D model files</text>
          <text x="15" y="65" fill="#8EA2C0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="11.8" font-weight="400">Live file watcher · Personal assets off Git</text>
        </g>
      </g>
    </svg>
    """
    assertPureEnglish(svg, context: "architecture.svg")
    try Data((svg + "\n").utf8).write(to: docsAssetsDir.appendingPathComponent("architecture.svg"))
}

print("Rendered hero-showcase.png, three-d-showcase.png, skins-gallery.png, studio-pipeline.png, and architecture.svg to \(docsAssetsDir.path)")
#endif
