import AppKit
import CoreGraphics
import CoreImage
import Foundation
import ImageIO
import Vision

enum CutoutMode: String {
    case auto
    case vision
    case chroma
    case none
}

struct CliOptions {
    let inputPath: String
    let outputPath: String
    var mode: CutoutMode = .auto
    var sticker: Bool = false
    var tolerance: Double = 42.0
}

func parseArgs() -> CliOptions? {
    let args = CommandLine.arguments
    guard args.count >= 3 else { return nil }
    var opts = CliOptions(inputPath: args[1], outputPath: args[2])
    var i = 3
    while i < args.count {
        let a = args[i]
        if a == "--mode", i + 1 < args.count {
            opts.mode = CutoutMode(rawValue: args[i + 1].lowercased()) ?? .auto
            i += 2
        } else if a == "--sticker" {
            opts.sticker = true
            i += 1
        } else if a == "--tolerance", i + 1 < args.count {
            opts.tolerance = max(6.0, min(140.0, Double(args[i + 1]) ?? 42.0))
            i += 2
        } else {
            i += 1
        }
    }
    return opts
}

func loadCGImage(from url: URL) -> CGImage? {
    if let src = CGImageSourceCreateWithURL(url as CFURL, nil),
       let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) {
        return cg
    }
    if let img = NSImage(contentsOf: url) {
        var r = NSRect(origin: .zero, size: img.size)
        return img.cgImage(forProposedRect: &r, context: nil, hints: nil)
    }
    return nil
}

