import AppKit
import CoreImage
import Foundation
import ImageIO
import Vision

enum CustomSkinSlot: String, CaseIterable {
    case idle = "default"
    case running = "running"
    case waiting = "waiting"
    case done = "done"
    case failed = "failed"

    var title: String {
        switch self {
        case .idle: return L10n.tr("cust.slotIdle")
        case .running: return L10n.tr("cust.slotRunning")
        case .waiting: return L10n.tr("cust.slotWaiting")
        case .done: return L10n.tr("cust.slotDone")
        case .failed: return L10n.tr("cust.slotFailed")
        }
    }

    var shortTitle: String {
        switch self {
        case .idle: return L10n.tr("cust.shortIdle")
        case .running: return L10n.tr("cust.shortRunning")
        case .waiting: return L10n.tr("cust.shortWaiting")
        case .done: return L10n.tr("cust.shortDone")
        case .failed: return L10n.tr("cust.shortFailed")
        }
    }

    var previewAnimState: PetVisualState {
        switch self {
        case .idle: return .idle
        case .running: return .running
        case .waiting: return .waiting
        case .done: return .jumping
        case .failed: return .failed
        }
    }
}

enum CustomizerCutoutMode: Int {
    case none = 0
    case aiSubject = 1
    case chromaKey = 2
}

enum CustomizerStyleEffect: Int {
    case original = 0
    case sticker = 1
    case pixelize = 2
}

enum SkinImageProcessor {
    private static let sharedCIContext = CIContext(options: [.useSoftwareRenderer: false])

    private static func makePremultipliedBitmap(_ source: CGImage, maxDim: Int) -> (bytes: [UInt8], width: Int, height: Int)? {
        let srcW = max(1, source.width)
        let srcH = max(1, source.height)
        let scale = min(1.0, Double(maxDim) / Double(max(srcW, srcH)))
        let w = max(1, Int(round(Double(srcW) * scale)))
        let h = max(1, Int(round(Double(srcH) * scale)))

        var buf = [UInt8](repeating: 0, count: w * h * 4)
        let colorSpace = CGColorSpaceCreateDeviceRGB()
        let ok = buf.withUnsafeMutableBytes { ptr -> Bool in
            guard let ctx = CGContext(
                data: ptr.baseAddress,
                width: w,
                height: h,
                bitsPerComponent: 8,
                bytesPerRow: w * 4,
                space: colorSpace,
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
            ) else {
                return false
            }
            ctx.clear(CGRect(x: 0, y: 0, width: w, height: h))
            ctx.interpolationQuality = .high
            ctx.draw(source, in: CGRect(x: 0, y: 0, width: w, height: h))
            return true
        }
        return ok ? (buf, w, h) : nil
    }

    private static func makeCGImage(fromPremultipliedBytes bytes: inout [UInt8], width: Int, height: Int) -> CGImage? {
        let colorSpace = CGColorSpaceCreateDeviceRGB()
        return bytes.withUnsafeMutableBytes { ptr in
            guard let ctx = CGContext(
                data: ptr.baseAddress,
                width: width,
                height: height,
                bitsPerComponent: 8,
                bytesPerRow: width * 4,
                space: colorSpace,
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
            ) else {
                return nil
            }
            return ctx.makeImage()
        }
    }

    static func hasOpaqueCorners(_ source: CGImage) -> Bool {
        guard let (buf, w, h) = makePremultipliedBitmap(source, maxDim: 96) else { return false }
        let corners = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
        for (cx, cy) in corners {
            let a = buf[(cy * w + cx) * 4 + 3]
            if a < 200 { return false }
        }
        return true
    }

    static func sampleColor(in source: CGImage, normalizedPoint: NSPoint) -> (UInt8, UInt8, UInt8)? {
        guard let (buf, w, h) = makePremultipliedBitmap(source, maxDim: 512) else { return nil }
        let nx = max(0.0, min(1.0, normalizedPoint.x))
        let ny = max(0.0, min(1.0, normalizedPoint.y))
        let px = max(0, min(w - 1, Int(round(nx * CGFloat(w - 1)))))
        let py = max(0, min(h - 1, Int(round((1.0 - ny) * CGFloat(h - 1)))))
        let idx = (py * w + px) * 4
        let a = Int(buf[idx + 3])
        if a < 8 { return nil }
        let r = UInt8(min(255, (Int(buf[idx]) * 255) / a))
        let g = UInt8(min(255, (Int(buf[idx + 1]) * 255) / a))
        let b = UInt8(min(255, (Int(buf[idx + 2]) * 255) / a))
        return (r, g, b)
    }

