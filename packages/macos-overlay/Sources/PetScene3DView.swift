import AppKit
import ModelIO
import SceneKit
import SceneKit.ModelIO

enum Procedural3DPetPreset: String, CaseIterable {
    case claySlime3D = "clay-slime-3d"
    case voxelShiba3D = "voxel-shiba-3d"
    case clayCapy3D = "clay-capy-3d"
    case voxelCat3D = "voxel-cat-3d"
    case clayBunny3D = "clay-bunny-3d"
    case voxelDragon3D = "voxel-dragon-3d"

    var displayName: String {
        switch self {
        case .claySlime3D: return L10n.skinName(id: rawValue, fallback: "3D Clay Cloud Slime")
        case .voxelShiba3D: return L10n.skinName(id: rawValue, fallback: "3D Voxel Geek Shiba")
        case .clayCapy3D: return L10n.skinName(id: rawValue, fallback: "3D Clay Zen Capybara")
        case .voxelCat3D: return L10n.skinName(id: rawValue, fallback: "3D Voxel Terminal Cat")
        case .clayBunny3D: return L10n.skinName(id: rawValue, fallback: "3D Clay Mochi Bunny")
        case .voxelDragon3D: return L10n.skinName(id: rawValue, fallback: "3D Voxel Jade Dragon")
        }
    }

    var description: String {
        switch self {
        case .claySlime3D: return L10n.tr("pet3d.claySlimeDesc")
        case .voxelShiba3D: return L10n.tr("pet3d.voxelShibaDesc")
        case .clayCapy3D: return L10n.tr("pet3d.clayCapyDesc")
        case .voxelCat3D: return L10n.tr("pet3d.voxelCatDesc")
        case .clayBunny3D: return L10n.tr("pet3d.clayBunnyDesc")
        case .voxelDragon3D: return L10n.tr("pet3d.voxelDragonDesc")
        }
    }

    var theme: String { "原生真 3D 精选" }
}

final class PetScene3DView: SCNView {
    private var loadedSignature: String = ""
    private var actorRootNode = SCNNode()
    private var headPivotNode: SCNNode?
    private var tailPivotNode: SCNNode?
    private var leftEarNode: SCNNode?
    private var rightEarNode: SCNNode?
    private var leftPawNode: SCNNode?
    private var rightPawNode: SCNNode?
    private var leftWingNode: SCNNode?
    private var rightWingNode: SCNNode?
    private var orbitCharmNode: SCNNode?
    private var baseModelScale: CGFloat = 1.0
    private var baseCenterYOffset: CGFloat = 0.0

    override var isOpaque: Bool { false }

    override func hitTest(_ point: NSPoint) -> NSView? {
        return nil
    }

    override init(frame frameRect: NSRect, options: [String: Any]? = nil) {
        super.init(frame: frameRect, options: options)
        commonInit()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        commonInit()
    }

    private func commonInit() {
        wantsLayer = true
        layer?.isOpaque = false
        layer?.backgroundColor = NSColor.clear.cgColor
        backgroundColor = .clear
        allowsCameraControl = false
        autoenablesDefaultLighting = false
        antialiasingMode = .multisampling4X
        rendersContinuously = false
        isPlaying = false
        setupBaseScene()
    }

    private func setupBaseScene() {
        let s = SCNScene()
        s.background.contents = NSColor.clear

        let camNode = SCNNode()
        camNode.camera = SCNCamera()
        camNode.camera?.fieldOfView = 34
        camNode.camera?.zNear = 0.1
        camNode.camera?.zFar = 50.0
        camNode.position = SCNVector3(0, 0.12, 3.75)
        camNode.look(at: SCNVector3(0, 0.0, 0))
        s.rootNode.addChildNode(camNode)
        pointOfView = camNode

        Self.installStudioLighting(on: s.rootNode)

        actorRootNode = SCNNode()
        actorRootNode.name = "pet_actor_root"
        s.rootNode.addChildNode(actorRootNode)
        scene = s
    }

    static func installStudioLighting(on root: SCNNode) {
        let keyLight = SCNNode()
        keyLight.light = SCNLight()
        keyLight.light?.type = .directional
        keyLight.light?.intensity = 820
        keyLight.light?.color = NSColor(calibratedRed: 1.0, green: 0.97, blue: 0.92, alpha: 1.0)
        keyLight.eulerAngles = SCNVector3(-0.55, 0.58, 0)
        root.addChildNode(keyLight)

        let fillLight = SCNNode()
        fillLight.light = SCNLight()
        fillLight.light?.type = .omni
        fillLight.light?.intensity = 300
        fillLight.light?.color = NSColor(calibratedRed: 0.70, green: 0.86, blue: 1.0, alpha: 1.0)
        fillLight.position = SCNVector3(-2.1, 0.7, 2.2)
        root.addChildNode(fillLight)

        let rimLight = SCNNode()
        rimLight.light = SCNLight()
        rimLight.light?.type = .directional
        rimLight.light?.intensity = 340
        rimLight.light?.color = NSColor(calibratedRed: 1.0, green: 0.88, blue: 0.76, alpha: 1.0)
        rimLight.eulerAngles = SCNVector3(0.42, -2.55, 0)
        root.addChildNode(rimLight)

        let ambientLight = SCNNode()
        ambientLight.light = SCNLight()
        ambientLight.light?.type = .ambient
        ambientLight.light?.intensity = 240
        ambientLight.light?.color = NSColor(calibratedWhite: 0.94, alpha: 1.0)
        root.addChildNode(ambientLight)
    }

    func configureIfNeeded(skin: LoadedSkin) {
        let sig: String
        switch skin.kind {
        case let .procedural3D(preset):
            sig = "proc:\(preset.rawValue)"
        case let .externalModel3D(modelURL, _):
            sig = "ext:\(modelURL.path):\(Int(skin.modifiedAt.timeIntervalSince1970))"
        default:
            return
        }
        guard sig != loadedSignature else { return }
        loadedSignature = sig

        actorRootNode.childNodes.forEach { $0.removeFromParentNode() }
        headPivotNode = nil
        tailPivotNode = nil
        leftEarNode = nil
        rightEarNode = nil
        leftPawNode = nil
        rightPawNode = nil
        leftWingNode = nil
        rightWingNode = nil
        orbitCharmNode = nil
        baseModelScale = 1.0
        baseCenterYOffset = 0.0

        switch skin.kind {
        case let .procedural3D(preset):
            let rigged = Self.buildProceduralRig(preset: preset)
            actorRootNode.addChildNode(rigged.root)
            headPivotNode = rigged.headPivot
            tailPivotNode = rigged.tailPivot
            leftEarNode = rigged.leftEar
            rightEarNode = rigged.rightEar
            leftPawNode = rigged.leftPaw
            rightPawNode = rigged.rightPaw
            leftWingNode = rigged.leftWing
            rightWingNode = rigged.rightWing
            orbitCharmNode = rigged.orbitCharm

        case let .externalModel3D(modelURL, _):
            let loaded = Self.buildNormalizedExternalModel(url: modelURL)
            actorRootNode.addChildNode(loaded.holder)
            headPivotNode = loaded.headPivot
            baseModelScale = loaded.normScale
            baseCenterYOffset = loaded.centerYOffset

        default:
            break
        }
        needsDisplay = true
    }