func makePremultipliedBitmap(_ source: CGImage, maxDim: Int) -> (bytes: [UInt8], width: Int, height: Int)? {
    let srcW = max(1, source.width)
    let srcH = max(1, source.height)
    let scale = min(1.0, Double(maxDim) / Double(max(srcW, srcH)))
    let w = max(1, Int(round(Double(srcW) * scale)))
    let h = max(1, Int(round(Double(srcH) * scale)))

    var buf = [UInt8](repeating: 0, count: w * h * 4)
    let cs = CGColorSpaceCreateDeviceRGB()
    let ok = buf.withUnsafeMutableBytes { ptr -> Bool in
        guard let ctx = CGContext(
            data: ptr.baseAddress,
            width: w,
            height: h,
            bitsPerComponent: 8,
            bytesPerRow: w * 4,
            space: cs,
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

func makeCGImage(fromPremultipliedBytes bytes: inout [UInt8], width: Int, height: Int) -> CGImage? {
    let cs = CGColorSpaceCreateDeviceRGB()
    return bytes.withUnsafeMutableBytes { ptr in
        guard let ctx = CGContext(
            data: ptr.baseAddress,
            width: width,
            height: height,
            bitsPerComponent: 8,
            bytesPerRow: width * 4,
            space: cs,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
        ) else {
            return nil
        }
        return ctx.makeImage()
    }
}

struct CornerSummary {
    let alreadyTransparent: Bool
    let uniformOpaque: Bool
    let avgColor: (Int, Int, Int)?
}

func inspectCorners(buf: [UInt8], width w: Int, height h: Int) -> CornerSummary {
    let patch = max(1, min(8, min(w, h) / 4))
    let origins = [
        (0, 0),
        (max(0, w - patch), 0),
        (0, max(0, h - patch)),
        (max(0, w - patch), max(0, h - patch)),
    ]

    var cornerRgbs: [(Int, Int, Int)] = []
    var transparentPatches = 0

    for (ox, oy) in origins {
        var aSum = 0
        var rSum = 0
        var gSum = 0
        var bSum = 0
        var opaqueCount = 0
        var total = 0
        for dy in 0..<patch {
            let py = min(h - 1, oy + dy)
            for dx in 0..<patch {
                let px = min(w - 1, ox + dx)
                let i = (py * w + px) * 4
                let a = Int(buf[i + 3])
                aSum += a
                total += 1
                if a >= 32 {
                    rSum += min(255, (Int(buf[i]) * 255) / a)
                    gSum += min(255, (Int(buf[i + 1]) * 255) / a)
                    bSum += min(255, (Int(buf[i + 2]) * 255) / a)
                    opaqueCount += 1
                }
            }
        }
        let avgAlpha = total > 0 ? (aSum / total) : 0
        if avgAlpha < 32 || opaqueCount == 0 {
            transparentPatches += 1
        } else if avgAlpha >= 200 {
            cornerRgbs.append((rSum / opaqueCount, gSum / opaqueCount, bSum / opaqueCount))
        }
    }

    if transparentPatches == 4 {
        return CornerSummary(alreadyTransparent: true, uniformOpaque: false, avgColor: nil)
    }

    guard cornerRgbs.count == 4 else {
        return CornerSummary(alreadyTransparent: false, uniformOpaque: false, avgColor: nil)
    }

    var maxDist = 0.0
    for i in 0..<cornerRgbs.count {
        for j in (i + 1)..<cornerRgbs.count {
            let dr = Double(cornerRgbs[i].0 - cornerRgbs[j].0)
            let dg = Double(cornerRgbs[i].1 - cornerRgbs[j].1)
            let db = Double(cornerRgbs[i].2 - cornerRgbs[j].2)
            let d = sqrt(dr * dr + dg * dg + db * db)
            if d > maxDist { maxDist = d }
        }
    }

    let rAvg = cornerRgbs.reduce(0) { $0 + $1.0 } / 4
    let gAvg = cornerRgbs.reduce(0) { $0 + $1.1 } / 4
    let bAvg = cornerRgbs.reduce(0) { $0 + $1.2 } / 4
    return CornerSummary(
        alreadyTransparent: false,
        uniformOpaque: maxDist <= 34.0,
        avgColor: (rAvg, gAvg, bAvg)
    )
}

func runChromaFloodFillDeHalo(buf: inout [UInt8], width w: Int, height h: Int, keyColor: (Int, Int, Int), tolerance: Double, feather: Double = 20.0) {
    let (kr, kg, kb) = keyColor
    let total = w * h
    var visited = [Bool](repeating: false, count: total)
    var queue: [Int32] = []
    queue.reserveCapacity(min(total, w * 4 + h * 4))
    let maxDist = tolerance + feather

    @inline(__always)
    func tryVisit(_ px: Int, _ py: Int) {
        let p = py * w + px
        if visited[p] { return }
        let i = p * 4
        let a = Int(buf[i + 3])
        if a == 0 {
            visited[p] = true
            queue.append(Int32(p))
            return
        }
        let r = min(255, (Int(buf[i]) * 255) / a)
        let g = min(255, (Int(buf[i + 1]) * 255) / a)
        let b = min(255, (Int(buf[i + 2]) * 255) / a)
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
                let newA = Int(round(Double(a) * ratio))
                if newA <= 4 {
                    buf[i] = 0
                    buf[i + 1] = 0
                    buf[i + 2] = 0
                    buf[i + 3] = 0
                } else {
                    // Un-premultiply and strip keyColor bleed from semi-transparent boundary
                    let t = Double(newA) / 255.0
                    let rFg = max(0.0, min(255.0 * t, Double(r) - (1.0 - t) * Double(kr)))
                    let gFg = max(0.0, min(255.0 * t, Double(g) - (1.0 - t) * Double(kg)))
                    let bFg = max(0.0, min(255.0 * t, Double(b) - (1.0 - t) * Double(kb)))
                    buf[i] = UInt8(round(rFg))
                    buf[i + 1] = UInt8(round(gFg))
                    buf[i + 2] = UInt8(round(bFg))
                    buf[i + 3] = UInt8(newA)
                }
            }
        }
    }

    for x in 0..<w {
        tryVisit(x, 0)
        if h > 1 { tryVisit(x, h - 1) }
    }
    if h > 2 {
        for y in 1..<(h - 1) {
            tryVisit(0, y)
            if w > 1 { tryVisit(w - 1, y) }
        }
    }

    var head = 0
    while head < queue.count {
        let p = Int(queue[head])
        head += 1
        let x = p % w
        let y = p / w
        if x > 0 { tryVisit(x - 1, y) }
        if x + 1 < w { tryVisit(x + 1, y) }
        if y > 0 { tryVisit(x, y - 1) }
        if y + 1 < h { tryVisit(x, y + 1) }
    }

    // Extra 1px fringe pass on opaque pixels directly touching keyed transparency
    var fringeTargets: [Int] = []
    for y in 0..<h {
        for x in 0..<w {
            let p = y * w + x
            let i = p * 4
            let a = Int(buf[i + 3])
            guard a > 0 && a < 255 || (a == 255 && (
                (x > 0 && buf[(y * w + (x - 1)) * 4 + 3] == 0) ||
                (x + 1 < w && buf[(y * w + (x + 1)) * 4 + 3] == 0) ||
                (y > 0 && buf[((y - 1) * w + x) * 4 + 3] == 0) ||
                (y + 1 < h && buf[((y + 1) * w + x) * 4 + 3] == 0)
            )) else { continue }
            fringeTargets.append(p)
        }
    }
    for p in fringeTargets {
        let i = p * 4
        let a = Int(buf[i + 3])
        guard a > 0 else { continue }
        let r = min(255, (Int(buf[i]) * 255) / a)
        let g = min(255, (Int(buf[i + 1]) * 255) / a)
        let b = min(255, (Int(buf[i + 2]) * 255) / a)
        let dr = r - kr
        let dg = g - kg
        let db = b - kb
        let dist = sqrt(Double(dr * dr + dg * dg + db * db))
        if dist < maxDist + 36.0 {
            let damp = a == 255 ? 0.68 : 1.0
            let newA = max(0, min(255, Int(round(Double(a) * damp))))
            let t = Double(newA) / 255.0
            let rFg = max(0.0, min(255.0 * t, Double(r) - (1.0 - t) * Double(kr)))
            let gFg = max(0.0, min(255.0 * t, Double(g) - (1.0 - t) * Double(kg)))
            let bFg = max(0.0, min(255.0 * t, Double(b) - (1.0 - t) * Double(kb)))
            buf[i] = UInt8(round(rFg))
            buf[i + 1] = UInt8(round(gFg))
            buf[i + 2] = UInt8(round(bFg))
            buf[i + 3] = UInt8(newA)
        }
    }
}

func runVisionForegroundCutout(_ source: CGImage) -> CGImage? {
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
            let ctx = CIContext(options: [.useSoftwareRenderer: false])
            return ctx.createCGImage(ci, from: ci.extent)
        } catch {
            return nil
        }
    }
    return nil
}