    static func extractForegroundSubject(_ source: CGImage) -> CGImage? {
        if #available(macOS 14.0, *) {
            let req = VNGenerateForegroundInstanceMaskRequest()
            let handler = VNImageRequestHandler(cgImage: source, options: [:])
            do {
                try handler.perform([req])
                guard let obs = req.results?.first, !obs.allInstances.isEmpty else {
                    return nil
                }
                let pb = try obs.generateMaskedImage(
                    ofInstances: obs.allInstances,
                    from: handler,
                    croppedToInstancesExtent: true
                )
                let ci = CIImage(cvPixelBuffer: pb)
                return sharedCIContext.createCGImage(ci, from: ci.extent)
            } catch {
                return nil
            }
        }
        return nil
    }

    static func applyStickerOutline(_ source: CGImage, radius: Int = 7) -> CGImage? {
        guard let bitmap = makePremultipliedBitmap(source, maxDim: 384) else { return nil }
        let buf = bitmap.bytes
        let w = bitmap.width
        let h = bitmap.height
        let r = max(2, min(14, radius))
        let pad = r + 4
        let outW = w + pad * 2
        let outH = h + pad * 2
        let rimMax = Double(r) + 1.4
        let searchBound = Int(ceil(rimMax))
        var out = [UInt8](repeating: 0, count: outW * outH * 4)

        for y in 0..<outH {
            let syBase = y - pad
            let minSy = max(0, syBase - searchBound)
            let maxSy = min(h - 1, syBase + searchBound)
            for x in 0..<outW {
                let sxBase = x - pad
                let minSx = max(0, sxBase - searchBound)
                let maxSx = min(w - 1, sxBase + searchBound)

                var minDistSq = Int.max
                if minSy <= maxSy && minSx <= maxSx {
                    for sy in minSy...maxSy {
                        let dy = sy - syBase
                        let rowBase = sy * w
                        for sx in minSx...maxSx {
                            if buf[(rowBase + sx) * 4 + 3] > 48 {
                                let dx = sx - sxBase
                                let dSq = dx * dx + dy * dy
                                if dSq < minDistSq {
                                    minDistSq = dSq
                                    if dSq == 0 { break }
                                }
                            }
                        }
                        if minDistSq == 0 { break }
                    }
                }

                let dist = minDistSq == Int.max ? 999.0 : sqrt(Double(minDistSq))
                var brP = 0.0
                var bgP = 0.0
                var bbP = 0.0
                var ba = 0.0
                if dist <= Double(r) {
                    brP = 255.0
                    bgP = 255.0
                    bbP = 255.0
                    ba = 255.0
                } else if dist <= rimMax {
                    let t = max(0.0, min(1.0, (rimMax - dist) / 1.4))
                    let aNorm = 0.74 * t
                    brP = 30.0 * aNorm
                    bgP = 41.0 * aNorm
                    bbP = 59.0 * aNorm
                    ba = 255.0 * aNorm
                }

                let outIdx = (y * outW + x) * 4
                if sxBase >= 0 && sxBase < w && syBase >= 0 && syBase < h {
                    let sIdx = (syBase * w + sxBase) * 4
                    let sa = Double(buf[sIdx + 3])
                    let oneMinusSa = 1.0 - sa / 255.0
                    out[outIdx] = UInt8(max(0, min(255, Int(round(Double(buf[sIdx]) + brP * oneMinusSa)))))
                    out[outIdx + 1] = UInt8(max(0, min(255, Int(round(Double(buf[sIdx + 1]) + bgP * oneMinusSa)))))
                    out[outIdx + 2] = UInt8(max(0, min(255, Int(round(Double(buf[sIdx + 2]) + bbP * oneMinusSa)))))
                    out[outIdx + 3] = UInt8(max(0, min(255, Int(round(sa + ba * oneMinusSa)))))
                } else {
                    out[outIdx] = UInt8(max(0, min(255, Int(round(brP)))))
                    out[outIdx + 1] = UInt8(max(0, min(255, Int(round(bgP)))))
                    out[outIdx + 2] = UInt8(max(0, min(255, Int(round(bbP)))))
                    out[outIdx + 3] = UInt8(max(0, min(255, Int(round(ba)))))
                }
            }
        }
        return makeCGImage(fromPremultipliedBytes: &out, width: outW, height: outH)
    }

    static func enhancePhotoBuffer(_ buf: inout [UInt8], width w: Int, height h: Int) {
        let total = w * h
        guard total > 0 else { return }
        var lumHist = [Int](repeating: 0, count: 256)
        var opaqueCount = 0
        for p in 0..<total {
            let i = p * 4
            let a = Int(buf[i + 3])
            guard a >= 64 else { continue }
            let r = min(255, (Int(buf[i]) * 255) / a)
            let g = min(255, (Int(buf[i + 1]) * 255) / a)
            let b = min(255, (Int(buf[i + 2]) * 255) / a)
            let lum = min(255, max(0, Int(round(0.299 * Double(r) + 0.587 * Double(g) + 0.114 * Double(b)))))
            lumHist[lum] += 1
            opaqueCount += 1
        }
        guard opaqueCount >= 16 else { return }

        let targetLow = (opaqueCount * 5) / 100
        let targetHigh = (opaqueCount * 97 + 99) / 100
        var acc = 0
        var p5 = 0
        var p97 = 255
        var foundLow = false
        for l in 0..<256 {
            acc += lumHist[l]
            if !foundLow && acc >= targetLow {
                p5 = l
                foundLow = true
            }
            if acc >= targetHigh {
                p97 = l
                break
            }
        }
        let span = Double(max(24, p97 - p5))

        for p in 0..<total {
            let i = p * 4
            let a = Int(buf[i + 3])
            guard a > 0 else { continue }
            let aNorm = Double(a) / 255.0
            var r = min(255.0, Double(buf[i]) / aNorm)
            var g = min(255.0, Double(buf[i + 1]) / aNorm)
            var b = min(255.0, Double(buf[i + 2]) / aNorm)

            let lum = 0.299 * r + 0.587 * g + 0.114 * b
            let normLum = max(0.0, min(1.0, (lum - Double(p5)) / span))
            let targetLum = 26.0 + pow(normLum, 0.84) * 220.0
            let lumScale = lum > 4.0 ? min(2.6, targetLum / lum) : 1.0
            r *= lumScale
            g *= lumScale
            b *= lumScale

            let mean = (r + g + b) / 3.0
            let mx = max(r, max(g, b))
            let mn = min(r, min(g, b))
            let sat = mx > 1.0 ? (mx - mn) / mx : 0.0
            let boost = 1.0 + 0.34 * (1.0 - sat * 0.65)

            let fr = max(0.0, min(255.0, mean + (r - mean) * boost))
            let fg = max(0.0, min(255.0, mean + (g - mean) * boost))
            let fb = max(0.0, min(255.0, mean + (b - mean) * boost))
            buf[i] = UInt8(max(0, min(255, Int(round(fr * aNorm)))))
            buf[i + 1] = UInt8(max(0, min(255, Int(round(fg * aNorm)))))
            buf[i + 2] = UInt8(max(0, min(255, Int(round(fb * aNorm)))))
        }
    }

    static func applyPixelize(_ source: CGImage, gridSize: Int = 44, whiteRim: Bool = true) -> CGImage? {
        guard let bitmap = makePremultipliedBitmap(source, maxDim: 512) else { return nil }
        let buf = bitmap.bytes
        let w = bitmap.width
        let h = bitmap.height
        let targetMax = max(16, min(64, gridSize))
        let scale = Double(targetMax) / Double(max(w, h))
        let innerW = max(8, Int(round(Double(w) * scale)))
        let innerH = max(8, Int(round(Double(h) * scale)))
        let pad = whiteRim ? 2 : 1
        let gw = innerW + pad * 2
        let gh = innerH + pad * 2

        var grid = [UInt8](repeating: 0, count: gw * gh * 4)
        for gy in 0..<innerH {
            let sy0 = (gy * h) / innerH
            let sy1 = max(sy0 + 1, ((gy + 1) * h) / innerH)
            for gx in 0..<innerW {
                let sx0 = (gx * w) / innerW
                let sx1 = max(sx0 + 1, ((gx + 1) * w) / innerW)
                var rSum = 0.0
                var gSum = 0.0
                var bSum = 0.0
                var lumSum = 0.0
                var minLum = 999.0
                var minR = 0.0
                var minG = 0.0
                var minB = 0.0
                var opaqueCount = 0
                var totalCount = 0

                for sy in sy0..<sy1 {
                    for sx in sx0..<sx1 {
                        let i = (sy * w + sx) * 4
                        let a = Int(buf[i + 3])
                        totalCount += 1
                        if a >= 96 {
                            let sr = Double(min(255, (Int(buf[i]) * 255) / a))
                            let sg = Double(min(255, (Int(buf[i + 1]) * 255) / a))
                            let sb = Double(min(255, (Int(buf[i + 2]) * 255) / a))
                            let lum = 0.299 * sr + 0.587 * sg + 0.114 * sb
                            rSum += sr
                            gSum += sg
                            bSum += sb
                            lumSum += lum
                            if lum < minLum {
                                minLum = lum
                                minR = sr
                                minG = sg
                                minB = sb
                            }
                            opaqueCount += 1
                        }
                    }
                }
                if opaqueCount > 0 && opaqueCount * 2 >= totalCount {
                    var fr = rSum / Double(opaqueCount)
                    var fg = gSum / Double(opaqueCount)
                    var fb = bSum / Double(opaqueCount)
                    let avgLum = lumSum / Double(opaqueCount)
                    if minLum < avgLum * 0.58 && (avgLum - minLum) > 32.0 {
                        fr = fr * 0.45 + minR * 0.55
                        fg = fg * 0.45 + minG * 0.55
                        fb = fb * 0.45 + minB * 0.55
                    }
                    let outIdx = ((gy + pad) * gw + (gx + pad)) * 4
                    grid[outIdx] = UInt8(min(255, Int(round(fr / 16.0)) * 16))
                    grid[outIdx + 1] = UInt8(min(255, Int(round(fg / 16.0)) * 16))
                    grid[outIdx + 2] = UInt8(min(255, Int(round(fb / 16.0)) * 16))
                    grid[outIdx + 3] = 255
                }
            }
        }

        var darkOutlined = grid
        for y in 0..<gh {
            for x in 0..<gw {
                let idx = (y * gw + x) * 4
                if grid[idx + 3] > 0 { continue }
                let touches =
                    (x > 0 && grid[(y * gw + (x - 1)) * 4 + 3] > 0) ||
                    (x + 1 < gw && grid[(y * gw + (x + 1)) * 4 + 3] > 0) ||
                    (y > 0 && grid[((y - 1) * gw + x) * 4 + 3] > 0) ||
                    (y + 1 < gh && grid[((y + 1) * gw + x) * 4 + 3] > 0)
                if touches {
                    darkOutlined[idx] = 15
                    darkOutlined[idx + 1] = 23
                    darkOutlined[idx + 2] = 42
                    darkOutlined[idx + 3] = 255
                }
            }
        }

        var finalPixels = darkOutlined
        if whiteRim {
            for y in 0..<gh {
                for x in 0..<gw {
                    let idx = (y * gw + x) * 4
                    if darkOutlined[idx + 3] > 0 { continue }
                    let touches =
                        (x > 0 && darkOutlined[(y * gw + (x - 1)) * 4 + 3] > 0) ||
                        (x + 1 < gw && darkOutlined[(y * gw + (x + 1)) * 4 + 3] > 0) ||
                        (y > 0 && darkOutlined[((y - 1) * gw + x) * 4 + 3] > 0) ||
                        (y + 1 < gh && darkOutlined[((y + 1) * gw + x) * 4 + 3] > 0)
                    if touches {
                        finalPixels[idx] = 235
                        finalPixels[idx + 1] = 235
                        finalPixels[idx + 2] = 235
                        finalPixels[idx + 3] = 235
                    }
                }
            }
        }

        guard let tinyImg = makeCGImage(fromPremultipliedBytes: &finalPixels, width: gw, height: gh) else {
            return nil
        }
        let scaleUp = max(1, 256 / max(gw, gh))
        let outW = gw * scaleUp
        let outH = gh * scaleUp
        let cs = CGColorSpaceCreateDeviceRGB()
        guard let ctx = CGContext(
            data: nil,
            width: outW,
            height: outH,
            bitsPerComponent: 8,
            bytesPerRow: 0,
            space: cs,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ) else {
            return tinyImg
        }
        ctx.clear(CGRect(x: 0, y: 0, width: outW, height: outH))
        ctx.interpolationQuality = .none
        ctx.draw(tinyImg, in: CGRect(x: 0, y: 0, width: outW, height: outH))
        return ctx.makeImage() ?? tinyImg
    }

    static func processImage(
        _ source: CGImage,
        removeBg: Bool,
        keyColor: (UInt8, UInt8, UInt8)?,
        tolerance: Double,
        feather: Double = 18.0,
        autoTrim: Bool,
        enhancePhoto: Bool = false,
        styleEffect: CustomizerStyleEffect = .original
    ) -> CGImage? {
        guard let bitmap = makePremultipliedBitmap(source, maxDim: 512) else { return nil }
        var buf = bitmap.bytes
        let w = bitmap.width
        let h = bitmap.height

        if removeBg {
            let detectedKey: (Int, Int, Int)?
            if let k = keyColor {
                detectedKey = (Int(k.0), Int(k.1), Int(k.2))
            } else {
                let corners = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
                var rSum = 0
                var gSum = 0
                var bSum = 0
                var transparentCorner = false
                for (cx, cy) in corners {
                    let i = (cy * w + cx) * 4
                    let a = Int(buf[i + 3])
                    if a < 200 {
                        transparentCorner = true
                        break
                    }
                    rSum += min(255, (Int(buf[i]) * 255) / a)
                    gSum += min(255, (Int(buf[i + 1]) * 255) / a)
                    bSum += min(255, (Int(buf[i + 2]) * 255) / a)
                }
                detectedKey = transparentCorner ? nil : (rSum / 4, gSum / 4, bSum / 4)
            }

            if let (kr, kg, kb) = detectedKey {
                let total = w * h
                var visited = [Bool](repeating: false, count: total)
                var queue: [Int32] = []
                queue.reserveCapacity(min(total, w * 4 + h * 4))
                let maxDist = tolerance + feather

                @inline(__always)
                func trySeedOrVisit(_ px: Int, _ py: Int) {
                    let p = py * w + px
                    if visited[p] { return }
                    let i = p * 4
                    let a = Int(buf[i + 3])
                    if a == 0 {
                        visited[p] = true
                        queue.append(Int32(p))
                        return
                    }
                    let r = (Int(buf[i]) * 255) / a
                    let g = (Int(buf[i + 1]) * 255) / a
                    let b = (Int(buf[i + 2]) * 255) / a
                    let dr = r - kr
                    let dg = g - kg
                    let db = b - kb
                    let dist = sqrt(Double(dr * dr + dg * dg + db * db))
                    if dist <= maxDist {
                        visited[p] = true
                        queue.append(Int32(p))
                        if dist <= tolerance {
                            buf[i] = 0
                            buf[i + 1] = 0
                            buf[i + 2] = 0
                            buf[i + 3] = 0
                        } else {
                            let ratio = max(0.0, min(1.0, (dist - tolerance) / max(1.0, feather)))
                            buf[i] = UInt8(max(0, min(255, Int(round(Double(buf[i]) * ratio)))))
                            buf[i + 1] = UInt8(max(0, min(255, Int(round(Double(buf[i + 1]) * ratio)))))
                            buf[i + 2] = UInt8(max(0, min(255, Int(round(Double(buf[i + 2]) * ratio)))))
                            buf[i + 3] = UInt8(max(0, min(255, Int(round(Double(buf[i + 3]) * ratio)))))
                        }
                    }
                }

                for x in 0..<w {
                    trySeedOrVisit(x, 0)
                    if h > 1 { trySeedOrVisit(x, h - 1) }
                }
                if h > 2 {
                    for y in 1..<(h - 1) {
                        trySeedOrVisit(0, y)
                        if w > 1 { trySeedOrVisit(w - 1, y) }
                    }
                }

                var head = 0
                while head < queue.count {
                    let p = Int(queue[head])
                    head += 1
                    let x = p % w
                    let y = p / w
                    if x > 0 { trySeedOrVisit(x - 1, y) }
                    if x + 1 < w { trySeedOrVisit(x + 1, y) }
                    if y > 0 { trySeedOrVisit(x, y - 1) }
                    if y + 1 < h { trySeedOrVisit(x, y + 1) }
                }
            }
        }

        if enhancePhoto {
            enhancePhotoBuffer(&buf, width: w, height: h)
        }

        var minX = w
        var minY = h
        var maxX = -1
        var maxY = -1
        if autoTrim {
            for y in 0..<h {
                for x in 0..<w {
                    if buf[(y * w + x) * 4 + 3] > 8 {
                        if x < minX { minX = x }
                        if x > maxX { maxX = x }
                        if y < minY { minY = y }
                        if y > maxY { maxY = y }
                    }
                }
            }
        }

        guard let fullImg = makeCGImage(fromPremultipliedBytes: &buf, width: w, height: h) else { return nil }
        var cropped = fullImg
        if autoTrim && maxX >= minX && maxY >= minY {
            let cropRect = CGRect(x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1)
            cropped = fullImg.cropping(to: cropRect) ?? fullImg
        }

        switch styleEffect {
        case .original:
            return cropped
        case .sticker:
            return applyStickerOutline(cropped, radius: 7) ?? cropped
        case .pixelize:
            return applyPixelize(cropped, gridSize: 44) ?? cropped
        }
    }

    static func encodePNG(_ image: CGImage) -> Data? {
        let rep = NSBitmapImageRep(cgImage: image)
        return rep.representation(using: .png, properties: [:])
    }
}