    func applyPose(snapshot: ActiveOverlaySnapshot, pose: PetPose, animClock: Double, visualSize: CGFloat) {
        let sizeFactor = max(0.75, min(1.85, visualSize / 118.0))
        let posScale: CGFloat = 0.0115

        SCNTransaction.begin()
        SCNTransaction.animationDuration = 0
        SCNTransaction.disableActions = true

        actorRootNode.position = SCNVector3(
            pose.offsetX * posScale,
            (pose.offsetY * posScale) - 0.14 + baseCenterYOffset * 0.05,
            pose.depthOffsetZ * 0.008
        )
        let sx = pose.scaleX * sizeFactor * baseModelScale * (pose.flipX ? -1.0 : 1.0)
        let sy = pose.scaleY * sizeFactor * baseModelScale
        let sz = (1.0 + (pose.scaleX - 1.0) * 0.35) * sizeFactor * baseModelScale
        actorRootNode.scale = SCNVector3(sx, sy, sz)

        // Genuine 3D spatial Euler rotation driven by PetPose + state flair
        var rootYaw = pose.yawRadY + 0.16 * CGFloat(sin(animClock * 0.65))
        var rootPitch = pose.pitchRadX
        var rootRoll = -pose.bodyTiltRad

        if snapshot.state == .jumping && !snapshot.isSleeping {
            let cycle = animClock.truncatingRemainder(dividingBy: 1.25)
            if cycle >= 0.12 && cycle < 0.56 {
                let u = CGFloat((cycle - 0.12) / 0.44)
                rootYaw += sin(u * .pi * 2.0) * 1.15
            }
        }
        if snapshot.isSleeping {
            rootPitch += 0.14
            rootYaw = 0.18
            rootRoll = 0.05
        }

        actorRootNode.eulerAngles = SCNVector3(rootPitch, rootYaw, rootRoll)
        actorRootNode.opacity = max(0.05, min(1.0, pose.spriteAlpha))

        // Articulated sub-joint 3D animation (independent of root body)
        if let head = headPivotNode {
            var hy: CGFloat = 0
            var hx: CGFloat = 0
            var hz: CGFloat = 0
            if snapshot.isSleeping {
                hx = 0.22 + CGFloat(sin(animClock * 1.15)) * 0.04
                hz = 0.08
            } else {
                switch snapshot.state {
                case .idle:
                    hy = CGFloat(sin(animClock * 0.9)) * 0.24
                    hx = CGFloat(sin(animClock * 1.6)) * 0.06
                case .running:
                    hx = -0.14 + CGFloat(sin(animClock * 10.0)) * 0.04
                    hy = CGFloat(sin(animClock * 2.1)) * 0.10
                case .review:
                    hy = CGFloat(sin(animClock * 1.9)) * 0.34
                    hx = -0.06 + CGFloat(cos(animClock * 2.5)) * 0.05
                case .waiting:
                    hz = -0.26
                    hy = 0.20
                    hx = -0.05
                case .jumping:
                    hx = -0.12
                case .waving:
                    hz = CGFloat(sin(animClock * 4.8)) * 0.16
                    hy = 0.14
                case .failed:
                    hy = CGFloat(sin(animClock * 14.0)) * 0.22
                    hx = 0.16
                default:
                    hy = CGFloat(sin(animClock * 1.4)) * 0.18
                }
            }
            head.eulerAngles = SCNVector3(hx, hy, hz)
        }

        if let tail = tailPivotNode {
            let speed: Double = (snapshot.state == .jumping || snapshot.state == .waving) ? 8.5 : (snapshot.isSleeping ? 1.2 : 3.6)
            let amp: CGFloat = snapshot.isSleeping ? 0.08 : 0.32
            tail.eulerAngles = SCNVector3(
                -0.65 + CGFloat(cos(animClock * speed * 0.5)) * 0.08,
                0,
                CGFloat(sin(animClock * speed)) * amp
            )
        }

        if let lEar = leftEarNode, let rEar = rightEarNode {
            let twitch = snapshot.isSleeping ? 0.0 : CGFloat(pow(max(0.0, sin(animClock * 2.3)), 6.0)) * 0.18
            lEar.eulerAngles = SCNVector3(twitch, 0, 0.24 + twitch * 0.4)
            rEar.eulerAngles = SCNVector3(0, 0, -0.24 - twitch * 0.25)
        }

        if let lp = leftPawNode, let rp = rightPawNode {
            if snapshot.state == .running && !snapshot.isSleeping {
                let tap = CGFloat(sin(animClock * 14.0))
                lp.position.y = -0.34 + max(0, tap) * 0.045
                rp.position.y = -0.34 + max(0, -tap) * 0.045
            } else {
                lp.position.y = -0.34
                rp.position.y = -0.34
            }
        }

        if let charm = orbitCharmNode {
            let angle = CGFloat(animClock * 1.55)
            charm.position = SCNVector3(
                cos(angle) * 0.68,
                0.38 + sin(angle * 2.0) * 0.07,
                sin(angle) * 0.52
            )
            charm.eulerAngles = SCNVector3(0, angle * 1.4, 0.25)
        }

        if let lw = leftWingNode, let rw = rightWingNode {
            let wingSpeed: Double = (snapshot.state == .jumping || snapshot.state == .running) ? 10.5 : (snapshot.isSleeping ? 1.2 : 4.2)
            let wingAmp: CGFloat = snapshot.isSleeping ? 0.06 : ((snapshot.state == .jumping || snapshot.state == .running) ? 0.42 : 0.22)
            let flap = CGFloat(sin(animClock * wingSpeed)) * wingAmp
            lw.eulerAngles = SCNVector3(0.18, 0.28 + flap, 0.24 + flap * 0.5)
            rw.eulerAngles = SCNVector3(0.18, -0.28 - flap, -0.24 - flap * 0.5)
        }

        SCNTransaction.commit()
        needsDisplay = true
    }

    // MARK: - Thumbnail Offscreen Renderer

