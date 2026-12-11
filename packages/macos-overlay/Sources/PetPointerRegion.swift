import Foundation
import CoreGraphics

// The interactive area follows the rendered pet, not the transparent overlay canvas.
enum PetPointerRegion {
    static func bounds(in canvas: CGRect, visualSize: CGFloat, artwork: CGRect?, offset: CGPoint = .zero) -> CGRect {
        let visible = artwork ?? CGRect(x: canvas.midX - visualSize / 2, y: 42, width: visualSize, height: visualSize)
        return visible.offsetBy(dx: offset.x, dy: offset.y).insetBy(dx: -4, dy: -4).intersection(canvas)
    }
}