private final class SlotDropCardView: NSView {
    let slot: CustomSkinSlot
    var thumbnail: CGImage? { didSet { needsDisplay = true } }
    var isSelectedSlot: Bool = false { didSet { needsDisplay = true } }
    var isDragHighlighted: Bool = false { didSet { needsDisplay = true } }
    var badgeLabel: String? { didSet { needsDisplay = true } }

    var onClicked: ((CustomSkinSlot) -> Void)?
    var onClearClicked: ((CustomSkinSlot) -> Void)?
    var onFileDropped: ((CustomSkinSlot, URL) -> Void)?
    var onImageDataDropped: ((CustomSkinSlot, CGImage) -> Void)?

    init(slot: CustomSkinSlot, frame: NSRect) {
        self.slot = slot
        super.init(frame: frame)
        registerForDraggedTypes([.fileURL, .png, .tiff])
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) not supported")
    }

    override var isFlipped: Bool { false }

    private func clearButtonRect() -> NSRect {
        return NSRect(x: bounds.maxX - 20, y: bounds.maxY - 20, width: 16, height: 16)
    }

    override func draggingEntered(_ sender: NSDraggingInfo) -> NSDragOperation {
        let pb = sender.draggingPasteboard
        if pb.canReadObject(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true])
            || pb.data(forType: .png) != nil
            || pb.data(forType: .tiff) != nil {
            isDragHighlighted = true
            return .copy
        }
        return []
    }

    override func draggingExited(_ sender: NSDraggingInfo?) {
        isDragHighlighted = false
    }

    override func performDragOperation(_ sender: NSDraggingInfo) -> Bool {
        isDragHighlighted = false
        let pb = sender.draggingPasteboard
        if let urls = pb.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL],
           let first = urls.first {
            let ext = first.pathExtension.lowercased()
            if ["png", "webp", "jpg", "jpeg", "svg", "gif"].contains(ext) {
                onFileDropped?(slot, first)
                return true
            }
        }
        if let img = NSImage(pasteboard: pb) {
            var rect = NSRect(origin: .zero, size: img.size)
            if let cg = img.cgImage(forProposedRect: &rect, context: nil, hints: nil) {
                onImageDataDropped?(slot, cg)
                return true
            }
        }
        return false
    }

    override func mouseUp(with event: NSEvent) {
        let pt = convert(event.locationInWindow, from: nil)
        if thumbnail != nil && slot != .idle && clearButtonRect().contains(pt) {
            onClearClicked?(slot)
            return
        }
        onClicked?(slot)
    }

    override func draw(_ dirtyRect: NSRect) {
        super.draw(dirtyRect)
        let isDark = effectiveAppearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
        let bg = isDark ? NSColor(calibratedWhite: 0.17, alpha: 1.0) : NSColor(calibratedWhite: 0.96, alpha: 1.0)
        let border = isDragHighlighted || isSelectedSlot
            ? NSColor.controlAccentColor
            : (isDark ? NSColor(calibratedWhite: 1.0, alpha: 0.14) : NSColor(calibratedWhite: 0.0, alpha: 0.12))

        let cardPath = NSBezierPath(roundedRect: bounds.insetBy(dx: 1, dy: 1), xRadius: 8, yRadius: 8)
        bg.setFill()
        cardPath.fill()
        border.setStroke()
        cardPath.lineWidth = (isDragHighlighted || isSelectedSlot) ? 2.0 : 1.0
        cardPath.stroke()

        let thumbBox = NSRect(x: (bounds.width - 48) / 2, y: 26, width: 48, height: 48)
        let checkerBg = isDark ? NSColor(calibratedWhite: 0.22, alpha: 1.0) : NSColor(calibratedWhite: 0.91, alpha: 1.0)
        checkerBg.setFill()
        NSBezierPath(roundedRect: thumbBox, xRadius: 6, yRadius: 6).fill()

        if let cg = thumbnail, let ctx = NSGraphicsContext.current?.cgContext {
            let aspect = CGFloat(cg.width) / CGFloat(max(1, cg.height))
            var dw = thumbBox.width - 6
            var dh = dw / aspect
            if dh > thumbBox.height - 6 {
                dh = thumbBox.height - 6
                dw = dh * aspect
            }
            let dest = CGRect(x: thumbBox.midX - dw / 2, y: thumbBox.midY - dh / 2, width: dw, height: dh)
            ctx.saveGState()
            ctx.interpolationQuality = .high
            ctx.draw(cg, in: dest)
            ctx.restoreGState()

            if slot != .idle {
                let cRect = clearButtonRect()
                NSColor(calibratedWhite: 0.12, alpha: 0.78).setFill()
                NSBezierPath(ovalIn: cRect).fill()
                let xAttrs: [NSAttributedString.Key: Any] = [
                    .font: NSFont.systemFont(ofSize: 10, weight: .bold),
                    .foregroundColor: NSColor.white,
                ]
                let xs = NSString(string: "×")
                let xsz = xs.size(withAttributes: xAttrs)
                xs.draw(at: NSPoint(x: cRect.midX - xsz.width / 2, y: cRect.midY - xsz.height / 2 + 0.5), withAttributes: xAttrs)
            }
        } else {
            let plusAttrs: [NSAttributedString.Key: Any] = [
                .font: NSFont.systemFont(ofSize: 18, weight: .medium),
                .foregroundColor: NSColor.secondaryLabelColor,
            ]
            let ps = NSString(string: "+")
            let psz = ps.size(withAttributes: plusAttrs)
            ps.draw(at: NSPoint(x: thumbBox.midX - psz.width / 2, y: thumbBox.midY - psz.height / 2), withAttributes: plusAttrs)
        }

        let titleAttrs: [NSAttributedString.Key: Any] = [
            .font: NSFont.systemFont(ofSize: 10.5, weight: .semibold),
            .foregroundColor: NSColor.labelColor,
        ]
        let ts = NSString(string: badgeLabel ?? slot.title)
        let tsz = ts.size(withAttributes: titleAttrs)
        ts.draw(at: NSPoint(x: bounds.midX - tsz.width / 2, y: 7), withAttributes: titleAttrs)
    }
}