    static func renderThumbnail(kind: SkinKind, size: Int = 192) -> CGImage? {
        let scene = SCNScene()
        scene.background.contents = NSColor.clear

        let camNode = SCNNode()
        camNode.camera = SCNCamera()
        camNode.camera?.fieldOfView = 34
        camNode.position = SCNVector3(0.32, 0.14, 2.75)
        camNode.look(at: SCNVector3(0, 0.0, 0))
        scene.rootNode.addChildNode(camNode)

        installStudioLighting(on: scene.rootNode)

        let holder = SCNNode()
        switch kind {
        case let .procedural3D(preset):
            let rigged = buildProceduralRig(preset: preset)
            holder.addChildNode(rigged.root)
        case let .externalModel3D(modelURL, _):
            let loaded = buildNormalizedExternalModel(url: modelURL)
            loaded.holder.scale = SCNVector3(loaded.normScale, loaded.normScale, loaded.normScale)
            holder.addChildNode(loaded.holder)
        default:
            return nil
        }
        holder.eulerAngles = SCNVector3(0.06, -0.22, 0)
        scene.rootNode.addChildNode(holder)

        let renderer = SCNRenderer(device: nil, options: nil)
        renderer.scene = scene
        renderer.pointOfView = camNode
        let img = renderer.snapshot(atTime: 0, with: NSSize(width: size, height: size), antialiasingMode: .multisampling4X)
        var rect = NSRect(origin: .zero, size: img.size)
        return img.cgImage(forProposedRect: &rect, context: nil, hints: nil)
    }

    // MARK: - Procedural 3D Rigs (Scheme B)

    private struct ProceduralRig {
        let root: SCNNode
        let headPivot: SCNNode?
        let tailPivot: SCNNode?
        let leftEar: SCNNode?
        let rightEar: SCNNode?
        let leftPaw: SCNNode?
        let rightPaw: SCNNode?
        let leftWing: SCNNode?
        let rightWing: SCNNode?
        let orbitCharm: SCNNode?
    }

    private static func makePBR(color: NSColor, roughness: CGFloat, metalness: CGFloat = 0.04, transparency: CGFloat = 1.0) -> SCNMaterial {
        let m = SCNMaterial()
        m.lightingModel = .physicallyBased
        m.diffuse.contents = color
        m.roughness.contents = roughness
        m.metalness.contents = metalness
        m.transparency = transparency
        return m
    }

    private static func buildProceduralRig(preset: Procedural3DPetPreset) -> ProceduralRig {
        switch preset {
        case .claySlime3D:
            return buildClaySlime3D()
        case .voxelShiba3D:
            return buildVoxelShiba3D()
        case .clayCapy3D:
            return buildClayCapy3D()
        case .voxelCat3D:
            return buildVoxelCat3D()
        case .clayBunny3D:
            return buildClayBunny3D()
        case .voxelDragon3D:
            return buildVoxelDragon3D()
        }
    }

    private static func buildClaySlime3D() -> ProceduralRig {
        let root = SCNNode()

        let mintClay = makePBR(color: NSColor(calibratedRed: 0.24, green: 0.85, blue: 0.68, alpha: 1.0), roughness: 0.30, metalness: 0.04, transparency: 1.0)
        let darkEye = makePBR(color: NSColor(calibratedRed: 0.09, green: 0.10, blue: 0.15, alpha: 1.0), roughness: 0.06, metalness: 0.1)
        let glintMat = makePBR(color: .white, roughness: 0.04)
        glintMat.emission.contents = NSColor(calibratedWhite: 0.95, alpha: 0.5)
        let cheekMat = makePBR(color: NSColor(calibratedRed: 0.98, green: 0.54, blue: 0.64, alpha: 1.0), roughness: 0.45)
        let cloudMat = makePBR(color: NSColor(calibratedRed: 0.99, green: 0.98, blue: 0.97, alpha: 1.0), roughness: 0.55)
        let goldStar = makePBR(color: NSColor(calibratedRed: 1.0, green: 0.82, blue: 0.22, alpha: 1.0), roughness: 0.22, metalness: 0.45)

        let bodyGeo = SCNSphere(radius: 0.48)
        bodyGeo.segmentCount = 48
        bodyGeo.materials = [mintClay]
        let bodyNode = SCNNode(geometry: bodyGeo)
        bodyNode.scale = SCNVector3(1.12, 0.88, 1.04)
        root.addChildNode(bodyNode)

        let faceGroup = SCNNode()
        faceGroup.position = SCNVector3(0, 0.02, 0)
        root.addChildNode(faceGroup)

        for side: CGFloat in [-1, 1] {
            let eyeGeo = SCNSphere(radius: 0.072)
            eyeGeo.materials = [darkEye]
            let eye = SCNNode(geometry: eyeGeo)
            eye.scale = SCNVector3(1.0, 1.16, 0.72)
            eye.position = SCNVector3(side * 0.175, 0.03, 0.455)
            faceGroup.addChildNode(eye)

            let glintGeo = SCNSphere(radius: 0.024)
            glintGeo.materials = [glintMat]
            let glint = SCNNode(geometry: glintGeo)
            glint.position = SCNVector3(side * 0.175 - 0.02, 0.06, 0.502)
            faceGroup.addChildNode(glint)

            let cheekGeo = SCNSphere(radius: 0.068)
            cheekGeo.materials = [cheekMat]
            let cheek = SCNNode(geometry: cheekGeo)
            cheek.scale = SCNVector3(1.3, 0.65, 0.48)
            cheek.position = SCNVector3(side * 0.28, -0.08, 0.39)
            faceGroup.addChildNode(cheek)
        }

        // Cute 3D Smile
        let smileGeo = SCNTorus(ringRadius: 0.062, pipeRadius: 0.017)
        smileGeo.materials = [darkEye]
        let smile = SCNNode(geometry: smileGeo)
        smile.position = SCNVector3(0, -0.02, 0.435)
        smile.eulerAngles = SCNVector3(CGFloat.pi * 0.34, 0, 0)
        smile.scale = SCNVector3(1.0, 0.6, 0.6)
        faceGroup.addChildNode(smile)

        // Cloud Puff Crown on Head
        let puffCoords: [(CGFloat, CGFloat, CGFloat, CGFloat)] = [
            (0.0, 0.44, 0.02, 0.14),
            (-0.11, 0.40, 0.02, 0.105),
            (0.11, 0.40, 0.02, 0.105),
            (0.0, 0.41, -0.08, 0.10),
        ]
        for (px, py, pz, pr) in puffCoords {
            let puffGeo = SCNSphere(radius: pr)
            puffGeo.materials = [cloudMat]
            let p = SCNNode(geometry: puffGeo)
            p.position = SCNVector3(px, py, pz)
            faceGroup.addChildNode(p)
        }

        // Orbiting 3D Star Charm
        let charmRoot = SCNNode()
        let gemGeo = SCNOctahedronShape(radius: 0.085)
        gemGeo.materials = [goldStar]
        let gemNode = SCNNode(geometry: gemGeo)
        charmRoot.addChildNode(gemNode)
        charmRoot.position = SCNVector3(0.66, 0.36, 0.12)
        root.addChildNode(charmRoot)

        return ProceduralRig(
            root: root,
            headPivot: faceGroup,
            tailPivot: nil,
            leftEar: nil,
            rightEar: nil,
            leftPaw: nil,
            rightPaw: nil,
            leftWing: nil,
            rightWing: nil,
            orbitCharm: charmRoot
        )
    }

