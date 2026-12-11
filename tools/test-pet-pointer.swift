import Foundation
import CoreGraphics

@main struct PointerRegionChecks {
    static func main() {
        let canvas = CGRect(x: 0, y: 0, width: 276, height: 200)
        let art = CGRect(x: 103, y: 42, width: 70, height: 100)
        let hit = PetPointerRegion.bounds(in: canvas, visualSize: 104, artwork: art)
        precondition(hit.contains(CGPoint(x: 138, y: 90)), "Pet body must remain interactive")
        precondition(!hit.contains(CGPoint(x: 80, y: 90)), "Transparent side padding must not capture clicks")
        precondition(!hit.contains(CGPoint(x: 138, y: 180)), "Transparent area above the pet must not capture clicks")
        let shifted = PetPointerRegion.bounds(in: canvas, visualSize: 104, artwork: art, offset: CGPoint(x: 35, y: 0))
        precondition(shifted.contains(CGPoint(x: 200, y: 90)), "Hit area must follow animation offsets")
        precondition(!shifted.contains(CGPoint(x: 105, y: 90)))
        let model = PetPointerRegion.bounds(in: canvas, visualSize: 104, artwork: nil)
        precondition(model.contains(CGPoint(x: 138, y: 94)), "3D pets must remain interactive")
        precondition(!model.contains(CGPoint(x: 15, y: 94)))
        print("Pet pointer region: 7 checks passed")
    }
}