private final class CustomizerPreviewView: NSView {
    var previewImage: CGImage? { didSet { needsDisplay = true } }
    var animState: PetVisualState = .idle { didSet { needsDisplay = true } }
    var isPixelMode: Bool = false { didSet { needsDisplay = true } }
    var canPickColor: Bool = false
    var animClock: Double = 0 { didSet { needsDisplay = true } }

    var onSampleNormalizedPoint: ((NSPoint) -> Void)?
    private var lastDrawnImageRect: NSRect = .zero

    override var isFlipped: Bool { false }

    override func mouseDown(with event: NSEvent) {
        guard canPickColor, !lastDrawnImageRect.isEmpty else { return }
        let pt = convert(event.locationInWindow, from: nil)
        guard lastDrawnImageRect.contains(pt) else { return }
        let nx = (pt.x - lastDrawnImageRect.minX) / lastDrawnImageRect.width
        let ny = (pt.y - lastDrawnImageRect.minY) / lastDrawnImageRect.height
        onSampleNormalizedPoint?(NSPoint(x: nx, y: ny))
    }

    override func draw(_ dirtyRect: NSRect) {
        super.draw(dirtyRect)
        let r = bounds.insetBy(dx: 1, dy: 1)
        let bgPath = NSBezierPath(roundedRect: r, xRadius: 10, yRadius: 10)
        NSGraphicsContext.saveGraphicsState()
        bgPath.addClip()

        let tile: CGFloat = 12
        let isDark = effectiveAppearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
        let c1 = isDark ? NSColor(calibratedWhite: 0.16, alpha: 1.0) : NSColor(calibratedWhite: 0.97, alpha: 1.0)
        let c2 = isDark ? NSColor(calibratedWhite: 0.21, alpha: 1.0) : NSColor(calibratedWhite: 0.91, alpha: 1.0)
        c1.setFill()
        r.fill()
        c2.setFill()
        let cols = Int(ceil(r.width / tile))
        let rows = Int(ceil(r.height / tile))
        for row in 0..<rows {
            for col in 0..<cols where (row + col) % 2 == 1 {
                NSRect(x: r.minX + CGFloat(col) * tile, y: r.minY + CGFloat(row) * tile, width: tile, height: tile).fill()
            }
        }
        NSGraphicsContext.restoreGraphicsState()

        let border = isDark ? NSColor(calibratedWhite: 1.0, alpha: 0.16) : NSColor(calibratedWhite: 0.0, alpha: 0.12)
        border.setStroke()
        bgPath.lineWidth = 1.0
        bgPath.stroke()

        guard let cg = previewImage, let ctx = NSGraphicsContext.current?.cgContext else {
            lastDrawnImageRect = .zero
            let emptyAttrs: [NSAttributedString.Key: Any] = [
                .font: NSFont.systemFont(ofSize: 11.5, weight: .medium),
                .foregroundColor: NSColor.secondaryLabelColor,
            ]
            let s = NSString(string: L10n.tr("cust.emptyPreview"))
            let sz = s.size(withAttributes: emptyAttrs)
            s.draw(at: NSPoint(x: bounds.midX - sz.width / 2, y: bounds.midY - sz.height / 2), withAttributes: emptyAttrs)
            return
        }

        let t = animClock
        var ox: CGFloat = 0
        var oy: CGFloat = 0
        var sx: CGFloat = 1.0
        var sy: CGFloat = 1.0

        switch animState {
        case .idle:
            let b = CGFloat(sin(t * 2.6))
            sy = 1.0 + b * 0.045
            sx = 1.0 - b * 0.03
            oy = max(0, b) * 3.0
        case .running, .review:
            let hop = CGFloat(abs(sin(t * 8.0)))
            oy = hop * 6.0
            sy = 1.0 + (hop - 0.5) * 0.05
        case .jumping:
            let arc = CGFloat(abs(sin(t * 6.5)))
            oy = arc * 15.0
            sy = 1.0 + arc * 0.06
        case .failed:
            ox = CGFloat(sin(t * 28.0)) * 5.0
        default:
            oy = CGFloat(sin(t * 3.0)) * 4.0
        }

        let maxDim = min(bounds.width, bounds.height) * 0.68
        let aspect = CGFloat(cg.width) / CGFloat(max(1, cg.height))
        var drawW = maxDim * sx
        var drawH = (maxDim / aspect) * sy
        if drawH > maxDim {
            drawH = maxDim * sy
            drawW = (maxDim * aspect) * sx
        }
        let drawRect = NSRect(
            x: bounds.midX - drawW / 2 + ox,
            y: 22 + oy,
            width: drawW,
            height: drawH
        )
        lastDrawnImageRect = drawRect

        ctx.saveGState()
        ctx.interpolationQuality = isPixelMode ? .none : .high
        ctx.draw(cg, in: drawRect)
        ctx.restoreGState()
    }
}