    private static func SCNOctahedronShape(radius r: CGFloat) -> SCNGeometry {
        let vertices: [SCNVector3] = [
            SCNVector3(0, r * 1.25, 0),
            SCNVector3(r, 0, 0),
            SCNVector3(0, 0, r),
            SCNVector3(-r, 0, 0),
            SCNVector3(0, 0, -r),
            SCNVector3(0, -r * 1.25, 0),
        ]
        let indices: [Int32] = [
            0, 1, 2,  0, 2, 3,  0, 3, 4,  0, 4, 1,
            5, 2, 1,  5, 3, 2,  5, 4, 3,  5, 1, 4,
        ]
        let src = SCNGeometrySource(vertices: vertices)
        let elem = SCNGeometryElement(indices: indices, primitiveType: .triangles)
        return SCNGeometry(sources: [src], elements: [elem])
    }

    private static func buildVoxelShiba3D() -> ProceduralRig {
        let root = SCNNode()

        let golden = makePBR(color: NSColor(calibratedRed: 0.96, green: 0.62, blue: 0.20, alpha: 1.0), roughness: 0.48)
        let cream = makePBR(color: NSColor(calibratedRed: 0.99, green: 0.96, blue: 0.89, alpha: 1.0), roughness: 0.52)
        let dark = makePBR(color: NSColor(calibratedRed: 0.11, green: 0.11, blue: 0.15, alpha: 1.0), roughness: 0.14, metalness: 0.1)
        let glint = makePBR(color: .white, roughness: 0.05)
        glint.emission.contents = NSColor(calibratedWhite: 0.95, alpha: 0.45)
        let blush = makePBR(color: NSColor(calibratedRed: 0.98, green: 0.52, blue: 0.58, alpha: 1.0), roughness: 0.5)
        let bandanaRed = makePBR(color: NSColor(calibratedRed: 0.92, green: 0.24, blue: 0.24, alpha: 1.0), roughness: 0.44)

        // Torso
        let torsoGeo = SCNBox(width: 0.46, height: 0.38, length: 0.48, chamferRadius: 0.055)
        torsoGeo.materials = [golden]
        let torso = SCNNode(geometry: torsoGeo)
        torso.position = SCNVector3(0, -0.18, -0.02)
        root.addChildNode(torso)

        // Cream chest bib
        let bibGeo = SCNBox(width: 0.30, height: 0.28, length: 0.08, chamferRadius: 0.03)
        bibGeo.materials = [cream]
        let bib = SCNNode(geometry: bibGeo)
        bib.position = SCNVector3(0, -0.19, 0.21)
        root.addChildNode(bib)

        // Red bandana collar
        let collarGeo = SCNBox(width: 0.50, height: 0.08, length: 0.52, chamferRadius: 0.035)
        collarGeo.materials = [bandanaRed]
        let collar = SCNNode(geometry: collarGeo)
        collar.position = SCNVector3(0, 0.02, -0.01)
        root.addChildNode(collar)

        // 4 Voxel Paws
        let pawGeo = SCNBox(width: 0.14, height: 0.16, length: 0.16, chamferRadius: 0.035)
        pawGeo.materials = [cream]
        let frontLeft = SCNNode(geometry: pawGeo)
        frontLeft.position = SCNVector3(-0.15, -0.34, 0.17)
        root.addChildNode(frontLeft)

        let frontRight = SCNNode(geometry: pawGeo)
        frontRight.position = SCNVector3(0.15, -0.34, 0.17)
        root.addChildNode(frontRight)

        for sx: CGFloat in [-0.15, 0.15] {
            let backPaw = SCNNode(geometry: pawGeo)
            backPaw.position = SCNVector3(sx, -0.34, -0.16)
            root.addChildNode(backPaw)
        }

        // Articulated Curled Tail on Back
        let tailPivot = SCNNode()
        tailPivot.position = SCNVector3(0, -0.12, -0.25)
        let tailSegGeo = SCNBox(width: 0.14, height: 0.28, length: 0.14, chamferRadius: 0.05)
        tailSegGeo.materials = [golden]
        let tailSeg = SCNNode(geometry: tailSegGeo)
        tailSeg.position = SCNVector3(0, 0.12, -0.05)
        tailPivot.addChildNode(tailSeg)
        let tailTipGeo = SCNBox(width: 0.13, height: 0.13, length: 0.13, chamferRadius: 0.05)
        tailTipGeo.materials = [cream]
        let tailTip = SCNNode(geometry: tailTipGeo)
        tailTip.position = SCNVector3(0, 0.24, 0.03)
        tailPivot.addChildNode(tailTip)
        root.addChildNode(tailPivot)

        // Articulated Head Pivot
        let headPivot = SCNNode()
        headPivot.position = SCNVector3(0, 0.24, 0.02)
        root.addChildNode(headPivot)

        let headGeo = SCNBox(width: 0.62, height: 0.50, length: 0.54, chamferRadius: 0.08)
        headGeo.materials = [golden]
        let headBox = SCNNode(geometry: headGeo)
        headPivot.addChildNode(headBox)

        let faceCreamGeo = SCNBox(width: 0.54, height: 0.24, length: 0.10, chamferRadius: 0.04)
        faceCreamGeo.materials = [cream]
        let faceCream = SCNNode(geometry: faceCreamGeo)
        faceCream.position = SCNVector3(0, -0.10, 0.24)
        headPivot.addChildNode(faceCream)

        // Protruding 3D Snout & Nose
        let snoutGeo = SCNBox(width: 0.22, height: 0.15, length: 0.16, chamferRadius: 0.045)
        snoutGeo.materials = [cream]
        let snout = SCNNode(geometry: snoutGeo)
        snout.position = SCNVector3(0, -0.09, 0.30)
        headPivot.addChildNode(snout)

        let noseGeo = SCNBox(width: 0.09, height: 0.06, length: 0.06, chamferRadius: 0.02)
        noseGeo.materials = [dark]
        let nose = SCNNode(geometry: noseGeo)
        nose.position = SCNVector3(0, -0.04, 0.37)
        headPivot.addChildNode(nose)

        // Eyes, Eyebrow Pips & Blush
        for side: CGFloat in [-1, 1] {
            let eyeGeo = SCNBox(width: 0.085, height: 0.10, length: 0.05, chamferRadius: 0.02)
            eyeGeo.materials = [dark]
            let eye = SCNNode(geometry: eyeGeo)
            eye.position = SCNVector3(side * 0.15, 0.03, 0.265)
            headPivot.addChildNode(eye)

            let pipGeo = SCNBox(width: 0.03, height: 0.03, length: 0.02, chamferRadius: 0.008)
            pipGeo.materials = [glint]
            let pip = SCNNode(geometry: pipGeo)
            pip.position = SCNVector3(side * 0.15 - 0.018, 0.055, 0.288)
            headPivot.addChildNode(pip)

            let browGeo = SCNBox(width: 0.08, height: 0.045, length: 0.04, chamferRadius: 0.015)
            browGeo.materials = [cream]
            let brow = SCNNode(geometry: browGeo)
            brow.position = SCNVector3(side * 0.15, 0.125, 0.265)
            headPivot.addChildNode(brow)

            let blushGeo = SCNBox(width: 0.095, height: 0.05, length: 0.04, chamferRadius: 0.015)
            blushGeo.materials = [blush]
            let blushNode = SCNNode(geometry: blushGeo)
            blushNode.position = SCNVector3(side * 0.23, -0.075, 0.265)
            headPivot.addChildNode(blushNode)
        }

        // Articulated Ears
        func makeEar(side: CGFloat) -> SCNNode {
            let pivot = SCNNode()
            pivot.position = SCNVector3(side * 0.21, 0.23, -0.02)
            let earOuterGeo = SCNCone(topRadius: 0.02, bottomRadius: 0.12, height: 0.22)
            earOuterGeo.materials = [golden]
            let earOuter = SCNNode(geometry: earOuterGeo)
            earOuter.position = SCNVector3(0, 0.08, 0)
            pivot.addChildNode(earOuter)
            let earInGeo = SCNCone(topRadius: 0.01, bottomRadius: 0.065, height: 0.14)
            earInGeo.materials = [cream]
            let earIn = SCNNode(geometry: earInGeo)
            earIn.position = SCNVector3(0, 0.07, 0.04)
            pivot.addChildNode(earIn)
            pivot.eulerAngles = SCNVector3(0, 0, -side * 0.24)
            return pivot
        }

        let leftEar = makeEar(side: -1)
        let rightEar = makeEar(side: 1)
        headPivot.addChildNode(leftEar)
        headPivot.addChildNode(rightEar)

        return ProceduralRig(
            root: root,
            headPivot: headPivot,
            tailPivot: tailPivot,
            leftEar: leftEar,
            rightEar: rightEar,
            leftPaw: frontLeft,
            rightPaw: frontRight,
            leftWing: nil,
            rightWing: nil,
            orbitCharm: nil
        )
    }

