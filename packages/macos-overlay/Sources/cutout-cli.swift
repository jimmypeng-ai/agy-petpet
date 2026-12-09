import AppKit
import CoreImage
import Foundation
import Vision

let args = CommandLine.arguments
guard args.count >= 3 else {
    fputs("Usage: petpet-cutout <inputPath> <outputPngPath>\n", stderr)
    exit(1)
}

let inputURL = URL(fileURLWithPath: args[1])
let outputURL = URL(fileURLWithPath: args[2])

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

guard let cg = loadCGImage(from: inputURL) else {
    fputs("Failed to decode input image: \(inputURL.path)\n", stderr)
    exit(1)
}

if #available(macOS 14.0, *) {
    let request = VNGenerateForegroundInstanceMaskRequest()
    let handler = VNImageRequestHandler(cgImage: cg, options: [:])
    do {
        try handler.perform([request])
        guard let obs = request.results?.first, !obs.allInstances.isEmpty else {
            fputs("No foreground subject detected.\n", stderr)
            exit(2)
        }
        let pb = try obs.generateMaskedImage(
            ofInstances: obs.allInstances,
            from: handler,
            croppedToInstancesExtent: true
        )
        let ciImage = CIImage(cvPixelBuffer: pb)
        let ciCtx = CIContext(options: [.useSoftwareRenderer: false])
        guard let maskedCG = ciCtx.createCGImage(ciImage, from: ciImage.extent) else {
            fputs("Failed to render masked CGImage.\n", stderr)
            exit(3)
        }
        let rep = NSBitmapImageRep(cgImage: maskedCG)
        guard let pngData = rep.representation(using: .png, properties: [:]) else {
            fputs("Failed to encode PNG.\n", stderr)
            exit(3)
        }
        try pngData.write(to: outputURL, options: .atomic)
        exit(0)
    } catch {
        fputs("Vision cutout failed: \(error.localizedDescription)\n", stderr)
        exit(3)
    }
} else {
    fputs("macOS 14+ required for Vision foreground cutout.\n", stderr)
    exit(2)
}