final class SkinCustomizerController: NSObject, NSWindowDelegate {
    private var window: NSWindow?
    private var slotCards: [CustomSkinSlot: SlotDropCardView] = [:]
    private var previewView: CustomizerPreviewView?
    private var nameField: PasteAwareTextField?
    private var cutoutSeg: NSSegmentedControl?
    private var styleSeg: NSSegmentedControl?
    private var toleranceSlider: NSSlider?
    private var toleranceLabel: NSTextField?
    private var autoTrimCheckbox: NSButton?
    private var pixelModeCheckbox: NSButton?
    private var enhancePhotoCheckbox: NSButton?
    private var keyColorSwatch: NSView?
    private var resetKeyColorBtn: NSButton?
    private var gifNoteLabel: NSTextField?
    private var saveButton: NSButton?
    private var topTitleLabel: NSTextField?
    private var pasteButton: NSButton?
    private var previewTitleLabel: NSTextField?
    private var nameTitleLabel: NSTextField?
    private var cutoutTitleLabel: NSTextField?
    private var styleTitleLabel: NSTextField?
    private var webStudioButton: NSButton?
    private var aiRedrawButton: NSButton?
    private var cancelButton: NSButton?
    private var stateButtons: [CustomSkinSlot: NSButton] = [:]

    private var rawSlotImages: [CustomSkinSlot: CGImage] = [:]
    private var aiSubjectCache: [CustomSkinSlot: CGImage] = [:]
    private var rawSlotURLs: [CustomSkinSlot: URL] = [:]
    private var rawSlotIsAnimatedGif: [CustomSkinSlot: Bool] = [:]
    private var processedSlotImages: [CustomSkinSlot: CGImage] = [:]
    private var selectedSlot: CustomSkinSlot = .idle
    private var cutoutMode: CustomizerCutoutMode = .none
    private var styleEffect: CustomizerStyleEffect = .original
    private var customKeyColor: (UInt8, UInt8, UInt8)?
    private var previewTimer: Timer?

    var onSkinSaved: ((String) -> Void)?
    var onOpenWebStudio: (() -> Void)?
    var onTriggerAiHatch: ((_ petName: String, _ referenceImage: CGImage?, _ styleEffect: CustomizerStyleEffect) -> Void)?