    private static func buildClayCapy3D() -> ProceduralRig {
        let root = SCNNode()

        let cocoaClay = makePBR(color: NSColor(calibratedRed: 0.62, green: 0.44, blue: 0.30, alpha: 1.0), roughness: 0.46)
        let darkSnout = makePBR(color: NSColor(calibratedRed: 0.44, green: 0.30, blue: 0.21, alpha: 1.0), roughness: 0.50)
        let darkEye = makePBR(color: NSColor(calibratedRed: 0.11, green: 0.09, blue: 0.08, alpha: 1.0), roughness: 0.12)
        let blush = makePBR(color: NSColor(calibratedRed: 0.96, green: 0.56, blue: 0.58, alpha: 1.0), roughness: 0.48)
        let yuzuOrange = makePBR(color: NSColor(calibratedRed: 0.98, green: 0.58, blue: 0.12, alpha: 1.0), roughness: 0.34)
        let leafGreen = makePBR(color: NSColor(calibratedRed: 0.22, green: 0.74, blue: 0.36, alpha: 1.0), roughness: 0.38)

        // Plump loaf capybara body
        let bodyGeo = SCNSphere(radius: 0.45)
        bodyGeo.materials = [cocoaClay]
        let body = SCNNode(geometry: bodyGeo)
        body.position = SCNVector3(0, -0.14, -0.02)
        body.scale = SCNVector3(1.06, 0.86, 1.16)
        root.addChildNode(body)

        // Four stubby tucked clay paws
        let pawGeo = SCNSphere(radius: 0.10)
        pawGeo.materials = [darkSnout]
        let fl = SCNNode(geometry: pawGeo)
        fl.position = SCNVector3(-0.20, -0.44, 0.24)
        fl.scale = SCNVector3(1.0, 0.75, 1.2)
        root.addChildNode(fl)
        let fr = SCNNode(geometry: pawGeo)
        fr.position = SCNVector3(0.20, -0.44, 0.24)
        fr.scale = SCNVector3(1.0, 0.75, 1.2)
        root.addChildNode(fr)
        for sx: CGFloat in [-0.21, 0.21] {
            let bp = SCNNode(geometry: pawGeo)
            bp.position = SCNVector3(sx, -0.44, -0.22)
            bp.scale = SCNVector3(1.0, 0.75, 1.2)
            root.addChildNode(bp)
        }

        // Articulated head pivot with signature boxy-round snout + yuzu fruit on top
        let headPivot = SCNNode()
        headPivot.position = SCNVector3(0, 0.24, 0.12)
        root.addChildNode(headPivot)

        let headGeo = SCNSphere(radius: 0.32)
        headGeo.materials = [cocoaClay]
        let headSphere = SCNNode(geometry: headGeo)
        headSphere.scale = SCNVector3(1.04, 0.94, 1.08)
        headPivot.addChildNode(headSphere)

        let snoutGeo = SCNBox(width: 0.36, height: 0.26, length: 0.32, chamferRadius: 0.10)
        snoutGeo.materials = [darkSnout]
        let snout = SCNNode(geometry: snoutGeo)
        snout.position = SCNVector3(0, -0.04, 0.22)
        headPivot.addChildNode(snout)

        // Calm half-closed eyes + dark nose line + blush
        for side: CGFloat in [-1, 1] {
            let eyeGeo = SCNBox(width: 0.095, height: 0.028, length: 0.04, chamferRadius: 0.012)
            eyeGeo.materials = [darkEye]
            let eye = SCNNode(geometry: eyeGeo)
            eye.position = SCNVector3(side * 0.145, 0.08, 0.295)
            headPivot.addChildNode(eye)

            let cheekGeo = SCNSphere(radius: 0.055)
            cheekGeo.materials = [blush]
            let cheek = SCNNode(geometry: cheekGeo)
            cheek.scale = SCNVector3(1.2, 0.65, 0.45)
            cheek.position = SCNVector3(side * 0.22, -0.02, 0.265)
            headPivot.addChildNode(cheek)
        }

        let noseGeo = SCNSphere(radius: 0.038)
        noseGeo.materials = [darkEye]
        let nose = SCNNode(geometry: noseGeo)
        nose.scale = SCNVector3(1.2, 0.8, 0.8)
        nose.position = SCNVector3(0, 0.02, 0.375)
        headPivot.addChildNode(nose)

        // Two rounded clay ears
        func makeRoundEar(side: CGFloat) -> SCNNode {
            let p = SCNNode()
            p.position = SCNVector3(side * 0.22, 0.23, -0.04)
            let earGeo = SCNSphere(radius: 0.082)
            earGeo.materials = [darkSnout]
            let ear = SCNNode(geometry: earGeo)
            ear.scale = SCNVector3(0.85, 1.0, 0.65)
            p.addChildNode(ear)
            return p
        }
        let lEar = makeRoundEar(side: -1)
        let rEar = makeRoundEar(side: 1)
        headPivot.addChildNode(lEar)
        headPivot.addChildNode(rEar)

        // Signature orange yuzu + green leaf balanced on top of head!
        let yuzuGeo = SCNSphere(radius: 0.12)
        yuzuGeo.materials = [yuzuOrange]
        let yuzu = SCNNode(geometry: yuzuGeo)
        yuzu.scale = SCNVector3(1.06, 0.90, 1.06)
        yuzu.position = SCNVector3(0, 0.35, 0.04)
        headPivot.addChildNode(yuzu)

        let leafGeo = SCNSphere(radius: 0.055)
        leafGeo.materials = [leafGreen]
        let leaf = SCNNode(geometry: leafGeo)
        leaf.scale = SCNVector3(1.3, 0.35, 0.65)
        leaf.position = SCNVector3(0.05, 0.46, 0.04)
        leaf.eulerAngles = SCNVector3(0, 0, 0.35)
        headPivot.addChildNode(leaf)

        return ProceduralRig(
            root: root,
            headPivot: headPivot,
            tailPivot: nil,
            leftEar: lEar,
            rightEar: rEar,
            leftPaw: fl,
            rightPaw: fr,
            leftWing: nil,
            rightWing: nil,
            orbitCharm: nil
        )
    }