func applyStickerOutline(_ source: CGImage, radius: Int = 6) -> CGImage? {
    guard let bitmap = makePremultipliedBitmap(source, maxDim: 360) else { return nil }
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

func cropOpaque(_ source: CGImage, alphaThreshold: UInt8 = 16) -> CGImage {
    guard let bitmap = makePremultipliedBitmap(source, maxDim: 512) else { return source }
    let buf = bitmap.bytes
    let w = bitmap.width
    let h = bitmap.height
    var minX = w
    var minY = h
    var maxX = -1
    var maxY = -1
    for y in 0..<h {
        for x in 0..<w {
            if buf[(y * w + x) * 4 + 3] > alphaThreshold {
                if x < minX { minX = x }
                if x > maxX { maxX = x }
                if y < minY { minY = y }
                if y > maxY { maxY = y }
            }
        }
    }
    var b = buf
    guard let full = makeCGImage(fromPremultipliedBytes: &b, width: w, height: h) else { return source }
    guard maxX >= minX && maxY >= minY else { return full }
    let rect = CGRect(x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1)
    return full.cropping(to: rect) ?? full
}

func resizeMax(_ source: CGImage, maxDim: Int) -> CGImage {
    let w = source.width
    let h = source.height
    guard max(w, h) > maxDim else { return source }
    guard let bmp = makePremultipliedBitmap(source, maxDim: maxDim) else { return source }
    var b = bmp.bytes
    return makeCGImage(fromPremultipliedBytes: &b, width: bmp.width, height: bmp.height) ?? source
}

guard let opts = parseArgs() else {
    fputs("Usage: petpet-clean-sprite <inputPath> <outputPngPath> [--mode auto|vision|chroma|none] [--sticker] [--tolerance 42]\n", stderr)
    exit(1)
}

let inputURL = URL(fileURLWithPath: opts.inputPath)
let outputURL = URL(fileURLWithPath: opts.outputPath)

guard let rawCG = loadCGImage(from: inputURL),
      let baseBmp = makePremultipliedBitmap(rawCG, maxDim: 512) else {
    fputs("Failed to decode input image: \(inputURL.path)\n", stderr)
    exit(1)
}

var buf = baseBmp.bytes
let w = baseBmp.width
let h = baseBmp.height
let corners = inspectCorners(buf: buf, width: w, height: h)

var workingImage: CGImage?
switch opts.mode {
case .none:
    workingImage = makeCGImage(fromPremultipliedBytes: &buf, width: w, height: h)
case .vision:
    if corners.alreadyTransparent {
        workingImage = makeCGImage(fromPremultipliedBytes: &buf, width: w, height: h)
    } else if let vis = runVisionForegroundCutout(rawCG) {
        workingImage = vis
    } else if let key = corners.avgColor {
        runChromaFloodFillDeHalo(buf: &buf, width: w, height: h, keyColor: key, tolerance: opts.tolerance)
        workingImage = makeCGImage(fromPremultipliedBytes: &buf, width: w, height: h)
    } else {
        workingImage = rawCG
    }
case .chroma:
    if !corners.alreadyTransparent, let key = corners.avgColor ?? Optional((255, 255, 255)) {
        runChromaFloodFillDeHalo(buf: &buf, width: w, height: h, keyColor: key, tolerance: opts.tolerance)
    }
    workingImage = makeCGImage(fromPremultipliedBytes: &buf, width: w, height: h)
case .auto:
    if corners.alreadyTransparent {
        workingImage = makeCGImage(fromPremultipliedBytes: &buf, width: w, height: h)
    } else if corners.uniformOpaque, let key = corners.avgColor {
        runChromaFloodFillDeHalo(buf: &buf, width: w, height: h, keyColor: key, tolerance: opts.tolerance)
        workingImage = makeCGImage(fromPremultipliedBytes: &buf, width: w, height: h)
    } else if let vis = runVisionForegroundCutout(rawCG) {
        workingImage = vis
    } else if let key = corners.avgColor {
        runChromaFloodFillDeHalo(buf: &buf, width: w, height: h, keyColor: key, tolerance: opts.tolerance)
        workingImage = makeCGImage(fromPremultipliedBytes: &buf, width: w, height: h)
    } else {
        workingImage = makeCGImage(fromPremultipliedBytes: &buf, width: w, height: h)
    }
}

guard let cutImg = workingImage else {
    fputs("Failed to process image.\n", stderr)
    exit(2)
}

var finalImg = cropOpaque(cutImg)
if opts.sticker {
    finalImg = resizeMax(finalImg, maxDim: 364)
    finalImg = applyStickerOutline(finalImg, radius: 6) ?? finalImg
} else {
    finalImg = resizeMax(finalImg, maxDim: 384)
}

let outDir = outputURL.deletingLastPathComponent()
try? FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

let rep = NSBitmapImageRep(cgImage: finalImg)
guard let pngData = rep.representation(using: .png, properties: [:]) else {
    fputs("Failed to encode output PNG.\n", stderr)
    exit(3)
}
try pngData.write(to: outputURL, options: .atomic)
exit(0)