    func present(onSaved: @escaping (String) -> Void) {
        onSkinSaved = onSaved
        if window == nil {
            buildWindow()
        }
        refreshLocalization()
        resetDraftState()
        if #available(macOS 14.0, *) {
            NSApp.activate()
        } else {
            NSApp.activate(ignoringOtherApps: true)
        }
        window?.center()
        window?.makeKeyAndOrderFront(nil)
        startPreviewTimer()
    }

    func windowWillClose(_ notification: Notification) {
        stopPreviewTimer()
    }

    private func resetDraftState() {
        rawSlotImages.removeAll()
        aiSubjectCache.removeAll()
        rawSlotURLs.removeAll()
        rawSlotIsAnimatedGif.removeAll()
        processedSlotImages.removeAll()
        selectedSlot = .idle
        cutoutMode = .none
        styleEffect = .original
        customKeyColor = nil
        nameField?.stringValue = ""
        cutoutSeg?.selectedSegment = 0
        styleSeg?.selectedSegment = 0
        autoTrimCheckbox?.state = .on
        pixelModeCheckbox?.state = .off
        enhancePhotoCheckbox?.state = .off
        toleranceSlider?.doubleValue = 36
        toleranceLabel?.stringValue = L10n.fmt("cust.tolerance", ["val": "36"])
        refreshAllUI()
    }

    func refreshLocalization() {
        guard let win = window else { return }
        win.title = L10n.tr("cust.windowTitle")
        topTitleLabel?.stringValue = L10n.tr("cust.step1Title")
        pasteButton?.title = L10n.tr("cust.pasteBtn")
        previewTitleLabel?.stringValue = L10n.tr("cust.previewTitle")
        nameTitleLabel?.stringValue = L10n.tr("cust.step2Name")
        nameField?.placeholderString = L10n.tr("cust.namePlaceholder")
        cutoutTitleLabel?.stringValue = L10n.tr("cust.step3Cutout")
        cutoutSeg?.setLabel(L10n.tr("cust.cutNone"), forSegment: 0)
        cutoutSeg?.setLabel(L10n.tr("cust.cutAi"), forSegment: 1)
        cutoutSeg?.setLabel(L10n.tr("cust.cutChroma"), forSegment: 2)
        resetKeyColorBtn?.title = L10n.tr("cust.resetKeyColor")
        let tolVal = Int(round(toleranceSlider?.doubleValue ?? 36))
        toleranceLabel?.stringValue = L10n.fmt("cust.tolerance", ["val": "\(tolVal)"])
        styleTitleLabel?.stringValue = L10n.tr("cust.step4Style")
        styleSeg?.setLabel(L10n.tr("cust.styleOrig"), forSegment: 0)
        styleSeg?.setLabel(L10n.tr("cust.styleSticker"), forSegment: 1)
        styleSeg?.setLabel(L10n.tr("cust.stylePixel"), forSegment: 2)
        autoTrimCheckbox?.title = L10n.tr("cust.autoTrim")
        pixelModeCheckbox?.title = L10n.tr("cust.pixelCrisp")
        enhancePhotoCheckbox?.title = L10n.tr("cust.enhancePhoto")
        webStudioButton?.title = L10n.tr("cust.webStudioBtn")
        aiRedrawButton?.title = L10n.tr("cust.aiRedrawBtn")
        cancelButton?.title = L10n.tr("cust.cancelBtn")
        saveButton?.title = L10n.tr("cust.saveApplyBtn")
        for (slot, btn) in stateButtons {
            btn.title = slot.shortTitle
        }
        for card in slotCards.values {
            card.needsDisplay = true
        }
        previewView?.needsDisplay = true
        refreshAllUI()
    }

    private func buildWindow() {
        let win = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 540, height: 536),
            styleMask: [.titled, .closable],
            backing: .buffered,
            defer: false
        )
        win.title = L10n.tr("cust.windowTitle")
        win.level = NSWindow.Level(rawValue: NSWindow.Level.statusBar.rawValue + 1)
        win.isReleasedWhenClosed = false
        win.delegate = self

        let root = NSView(frame: NSRect(x: 0, y: 0, width: 540, height: 536))
        win.contentView = root

        // Top section header + clipboard paste button
        let topTitle = NSTextField(labelWithString: L10n.tr("cust.step1Title"))
        topTitle.font = NSFont.systemFont(ofSize: 12, weight: .semibold)
        topTitle.frame = NSRect(x: 18, y: 502, width: 372, height: 18)
        root.addSubview(topTitle)
        topTitleLabel = topTitle

        let pasteBtn = NSButton(title: L10n.tr("cust.pasteBtn"), target: self, action: #selector(handlePasteImage))
        pasteBtn.bezelStyle = .rounded
        pasteBtn.font = NSFont.systemFont(ofSize: 11.5, weight: .medium)
        pasteBtn.frame = NSRect(x: 400, y: 497, width: 122, height: 26)
        root.addSubview(pasteBtn)
        pasteButton = pasteBtn

        // 5 Slot Drop Cards
        let cardW: CGFloat = 94
        let cardH: CGFloat = 94
        let gap: CGFloat = 8.5
        for (idx, slot) in CustomSkinSlot.allCases.enumerated() {
            let x = 18 + CGFloat(idx) * (cardW + gap)
            let card = SlotDropCardView(slot: slot, frame: NSRect(x: x, y: 392, width: cardW, height: cardH))
            card.onClicked = { [weak self] s in
                self?.selectedSlot = s
                self?.refreshAllUI()
                self?.openImagePicker(for: s)
            }
            card.onClearClicked = { [weak self] s in
                self?.clearSlot(s)
            }
            card.onFileDropped = { [weak self] s, url in
                self?.loadSlotFromURL(s, url: url)
            }
            card.onImageDataDropped = { [weak self] s, cg in
                self?.setSlotImage(s, cg: cg, url: nil, suggestedName: nil, isGif: false)
            }
            root.addSubview(card)
            slotCards[slot] = card
        }

        // Middle Left: Live Animated Preview
        let previewTitle = NSTextField(labelWithString: L10n.tr("cust.previewTitle"))
        previewTitle.font = NSFont.systemFont(ofSize: 11, weight: .semibold)
        previewTitle.textColor = .secondaryLabelColor
        previewTitle.frame = NSRect(x: 18, y: 362, width: 228, height: 16)
        root.addSubview(previewTitle)
        previewTitleLabel = previewTitle

        let pv = CustomizerPreviewView(frame: NSRect(x: 18, y: 164, width: 192, height: 192))
        pv.onSampleNormalizedPoint = { [weak self] norm in
            self?.sampleEyedropperAt(norm)
        }
        root.addSubview(pv)
        previewView = pv

        // Preview state quick tabs under canvas
        let previewSlots: [CustomSkinSlot] = [.idle, .running, .waiting, .done, .failed]
        for (idx, s) in previewSlots.enumerated() {
            let btn = NSButton(title: s.shortTitle, target: self, action: #selector(handlePreviewTab(_:)))
            btn.bezelStyle = .recessed
            btn.setButtonType(.pushOnPushOff)
            btn.font = NSFont.systemFont(ofSize: 10.5, weight: .medium)
            btn.tag = idx
            btn.frame = NSRect(x: 18 + CGFloat(idx) * 39, y: 134, width: 37, height: 22)
            root.addSubview(btn)
            stateButtons[s] = btn
        }

        // Middle Right: Controls
        let rightX: CGFloat = 228
        let rightW: CGFloat = 294

        let nameLbl = NSTextField(labelWithString: L10n.tr("cust.step2Name"))
        nameLbl.font = NSFont.systemFont(ofSize: 12, weight: .semibold)
        nameLbl.frame = NSRect(x: rightX, y: 358, width: rightW, height: 18)
        root.addSubview(nameLbl)
        nameTitleLabel = nameLbl

        let nf = PasteAwareTextField(frame: NSRect(x: rightX, y: 328, width: rightW, height: 24))
        nf.placeholderString = L10n.tr("cust.namePlaceholder")
        nf.font = NSFont.systemFont(ofSize: 12.5)
        root.addSubview(nf)
        nameField = nf

        let cutLbl = NSTextField(labelWithString: L10n.tr("cust.step3Cutout"))
        cutLbl.font = NSFont.systemFont(ofSize: 12, weight: .semibold)
        cutLbl.frame = NSRect(x: rightX, y: 298, width: rightW, height: 18)
        root.addSubview(cutLbl)
        cutoutTitleLabel = cutLbl

        let cSeg = NSSegmentedControl(
            labels: [L10n.tr("cust.cutNone"), L10n.tr("cust.cutAi"), L10n.tr("cust.cutChroma")],
            trackingMode: .selectOne,
            target: self,
            action: #selector(handleCutoutSegChanged)
        )
        cSeg.frame = NSRect(x: rightX, y: 268, width: rightW, height: 24)
        cSeg.selectedSegment = 0
        root.addSubview(cSeg)
        cutoutSeg = cSeg

        let swatch = NSView(frame: NSRect(x: rightX, y: 238, width: 18, height: 18))
        swatch.wantsLayer = true
        swatch.layer?.cornerRadius = 4
        swatch.layer?.borderWidth = 1
        swatch.layer?.borderColor = NSColor.separatorColor.cgColor
        swatch.isHidden = true
        root.addSubview(swatch)
        keyColorSwatch = swatch

        let resetColorBtn = NSButton(title: L10n.tr("cust.resetKeyColor"), target: self, action: #selector(handleResetKeyColor))
        resetColorBtn.bezelStyle = .rounded
        resetColorBtn.font = NSFont.systemFont(ofSize: 11)
        resetColorBtn.frame = NSRect(x: rightX + 26, y: 235, width: 152, height: 24)
        resetColorBtn.isHidden = true
        root.addSubview(resetColorBtn)
        resetKeyColorBtn = resetColorBtn

        let tolLbl = NSTextField(labelWithString: L10n.fmt("cust.tolerance", ["val": "36"]))
        tolLbl.font = NSFont.systemFont(ofSize: 11.5)
        tolLbl.frame = NSRect(x: rightX, y: 210, width: 72, height: 18)
        root.addSubview(tolLbl)
        toleranceLabel = tolLbl

        let slider = NSSlider(value: 36, minValue: 10, maxValue: 95, target: self, action: #selector(handleToleranceChanged))
        slider.frame = NSRect(x: rightX + 74, y: 208, width: rightW - 74, height: 20)
        root.addSubview(slider)
        toleranceSlider = slider

        let styleLbl = NSTextField(labelWithString: L10n.tr("cust.step4Style"))
        styleLbl.font = NSFont.systemFont(ofSize: 12, weight: .semibold)
        styleLbl.frame = NSRect(x: rightX, y: 180, width: rightW, height: 18)
        root.addSubview(styleLbl)
        styleTitleLabel = styleLbl

        let sSeg = NSSegmentedControl(
            labels: [L10n.tr("cust.styleOrig"), L10n.tr("cust.styleSticker"), L10n.tr("cust.stylePixel")],
            trackingMode: .selectOne,
            target: self,
            action: #selector(handleStyleSegChanged)
        )
        sSeg.frame = NSRect(x: rightX, y: 150, width: rightW, height: 24)
        sSeg.selectedSegment = 0
        root.addSubview(sSeg)
        styleSeg = sSeg

        let trimCb = NSButton(checkboxWithTitle: L10n.tr("cust.autoTrim"), target: self, action: #selector(handleControlChanged))
        trimCb.state = .on
        trimCb.font = NSFont.systemFont(ofSize: 11.5)
        trimCb.frame = NSRect(x: rightX, y: 124, width: 148, height: 18)
        root.addSubview(trimCb)
        autoTrimCheckbox = trimCb

        let pxCb = NSButton(checkboxWithTitle: L10n.tr("cust.pixelCrisp"), target: self, action: #selector(handleControlChanged))
        pxCb.font = NSFont.systemFont(ofSize: 11.5)
        pxCb.frame = NSRect(x: rightX + 152, y: 124, width: 142, height: 18)
        root.addSubview(pxCb)
        pixelModeCheckbox = pxCb

        let enhCb = NSButton(checkboxWithTitle: L10n.tr("cust.enhancePhoto"), target: self, action: #selector(handleControlChanged))
        enhCb.font = NSFont.systemFont(ofSize: 11.5)
        enhCb.frame = NSRect(x: rightX, y: 102, width: rightW, height: 18)
        root.addSubview(enhCb)
        enhancePhotoCheckbox = enhCb

        let gifNote = NSTextField(wrappingLabelWithString: "")
        gifNote.font = NSFont.systemFont(ofSize: 10.5, weight: .medium)
        gifNote.textColor = .systemBlue
        gifNote.frame = NSRect(x: rightX, y: 72, width: rightW, height: 28)
        root.addSubview(gifNote)
        gifNoteLabel = gifNote

        // Separator + Bottom action bar
        let sep = NSBox(frame: NSRect(x: 18, y: 68, width: 504, height: 1))
        sep.boxType = .separator
        root.addSubview(sep)

        let webBtn = NSButton(title: L10n.tr("cust.webStudioBtn"), target: self, action: #selector(handleOpenWebStudio))
        webBtn.bezelStyle = .rounded
        webBtn.font = NSFont.systemFont(ofSize: 11.5)
        webBtn.frame = NSRect(x: 18, y: 22, width: 118, height: 30)
        root.addSubview(webBtn)
        webStudioButton = webBtn

        let aiBtn = NSButton(title: L10n.tr("cust.aiRedrawBtn"), target: self, action: #selector(handleTriggerAiHatch))
        aiBtn.bezelStyle = .rounded
        aiBtn.font = NSFont.systemFont(ofSize: 11.5, weight: .semibold)
        aiBtn.frame = NSRect(x: 142, y: 22, width: 140, height: 30)
        root.addSubview(aiBtn)
        aiRedrawButton = aiBtn

        let cancelBtn = NSButton(title: L10n.tr("cust.cancelBtn"), target: self, action: #selector(handleCancel))
        cancelBtn.bezelStyle = .rounded
        cancelBtn.frame = NSRect(x: 302, y: 22, width: 86, height: 30)
        root.addSubview(cancelBtn)
        cancelButton = cancelBtn

        let saveBtn = NSButton(title: L10n.tr("cust.saveApplyBtn"), target: self, action: #selector(handleSaveAndApply))
        saveBtn.bezelStyle = .rounded
        saveBtn.keyEquivalent = "\r"
        saveBtn.frame = NSRect(x: 396, y: 22, width: 126, height: 30)
        root.addSubview(saveBtn)
        saveButton = saveBtn

        window = win
    }

    private func startPreviewTimer() {
        stopPreviewTimer()
        let timer = Timer(timeInterval: 1.0 / 30.0, repeats: true) { [weak self] _ in
            self?.previewView?.animClock += 1.0 / 30.0
        }
        RunLoop.main.add(timer, forMode: .common)
        previewTimer = timer
    }

    private func stopPreviewTimer() {
        previewTimer?.invalidate()
        previewTimer = nil
    }

    private func openImagePicker(for slot: CustomSkinSlot) {
        let panel = NSOpenPanel()
        panel.title = L10n.fmt("cust.pickSlotImageTitle", ["slot": slot.title])
        panel.canChooseFiles = true
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = false
        panel.level = NSWindow.Level(rawValue: NSWindow.Level.statusBar.rawValue + 1)
        if panel.runModal() == .OK, let url = panel.url {
            loadSlotFromURL(slot, url: url)
        }
    }

    private func loadSlotFromURL(_ slot: CustomSkinSlot, url: URL) {
        let ext = url.pathExtension.lowercased()
        guard ["png", "webp", "jpg", "jpeg", "svg", "gif"].contains(ext),
              let cg = SkinLoader.loadCGImage(from: url) else {
            return
        }
        var isAnimatedGif = false
        if ext == "gif", let src = CGImageSourceCreateWithURL(url as CFURL, nil), CGImageSourceGetCount(src) > 1 {
            isAnimatedGif = true
        }
        let suggested = url.deletingPathExtension().lastPathComponent
        setSlotImage(slot, cg: cg, url: url, suggestedName: suggested, isGif: isAnimatedGif)
    }

    private func setSlotImage(_ slot: CustomSkinSlot, cg: CGImage, url: URL?, suggestedName: String?, isGif: Bool) {
        rawSlotImages[slot] = cg
        aiSubjectCache.removeValue(forKey: slot)
        rawSlotURLs[slot] = url
        rawSlotIsAnimatedGif[slot] = isGif

        if slot == .idle {
            if !isGif && SkinImageProcessor.hasOpaqueCorners(cg) {
                // Default to AI Subject cutout + photo brightening for opaque-background photos/IP images
                cutoutMode = .aiSubject
                cutoutSeg?.selectedSegment = CustomizerCutoutMode.aiSubject.rawValue
                enhancePhotoCheckbox?.state = .on
            }
            if let nf = nameField, nf.stringValue.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                let rawHint = (suggestedName ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
                let looksLikeHash = rawHint.count >= 20 && rawHint.range(of: "^[a-fA-F0-9_-]+$", options: .regularExpression) != nil
                nf.stringValue = (rawHint.isEmpty || looksLikeHash) ? L10n.tr("cust.defaultMyPet") : rawHint
            }
        }
        selectedSlot = slot
        reprocessAllSlots()
    }

    private func clearSlot(_ slot: CustomSkinSlot) {
        rawSlotImages.removeValue(forKey: slot)
        aiSubjectCache.removeValue(forKey: slot)
        rawSlotURLs.removeValue(forKey: slot)
        rawSlotIsAnimatedGif.removeValue(forKey: slot)
        processedSlotImages.removeValue(forKey: slot)
        if selectedSlot == slot {
            selectedSlot = .idle
        }
        refreshAllUI()
    }

    private func reprocessAllSlots() {
        let autoTrim = (autoTrimCheckbox?.state == .on)
        let enhancePhoto = (enhancePhotoCheckbox?.state == .on)
        let tol = toleranceSlider?.doubleValue ?? 36.0
        let useChroma = (cutoutMode == .chromaKey)

        processedSlotImages.removeAll()
        for (slot, raw) in rawSlotImages {
            var baseImg = raw
            if cutoutMode == .aiSubject {
                if let cached = aiSubjectCache[slot] {
                    baseImg = cached
                } else if let extracted = SkinImageProcessor.extractForegroundSubject(raw) {
                    aiSubjectCache[slot] = extracted
                    baseImg = extracted
                }
            }
            if let out = SkinImageProcessor.processImage(
                baseImg,
                removeBg: useChroma,
                keyColor: customKeyColor,
                tolerance: tol,
                autoTrim: autoTrim,
                enhancePhoto: enhancePhoto,
                styleEffect: styleEffect
            ) {
                processedSlotImages[slot] = out
            } else {
                processedSlotImages[slot] = baseImg
            }
        }
        refreshAllUI()
    }

    private func sampleEyedropperAt(_ norm: NSPoint) {
        guard cutoutMode == .chromaKey else { return }
        let activeImg = processedSlotImages[selectedSlot]
            ?? processedSlotImages[.idle]
            ?? rawSlotImages[selectedSlot]
            ?? rawSlotImages[.idle]
        guard let img = activeImg,
              let rgb = SkinImageProcessor.sampleColor(in: img, normalizedPoint: norm) else {
            return
        }
        customKeyColor = rgb
        reprocessAllSlots()
    }

    private func refreshAllUI() {
        let isGifPrimary = rawSlotIsAnimatedGif[.idle] == true
            && rawSlotImages.count == 1
            && cutoutMode == .none
            && styleEffect == .original

        for slot in CustomSkinSlot.allCases {
            slotCards[slot]?.thumbnail = processedSlotImages[slot]
            slotCards[slot]?.isSelectedSlot = (slot == selectedSlot)
            slotCards[slot]?.badgeLabel = (slot == .idle && rawSlotIsAnimatedGif[.idle] == true) ? L10n.tr("cust.slotIdleGif") : nil
        }

        for (slot, btn) in stateButtons {
            btn.state = (slot == selectedSlot) ? .on : .off
        }

        let isChroma = (cutoutMode == .chromaKey)
        toleranceSlider?.isHidden = !isChroma
        toleranceLabel?.isHidden = !isChroma
        previewView?.canPickColor = isChroma
        previewView?.isPixelMode = (pixelModeCheckbox?.state == .on || styleEffect == .pixelize)
        previewView?.animState = selectedSlot.previewAnimState
        previewView?.previewImage = processedSlotImages[selectedSlot] ?? processedSlotImages[.idle]

        if let k = customKeyColor, isChroma {
            keyColorSwatch?.isHidden = false
            keyColorSwatch?.layer?.backgroundColor = NSColor(
                calibratedRed: CGFloat(k.0) / 255.0,
                green: CGFloat(k.1) / 255.0,
                blue: CGFloat(k.2) / 255.0,
                alpha: 1.0
            ).cgColor
            resetKeyColorBtn?.isHidden = false
        } else {
            keyColorSwatch?.isHidden = true
            resetKeyColorBtn?.isHidden = true
        }

        if isGifPrimary {
            gifNoteLabel?.stringValue = L10n.tr("cust.noteGif")
        } else if cutoutMode == .aiSubject {
            gifNoteLabel?.stringValue = L10n.tr("cust.noteAi")
        } else if isChroma {
            gifNoteLabel?.stringValue = L10n.tr("cust.noteChroma")
        } else {
            gifNoteLabel?.stringValue = L10n.tr("cust.notePrivacy")
        }

        saveButton?.isEnabled = (processedSlotImages[.idle] != nil)
    }

    @objc private func handlePasteImage() {
        let pb = NSPasteboard.general
        if let urls = pb.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL],
           let first = urls.first {
            loadSlotFromURL(.idle, url: first)
            return
        }
        if let img = NSImage(pasteboard: pb) {
            var rect = NSRect(origin: .zero, size: img.size)
            if let cg = img.cgImage(forProposedRect: &rect, context: nil, hints: nil) {
                setSlotImage(.idle, cg: cg, url: nil, suggestedName: L10n.tr("cust.clipboardPet"), isGif: false)
                return
            }
        }
    }

    @objc private func handlePreviewTab(_ sender: NSButton) {
        let all: [CustomSkinSlot] = [.idle, .running, .waiting, .done, .failed]
        guard sender.tag >= 0 && sender.tag < all.count else { return }
        selectedSlot = all[sender.tag]
        refreshAllUI()
    }

    @objc private func handleCutoutSegChanged() {
        let idx = cutoutSeg?.selectedSegment ?? 0
        cutoutMode = CustomizerCutoutMode(rawValue: idx) ?? .none
        reprocessAllSlots()
    }

    @objc private func handleStyleSegChanged() {
        let idx = styleSeg?.selectedSegment ?? 0
        styleEffect = CustomizerStyleEffect(rawValue: idx) ?? .original
        if styleEffect == .pixelize {
            pixelModeCheckbox?.state = .on
        }
        reprocessAllSlots()
    }

    @objc private func handleControlChanged() {
        reprocessAllSlots()
    }

    @objc private func handleToleranceChanged() {
        let val = Int(round(toleranceSlider?.doubleValue ?? 36))
        toleranceLabel?.stringValue = L10n.fmt("cust.tolerance", ["val": "\(val)"])
        reprocessAllSlots()
    }

    @objc private func handleResetKeyColor() {
        customKeyColor = nil
        reprocessAllSlots()
    }

    @objc private func handleOpenWebStudio() {
        onOpenWebStudio?()
    }

    @objc private func handleTriggerAiHatch() {
        let rawName = nameField?.stringValue.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let petName = rawName.isEmpty ? L10n.tr("cust.defaultAiPet") : rawName
        let refImg = rawSlotImages[selectedSlot] ?? rawSlotImages[.idle]
        window?.close()
        onTriggerAiHatch?(petName, refImg, styleEffect)
    }

    @objc private func handleCancel() {
        window?.close()
    }

    @objc private func handleSaveAndApply() {
        guard let idleProcessed = processedSlotImages[.idle] else { return }
        SkinLoader.ensureLocalSkinsDirExists()

        let rawName = nameField?.stringValue.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let displayName = rawName.isEmpty ? L10n.tr("cust.defaultCustomPet") : rawName
        let skinId = SkinLoader.sanitizeSkinId(displayName, fallbackPrefix: "custom")
        let fm = FileManager.default

        let preserveOriginalGif = (rawSlotIsAnimatedGif[.idle] == true)
            && rawSlotImages.count == 1
            && cutoutMode == .none
            && styleEffect == .original

        if preserveOriginalGif, let gifURL = rawSlotURLs[.idle] {
            let destGif = SkinLoader.localSkinsDir.appendingPathComponent("\(skinId).gif")
            try? fm.removeItem(at: destGif)
            if (try? fm.copyItem(at: gifURL, to: destGif)) != nil {
                window?.close()
                onSkinSaved?("local-gif-\(skinId)")
                return
            }
        }

        let packDir = SkinLoader.localSkinsDir.appendingPathComponent(skinId, isDirectory: true)
        try? fm.removeItem(at: packDir)
        try? fm.createDirectory(at: packDir, withIntermediateDirectories: true)

        var statesMap: [String: String] = [:]
        for slot in CustomSkinSlot.allCases {
            let imgToSave = (slot == .idle) ? idleProcessed : processedSlotImages[slot]
            guard let cg = imgToSave, let pngData = SkinImageProcessor.encodePNG(cg) else { continue }
            let filename = "\(slot.rawValue).png"
            let fileURL = packDir.appendingPathComponent(filename)
            try? pngData.write(to: fileURL, options: .atomic)
            statesMap[slot.rawValue] = filename
        }

        let isPixel = (pixelModeCheckbox?.state == .on || styleEffect == .pixelize)
        let manifest: [String: Any] = [
            "id": skinId,
            "displayName": displayName,
            "description": "Custom private desktop pet skin saved locally in ~/.petpet/local-skins.",
            "author": "user",
            "license": "Private",
            "format": "simple",
            "renderMode": isPixel ? "pixel" : "smooth",
            "intensity": "normal",
            "showBadges": true,
            "states": statesMap,
        ]
        if let jsonData = try? JSONSerialization.data(withJSONObject: manifest, options: [.prettyPrinted, .sortedKeys]) {
            try? jsonData.write(to: packDir.appendingPathComponent("pet.json"), options: .atomic)
        }

        window?.close()
        onSkinSaved?(skinId)
    }
}