    private static func buildVoxelCat3D() -> ProceduralRig {
        let root = SCNNode()

        let midnight = makePBR(color: NSColor(calibratedRed: 0.13, green: 0.16, blue: 0.23, alpha: 1.0), roughness: 0.42)
        let slateGray = makePBR(color: NSColor(calibratedRed: 0.24, green: 0.28, blue: 0.38, alpha: 1.0), roughness: 0.46)
        let emeraldEye = makePBR(color: NSColor(calibratedRed: 0.20, green: 0.88, blue: 0.62, alpha: 1.0), roughness: 0.12)
        emeraldEye.emission.contents = NSColor(calibratedRed: 0.10, green: 0.72, blue: 0.48, alpha: 0.45)
        let pinkEar = makePBR(color: NSColor(calibratedRed: 0.98, green: 0.58, blue: 0.68, alpha: 1.0), roughness: 0.48)
        let whiteGlint = makePBR(color: .white, roughness: 0.06)
        whiteGlint.emission.contents = NSColor(calibratedWhite: 0.95, alpha: 0.45)
        let keycapCyan = makePBR(color: NSColor(calibratedRed: 0.22, green: 0.74, blue: 0.97, alpha: 1.0), roughness: 0.30, metalness: 0.18)

        let torsoGeo = SCNBox(width: 0.44, height: 0.38, length: 0.44, chamferRadius: 0.055)
        torsoGeo.materials = [midnight]
        let torso = SCNNode(geometry: torsoGeo)
        torso.position = SCNVector3(0, -0.18, -0.02)
        root.addChildNode(torso)

        // Geek terminal badge on chest
        let badgeGeo = SCNBox(width: 0.26, height: 0.16, length: 0.06, chamferRadius: 0.02)
        badgeGeo.materials = [slateGray]
        let badge = SCNNode(geometry: badgeGeo)
        badge.position = SCNVector3(0, -0.17, 0.20)
        root.addChildNode(badge)

        let screenGeo = SCNBox(width: 0.18, height: 0.09, length: 0.03, chamferRadius: 0.01)
        screenGeo.materials = [keycapCyan]
        let screen = SCNNode(geometry: screenGeo)
        screen.position = SCNVector3(0, -0.17, 0.22)
        root.addChildNode(screen)

        let pawGeo = SCNBox(width: 0.13, height: 0.15, length: 0.15, chamferRadius: 0.035)
        pawGeo.materials = [slateGray]
        let fl = SCNNode(geometry: pawGeo)
        fl.position = SCNVector3(-0.14, -0.34, 0.16)
        root.addChildNode(fl)
        let fr = SCNNode(geometry: pawGeo)
        fr.position = SCNVector3(0.14, -0.34, 0.16)
        root.addChildNode(fr)
        for sx: CGFloat in [-0.14, 0.14] {
            let bp = SCNNode(geometry: pawGeo)
            bp.position = SCNVector3(sx, -0.34, -0.16)
            root.addChildNode(bp)
        }

        // Slender articulated black cat tail
        let tailPivot = SCNNode()
        tailPivot.position = SCNVector3(0, -0.18, -0.23)
        let tGeo = SCNBox(width: 0.10, height: 0.34, length: 0.10, chamferRadius: 0.04)
        tGeo.materials = [midnight]
        let tMesh = SCNNode(geometry: tGeo)
        tMesh.position = SCNVector3(0, 0.15, -0.04)
        tailPivot.addChildNode(tMesh)
        root.addChildNode(tailPivot)

        let headPivot = SCNNode()
        headPivot.position = SCNVector3(0, 0.23, 0.02)
        root.addChildNode(headPivot)

        let headGeo = SCNBox(width: 0.58, height: 0.46, length: 0.50, chamferRadius: 0.075)
        headGeo.materials = [midnight]
        headPivot.addChildNode(SCNNode(geometry: headGeo))

        for side: CGFloat in [-1, 1] {
            let eyeGeo = SCNBox(width: 0.10, height: 0.11, length: 0.04, chamferRadius: 0.02)
            eyeGeo.materials = [emeraldEye]
            let eye = SCNNode(geometry: eyeGeo)
            eye.position = SCNVector3(side * 0.14, 0.02, 0.245)
            headPivot.addChildNode(eye)

            let pipGeo = SCNBox(width: 0.032, height: 0.032, length: 0.02, chamferRadius: 0.008)
            pipGeo.materials = [whiteGlint]
            let pip = SCNNode(geometry: pipGeo)
            pip.position = SCNVector3(side * 0.14 - 0.02, 0.048, 0.262)
            headPivot.addChildNode(pip)
        }

        let noseGeo = SCNBox(width: 0.065, height: 0.045, length: 0.04, chamferRadius: 0.015)
        noseGeo.materials = [pinkEar]
        let nose = SCNNode(geometry: noseGeo)
        nose.position = SCNVector3(0, -0.055, 0.255)
        headPivot.addChildNode(nose)

        func makeCatEar(side: CGFloat) -> SCNNode {
            let p = SCNNode()
            p.position = SCNVector3(side * 0.19, 0.21, 0.0)
            let outer = SCNNode(geometry: SCNCone(topRadius: 0.018, bottomRadius: 0.11, height: 0.21))
            outer.geometry?.materials = [midnight]
            outer.position = SCNVector3(0, 0.08, 0)
            p.addChildNode(outer)
            let inner = SCNNode(geometry: SCNCone(topRadius: 0.01, bottomRadius: 0.06, height: 0.13))
            inner.geometry?.materials = [pinkEar]
            inner.position = SCNVector3(0, 0.07, 0.04)
            p.addChildNode(inner)
            p.eulerAngles = SCNVector3(0, 0, -side * 0.22)
            return p
        }
        let lEar = makeCatEar(side: -1)
        let rEar = makeCatEar(side: 1)
        headPivot.addChildNode(lEar)
        headPivot.addChildNode(rEar)

        return ProceduralRig(
            root: root,
            headPivot: headPivot,
            tailPivot: tailPivot,
            leftEar: lEar,
            rightEar: rEar,
            leftPaw: fl,
            rightPaw: fr,
            leftWing: nil,
            rightWing: nil,
            orbitCharm: nil
        )
    }

