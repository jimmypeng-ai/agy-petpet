#!/usr/bin/env swift
import AppKit
import CoreGraphics
import Foundation
import ImageIO

let args = CommandLine.arguments
guard args.count >= 4 else {
    fputs("Usage: resize-sprite <inputPng> <outputPng> <canvasSize> [--pixel]\n", stderr)
    exit(2)
}

let inURL = URL(fileURLWithPath: args[1])
let outURL = URL(fileURLWithPath: args[2])
let canvasSize = max(64, min(512, Int(args[3]) ?? 320))
let isPixel = args.contains("--pixel")

guard let src = CGImageSourceCreateWithURL(inURL as CFURL, nil),
      let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
    fputs("Error: could not read image at \(inURL.path)\n", stderr)
    exit(1)
}

let srcW = cg.width
let srcH = cg.height
let cs = CGColorSpaceCreateDeviceRGB()

var pixels = [UInt8](repeating: 0, count: srcW * srcH * 4)
let drewSrc = pixels.withUnsafeMutableBytes { ptr -> Bool in
    guard let ctx = CGContext(
        data: ptr.baseAddress,
        width: srcW,
        height: srcH,
        bitsPerComponent: 8,
        bytesPerRow: srcW * 4,
        space: cs,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
    ) else { return false }
    ctx.clear(CGRect(x: 0, y: 0, width: srcW, height: srcH))
    ctx.draw(cg, in: CGRect(x: 0, y: 0, width: srcW, height: srcH))
    return true
}
guard drewSrc else { exit(1) }

var minX = srcW
var minY = srcH
var maxX = -1
var maxY = -1

for y in 0..<srcH {
    for x in 0..<srcW {
        let a = pixels[(y * srcW + x) * 4 + 3]
        if a > 10 {
            if x < minX { minX = x }
            if x > maxX { maxX = x }
            if y < minY { minY = y }
            if y > maxY { maxY = y }
        }
    }
}

let cropRect: CGRect
if maxX >= minX && maxY >= minY {
    let cw = maxX - minX + 1
    let ch = maxY - minY + 1
    cropRect = CGRect(x: minX, y: minY, width: cw, height: ch)
} else {
    cropRect = CGRect(x: 0, y: 0, width: srcW, height: srcH)
}

guard let cropped = cg.cropping(to: cropRect) else {
    fputs("Error: cropping failed\n", stderr)
    exit(1)
}

let cw = CGFloat(cropped.width)
let ch = CGFloat(cropped.height)
let maxBox = CGFloat(canvasSize) * 0.84
let scale = min(maxBox / max(1, cw), maxBox / max(1, ch))
let dw = round(cw * scale)
let dh = round(ch * scale)
let dx = round((CGFloat(canvasSize) - dw) / 2.0)
// Bottom-align near 92% height (CoreGraphics bottom-origin y=0.07 * canvasSize)
let dy = round(CGFloat(canvasSize) * 0.07)

var outBuf = [UInt8](repeating: 0, count: canvasSize * canvasSize * 4)
let outImage: CGImage? = outBuf.withUnsafeMutableBytes { ptr in
    guard let ctx = CGContext(
        data: ptr.baseAddress,
        width: canvasSize,
        height: canvasSize,
        bitsPerComponent: 8,
        bytesPerRow: canvasSize * 4,
        space: cs,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
    ) else { return nil }
    ctx.clear(CGRect(x: 0, y: 0, width: canvasSize, height: canvasSize))
    ctx.interpolationQuality = isPixel ? .none : .high
    ctx.draw(cropped, in: CGRect(x: dx, y: dy, width: dw, height: dh))
    return ctx.makeImage()
}

guard let finalCg = outImage,
      let dest = CGImageDestinationCreateWithURL(outURL as CFURL, "public.png" as CFString, 1, nil) else {
    fputs("Error: failed writing PNG\n", stderr)
    exit(1)
}
CGImageDestinationAddImage(dest, finalCg, nil)
guard CGImageDestinationFinalize(dest) else {
    fputs("Error: failed finalizing PNG\n", stderr)
    exit(1)
}