    private static func buildClayBunny3D() -> ProceduralRig {
        let root = SCNNode()

        let mochiWhite = makePBR(color: NSColor(calibratedRed: 0.99, green: 0.96, blue: 0.97, alpha: 1.0), roughness: 0.36)
        let rosePink = makePBR(color: NSColor(calibratedRed: 0.98, green: 0.56, blue: 0.68, alpha: 1.0), roughness: 0.42)
        let darkEye = makePBR(color: NSColor(calibratedRed: 0.10, green: 0.10, blue: 0.15, alpha: 1.0), roughness: 0.08)
        let glintMat = makePBR(color: .white, roughness: 0.04)
        glintMat.emission.contents = NSColor(calibratedWhite: 0.95, alpha: 0.45)
        let carrotOrange = makePBR(color: NSColor(calibratedRed: 0.98, green: 0.46, blue: 0.14, alpha: 1.0), roughness: 0.38)
        let leafGreen = makePBR(color: NSColor(calibratedRed: 0.24, green: 0.78, blue: 0.38, alpha: 1.0), roughness: 0.40)

        let bodyGeo = SCNSphere(radius: 0.38)
        bodyGeo.materials = [mochiWhite]
        let body = SCNNode(geometry: bodyGeo)
        body.position = SCNVector3(0, -0.20, 0)
        body.scale = SCNVector3(1.02, 0.92, 0.96)
        root.addChildNode(body)

        // Fluffy cotton tail on back
        let tailPivot = SCNNode()
        tailPivot.position = SCNVector3(0, -0.26, -0.35)
        let tailBall = SCNNode(geometry: SCNSphere(radius: 0.11))
        tailBall.geometry?.materials = [mochiWhite]
        tailPivot.addChildNode(tailBall)
        root.addChildNode(tailPivot)

        // Hugged mini carrot in front
        let carrotGeo = SCNCone(topRadius: 0.02, bottomRadius: 0.08, height: 0.24)
        carrotGeo.materials = [carrotOrange]
        let carrot = SCNNode(geometry: carrotGeo)
        carrot.position = SCNVector3(0, -0.20, 0.36)
        carrot.eulerAngles = SCNVector3(CGFloat.pi * 0.72, 0, -0.22)
        root.addChildNode(carrot)
        let topLeaf = SCNNode(geometry: SCNSphere(radius: 0.045))
        topLeaf.geometry?.materials = [leafGreen]
        topLeaf.position = SCNVector3(0.03, -0.10, 0.38)
        root.addChildNode(topLeaf)

        let pawGeo = SCNSphere(radius: 0.095)
        pawGeo.materials = [mochiWhite]
        let fl = SCNNode(geometry: pawGeo)
        fl.position = SCNVector3(-0.15, -0.24, 0.33)
        root.addChildNode(fl)
        let fr = SCNNode(geometry: pawGeo)
        fr.position = SCNVector3(0.15, -0.24, 0.33)
        root.addChildNode(fr)

        let headPivot = SCNNode()
        headPivot.position = SCNVector3(0, 0.22, 0.02)
        root.addChildNode(headPivot)

        let headGeo = SCNSphere(radius: 0.34)
        headGeo.materials = [mochiWhite]
        let head = SCNNode(geometry: headGeo)
        head.scale = SCNVector3(1.08, 0.92, 0.98)
        headPivot.addChildNode(head)

        for side: CGFloat in [-1, 1] {
            let eye = SCNNode(geometry: SCNSphere(radius: 0.056))
            eye.geometry?.materials = [darkEye]
            eye.position = SCNVector3(side * 0.135, 0.03, 0.305)
            headPivot.addChildNode(eye)

            let glint = SCNNode(geometry: SCNSphere(radius: 0.019))
            glint.geometry?.materials = [glintMat]
            glint.position = SCNVector3(side * 0.135 - 0.016, 0.052, 0.348)
            headPivot.addChildNode(glint)

            let cheek = SCNNode(geometry: SCNSphere(radius: 0.058))
            cheek.geometry?.materials = [rosePink]
            cheek.scale = SCNVector3(1.25, 0.65, 0.45)
            cheek.position = SCNVector3(side * 0.21, -0.05, 0.275)
            headPivot.addChildNode(cheek)
        }

        let nose = SCNNode(geometry: SCNSphere(radius: 0.026))
        nose.geometry?.materials = [rosePink]
        nose.position = SCNVector3(0, -0.02, 0.335)
        headPivot.addChildNode(nose)

        // Long floppy clay bunny ears
        func makeFloppyEar(side: CGFloat) -> SCNNode {
            let p = SCNNode()
            p.position = SCNVector3(side * 0.24, 0.22, 0.0)
            let earGeo = SCNCapsule(capRadius: 0.085, height: 0.40)
            earGeo.materials = [mochiWhite]
            let earMesh = SCNNode(geometry: earGeo)
            earMesh.position = SCNVector3(side * 0.04, -0.02, 0.02)
            p.addChildNode(earMesh)
            let innerGeo = SCNCapsule(capRadius: 0.048, height: 0.26)
            innerGeo.materials = [rosePink]
            let innerMesh = SCNNode(geometry: innerGeo)
            innerMesh.position = SCNVector3(side * 0.04, -0.03, 0.068)
            p.addChildNode(innerMesh)
            p.eulerAngles = SCNVector3(0.08, 0, side * 0.48)
            return p
        }
        let lEar = makeFloppyEar(side: -1)
        let rEar = makeFloppyEar(side: 1)
        headPivot.addChildNode(lEar)
        headPivot.addChildNode(rEar)

        return ProceduralRig(
            root: root,
            headPivot: headPivot,
            tailPivot: tailPivot,
            leftEar: lEar,
            rightEar: rEar,
            leftPaw: fl,
            rightPaw: fr,
            leftWing: nil,
            rightWing: nil,
            orbitCharm: nil
        )
    }

    private static func buildVoxelDragon3D() -> ProceduralRig {
        let root = SCNNode()

        let jadeGreen = makePBR(color: NSColor(calibratedRed: 0.09, green: 0.72, blue: 0.52, alpha: 1.0), roughness: 0.40)
        let mintBelly = makePBR(color: NSColor(calibratedRed: 0.86, green: 0.97, blue: 0.91, alpha: 1.0), roughness: 0.48)
        let goldHorn = makePBR(color: NSColor(calibratedRed: 0.98, green: 0.78, blue: 0.20, alpha: 1.0), roughness: 0.26, metalness: 0.35)
        let darkEye = makePBR(color: NSColor(calibratedRed: 0.09, green: 0.11, blue: 0.16, alpha: 1.0), roughness: 0.10)
        let whiteGlint = makePBR(color: .white, roughness: 0.05)
        whiteGlint.emission.contents = NSColor(calibratedWhite: 0.95, alpha: 0.45)

        let torso = SCNNode(geometry: SCNBox(width: 0.46, height: 0.40, length: 0.46, chamferRadius: 0.055))
        torso.geometry?.materials = [jadeGreen]
        torso.position = SCNVector3(0, -0.18, -0.02)
        root.addChildNode(torso)

        let belly = SCNNode(geometry: SCNBox(width: 0.30, height: 0.28, length: 0.08, chamferRadius: 0.03))
        belly.geometry?.materials = [mintBelly]
        belly.position = SCNVector3(0, -0.19, 0.20)
        root.addChildNode(belly)

        let pawGeo = SCNBox(width: 0.13, height: 0.15, length: 0.15, chamferRadius: 0.035)
        pawGeo.materials = [jadeGreen]
        let fl = SCNNode(geometry: pawGeo)
        fl.position = SCNVector3(-0.15, -0.34, 0.17)
        root.addChildNode(fl)
        let fr = SCNNode(geometry: pawGeo)
        fr.position = SCNVector3(0.15, -0.34, 0.17)
        root.addChildNode(fr)

        // Articulated flapping voxel dragon wings on back
        func makeWing(side: CGFloat) -> SCNNode {
            let pivot = SCNNode()
            pivot.position = SCNVector3(side * 0.22, -0.06, -0.18)
            let wingMesh = SCNNode(geometry: SCNBox(width: 0.28, height: 0.22, length: 0.05, chamferRadius: 0.02))
            wingMesh.geometry?.materials = [mintBelly]
            wingMesh.position = SCNVector3(side * 0.15, 0.08, -0.04)
            pivot.addChildNode(wingMesh)
            return pivot
        }
        let lWing = makeWing(side: -1)
        let rWing = makeWing(side: 1)
        root.addChildNode(lWing)
        root.addChildNode(rWing)

        // Dragon tail
        let tailPivot = SCNNode()
        tailPivot.position = SCNVector3(0, -0.22, -0.24)
        let tBase = SCNNode(geometry: SCNBox(width: 0.16, height: 0.16, length: 0.28, chamferRadius: 0.04))
        tBase.geometry?.materials = [jadeGreen]
        tBase.position = SCNVector3(0, 0.06, -0.12)
        tailPivot.addChildNode(tBase)
        let tSpikes = SCNNode(geometry: SCNBox(width: 0.08, height: 0.10, length: 0.10, chamferRadius: 0.02))
        tSpikes.geometry?.materials = [goldHorn]
        tSpikes.position = SCNVector3(0, 0.16, -0.18)
        tailPivot.addChildNode(tSpikes)
        root.addChildNode(tailPivot)

        let headPivot = SCNNode()
        headPivot.position = SCNVector3(0, 0.24, 0.04)
        root.addChildNode(headPivot)

        let headBox = SCNNode(geometry: SCNBox(width: 0.56, height: 0.44, length: 0.50, chamferRadius: 0.07))
        headBox.geometry?.materials = [jadeGreen]
        headPivot.addChildNode(headBox)

        let snoutBox = SCNNode(geometry: SCNBox(width: 0.36, height: 0.18, length: 0.18, chamferRadius: 0.045))
        snoutBox.geometry?.materials = [mintBelly]
        snoutBox.position = SCNVector3(0, -0.10, 0.24)
        headPivot.addChildNode(snoutBox)

        for side: CGFloat in [-1, 1] {
            let eye = SCNNode(geometry: SCNBox(width: 0.088, height: 0.105, length: 0.04, chamferRadius: 0.02))
            eye.geometry?.materials = [darkEye]
            eye.position = SCNVector3(side * 0.145, 0.04, 0.248)
            headPivot.addChildNode(eye)

            let glint = SCNNode(geometry: SCNBox(width: 0.03, height: 0.03, length: 0.02, chamferRadius: 0.008))
            glint.geometry?.materials = [whiteGlint]
            glint.position = SCNVector3(side * 0.145 - 0.018, 0.066, 0.264)
            headPivot.addChildNode(glint)
        }

        // Golden dragon horns
        func makeHorn(side: CGFloat) -> SCNNode {
            let p = SCNNode()
            p.position = SCNVector3(side * 0.16, 0.22, -0.02)
            let horn = SCNNode(geometry: SCNCone(topRadius: 0.015, bottomRadius: 0.075, height: 0.20))
            horn.geometry?.materials = [goldHorn]
            horn.position = SCNVector3(0, 0.08, 0)
            p.addChildNode(horn)
            p.eulerAngles = SCNVector3(-0.18, 0, -side * 0.24)
            return p
        }
        let lHorn = makeHorn(side: -1)
        let rHorn = makeHorn(side: 1)
        headPivot.addChildNode(lHorn)
        headPivot.addChildNode(rHorn)

        return ProceduralRig(
            root: root,
            headPivot: headPivot,
            tailPivot: tailPivot,
            leftEar: lHorn,
            rightEar: rHorn,
            leftPaw: fl,
            rightPaw: fr,
            leftWing: lWing,
            rightWing: rWing,
            orbitCharm: nil
        )
    }

    // MARK: - External USDZ / SCN / OBJ Loader (Scheme C)

    private static func buildNormalizedExternalModel(url: URL) -> (holder: SCNNode, headPivot: SCNNode?, normScale: CGFloat, centerYOffset: CGFloat) {
        let holder = SCNNode()
        var headFound: SCNNode?

        if let importedScene = try? SCNScene(url: url, options: [.checkConsistency: true]) {
            let children = importedScene.rootNode.childNodes
            for child in children {
                let cloned = child.clone()
                holder.addChildNode(cloned)
                if headFound == nil {
                    headFound = cloned.childNode(withName: "head_pivot", recursively: true)
                }
            }
        }

        if holder.childNodes.isEmpty {
            let mdlAsset = MDLAsset(url: url)
            let mdlScene = SCNScene(mdlAsset: mdlAsset)
            for child in mdlScene.rootNode.childNodes {
                holder.addChildNode(child.clone())
            }
        }

        let (minV, maxV) = holder.boundingBox
        let dx = max(0.001, maxV.x - minV.x)
        let dy = max(0.001, maxV.y - minV.y)
        let dz = max(0.001, maxV.z - minV.z)
        let maxDim = max(dx, max(dy, dz))
        let targetSpan: CGFloat = 1.28
        let normScale = maxDim > 0.01 ? (targetSpan / maxDim) : 1.0

        let cx = (minV.x + maxV.x) * 0.5
        let cy = (minV.y + maxV.y) * 0.5
        let cz = (minV.z + maxV.z) * 0.5

        for child in holder.childNodes {
            child.position = SCNVector3(
                child.position.x - cx,
                child.position.y - cy,
                child.position.z - cz
            )
        }

        return (holder, headFound, normScale, 0)
    }
}
