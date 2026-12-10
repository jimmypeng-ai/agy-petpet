import AppKit
import CoreGraphics
import Foundation

// MARK: - Per-Pet Mouse Interaction Personalities

enum PetInteractionArchetype: String, CaseIterable {
    case takeoffFlight
    case zoomiesRun
    case bashfulShy
    case cozyPurrLoaf
    case electricZap
    case bubbleSplash
    case ghostPhase
    case zenLevitate
    case jellySlimeBounce
    case arcadeClickClack

    var displayName: String {
        switch self {
        case .takeoffFlight: return L10n.tr("arch.takeoffFlight")
        case .zoomiesRun: return L10n.tr("arch.zoomiesRun")
        case .bashfulShy: return L10n.tr("arch.bashfulShy")
        case .cozyPurrLoaf: return L10n.tr("arch.cozyPurrLoaf")
        case .electricZap: return L10n.tr("arch.electricZap")
        case .bubbleSplash: return L10n.tr("arch.bubbleSplash")
        case .ghostPhase: return L10n.tr("arch.ghostPhase")
        case .zenLevitate: return L10n.tr("arch.zenLevitate")
        case .jellySlimeBounce: return L10n.tr("arch.jellySlimeBounce")
        case .arcadeClickClack: return L10n.tr("arch.arcadeClickClack")
        }
    }

    static func defaultArchetype(skinId: String, displayName: String, theme: String?) -> PetInteractionArchetype {
        switch skinId {
        case "ember-sprite", "star-drake", "pixel-bot", "gpu-furnace", "alien-invader",
             "astro-bear", "moon-moth", "lantern-spirit", "jade-dragon", "voxel-dragon-3d":
            return .takeoffFlight
        case "shiba-coder", "sprout-dino", "tamago-chick", "cloud-qilin", "knit-corgi", "voxel-shiba-3d":
            return .zoomiesRun
        case "red-panda", "axolotl-axl", "mushroom-kin", "taiyaki-fish", "cream-hedgehog",
             "sakura-fox", "moon-rabbit", "clay-bunny-3d":
            return .bashfulShy
        case "cat-terminal", "calico-loaf", "honey-bee-cub", "dumpling-bun",
             "wool-lamb", "crochet-bear", "voxel-cat-3d":
            return .cozyPurrLoaf
        case "volt-bun", "cyber-octopus", "glitch-fox":
            return .electricZap
        case "aqua-shell", "boba-duck", "frost-pengu", "matcha-frog",
             "dream-whale", "lucky-koi", "plush-frog-hat":
            return .bubbleSplash
        case "ghost-shell", "witch-cat":
            return .ghostPhase
        case "capy-zen", "onigiri-san", "coffee-spirit", "crystal-deer",
             "bamboo-panda", "felt-owl", "clay-capy-3d":
            return .zenLevitate
        case "cloud-slime", "slime-king", "cloud-bunny", "pudding-pup", "plush-seal", "clay-slime-3d":
            return .jellySlimeBounce
        case "chest-mimic", "keycap-mech", "mecha-duck", "lion-dance-cub":
            return .arcadeClickClack
        default:
            break
        }

        let hay = "\(skinId) \(displayName) \(theme ?? "")".lowercased()
        if hay.contains("cat") || hay.contains("tabby") || hay.contains("meow") || hay.contains("猫") || hay.contains("喵") || hay.contains("虎斑") {
            return .cozyPurrLoaf
        }
        if hay.contains("pika") || hay.contains("volt") || hay.contains("electric") || hay.contains("皮卡") || hay.contains("电") {
            return .electricZap
        }
        if hay.contains("squirtle") || hay.contains("turtle") || hay.contains("duck") || hay.contains("aqua") || hay.contains("pengu") || hay.contains("杰尼") || hay.contains("龟") || hay.contains("鸭") || hay.contains("企鹅") {
            return .bubbleSplash
        }
        if hay.contains("ghost") || hay.contains("phantom") || hay.contains("shadow") || hay.contains("imp") || hay.contains("鬼") || hay.contains("幽灵") {
            return .ghostPhase
        }
        if hay.contains("slime") || hay.contains("jelly") || hay.contains("pudding") || hay.contains("史莱姆") || hay.contains("果冻") {
            return .jellySlimeBounce
        }
        if hay.contains("shiba") || hay.contains("dog") || hay.contains("fox") || hay.contains("dino") || hay.contains("柴") || hay.contains("狗") || hay.contains("犬") {
            return .zoomiesRun
        }
        if hay.contains("dragon") || hay.contains("drake") || hay.contains("bot") || hay.contains("bird") || hay.contains("龙") || hay.contains("飞") || hay.contains("火") {
            return .takeoffFlight
        }
        if hay.contains("zen") || hay.contains("capy") || hay.contains("coffee") || hay.contains("佛") || hay.contains("禅") {
            return .zenLevitate
        }

        let fallbackPool: [PetInteractionArchetype] = [.cozyPurrLoaf, .zoomiesRun, .bashfulShy, .bubbleSplash, .takeoffFlight]
        let sum = skinId.unicodeScalars.reduce(0) { $0 + Int($1.value) }
        return fallbackPool[sum % fallbackPool.count]
    }
}

enum PetLocomotionProfile: String, CaseIterable {
    case loafCalm
    case floatOrbit
    case jellyBounce
    case mechKeystroke
    case agileTrot
    case perchSnap

    static func defaultProfile(skinId: String, displayName: String, theme: String?) -> PetLocomotionProfile {
        switch skinId {
        case "jade-dragon", "star-drake", "ember-sprite", "ghost-shell", "witch-cat",
             "lantern-spirit", "moon-moth", "dream-whale", "coffee-spirit", "crystal-deer",
             "cloud-qilin", "voxel-dragon-3d":
            return .floatOrbit
        case "cloud-slime", "slime-king", "pudding-pup", "boba-duck", "dumpling-bun",
             "onigiri-san", "cloud-bunny", "clay-slime-3d", "clay-bunny-3d":
            return .jellyBounce
        case "keycap-mech", "pixel-bot", "gpu-furnace", "alien-invader", "mecha-duck",
             "chest-mimic", "cyber-octopus", "voxel-cat-3d":
            return .mechKeystroke
        case "shiba-coder", "knit-corgi", "red-panda", "sprout-dino", "sakura-fox",
             "glitch-fox", "lion-dance-cub", "moon-rabbit", "voxel-shiba-3d":
            return .agileTrot
        case "tamago-chick", "felt-owl", "frost-pengu", "mushroom-kin", "axolotl-axl",
             "matcha-frog", "plush-frog-hat", "lucky-koi", "honey-bee-cub", "taiyaki-fish",
             "aqua-shell", "volt-bun":
            return .perchSnap
        case "capy-zen", "cat-terminal", "calico-loaf", "wool-lamb", "crochet-bear",
             "bamboo-panda", "cream-hedgehog", "plush-seal", "clay-capy-3d":
            return .loafCalm
        default:
            break
        }

        let hay = "\(skinId) \(displayName) \(theme ?? "")".lowercased()
        if hay.contains("dragon") || hay.contains("ghost") || hay.contains("astro") || hay.contains("usdz") || hay.contains("龙") || hay.contains("幽灵") {
            return .floatOrbit
        }
        if hay.contains("slime") || hay.contains("jelly") || hay.contains("pudding") || hay.contains("史莱姆") {
            return .jellyBounce
        }
        if hay.contains("bot") || hay.contains("mech") || hay.contains("keycap") || hay.contains("gpu") {
            return .mechKeystroke
        }
        if hay.contains("shiba") || hay.contains("corgi") || hay.contains("fox") || hay.contains("dino") || hay.contains("柴") {
            return .agileTrot
        }
        if hay.contains("cat") || hay.contains("capy") || hay.contains("wool") || hay.contains("panda") || hay.contains("猫") {
            return .loafCalm
        }
        return .perchSnap
    }
}

struct ScreenRoomHints {
    var left: CGFloat = 220
    var right: CGFloat = 220
    var up: CGFloat = 220
}

// MARK: - Anime Acting Enums

enum PetSpecialTrick: Int, CaseIterable {
    case happyFlip = 0
    case shyWiggle = 1
    case idolCheer = 2
    case curiousTilt = 3

    var displayName: String {
        switch self {
        case .happyFlip: return L10n.tr("trick.happyFlip")
        case .shyWiggle: return L10n.tr("trick.shyWiggle")
        case .idolCheer: return L10n.tr("trick.idolCheer")
        case .curiousTilt: return L10n.tr("trick.curiousTilt")
        }
    }
}

enum PetIdleVignette: Int, CaseIterable {
    case lookAround = 0
    case stretchYawn = 1
    case humMelody = 2
    case drowsyNod = 3

    var displayName: String {
        switch self {
        case .lookAround: return L10n.tr("vignette.lookAround")
        case .stretchYawn: return L10n.tr("vignette.stretchYawn")
        case .humMelody: return L10n.tr("vignette.humMelody")
        case .drowsyNod: return L10n.tr("vignette.drowsyNod")
        }
    }
}

enum MangaEmote: Equatable {
    case none
    case question(alpha: CGFloat, tilt: CGFloat)
    case exclamation(alpha: CGFloat, popScale: CGFloat)
    case thinkingDots(clock: Double, alpha: CGFloat)
    case dizzyStarsAndSweat(clock: Double, alpha: CGFloat)
    case sleepBubble(breathPhase: CGFloat, alpha: CGFloat)
    case sweatDrops(clock: Double, alpha: CGFloat)
    case speedLines(dir: CGFloat, clock: Double, alpha: CGFloat)
    case lightningAura(clock: Double, alpha: CGFloat)
    case zenHalo(clock: Double, alpha: CGFloat)
    case shySteam(clock: Double, alpha: CGFloat)
}

enum PetParticleKind {
    case heart
    case sparkle
    case musicNote
    case sakura
    case dustPuff
    case confetti
    case codeMote
    case bubble
    case coin
    case jetFlame
}

struct PetParticle {
    var position: NSPoint
    var velocity: NSPoint
    var age: TimeInterval = 0
    var lifetime: TimeInterval
    var size: CGFloat
    var kind: PetParticleKind
    var phase: CGFloat
    var tintIndex: Int = 0
}

struct PetPose {
    var offsetX: CGFloat = 0
    var offsetY: CGFloat = 0
    var scaleX: CGFloat = 1.0
    var scaleY: CGFloat = 1.0
    var footShearX: CGFloat = 0
    var bodyTiltRad: CGFloat = 0
    var pitchRadX: CGFloat = 0
    var yawRadY: CGFloat = 0
    var depthOffsetZ: CGFloat = 0
    var sheenOffset: CGFloat = 0
    var flipX: Bool = false
    var blushAlpha: CGFloat = 0
    var spriteAlpha: CGFloat = 1.0
    var screenOffset: NSPoint = .zero
    var mangaEmote: MangaEmote = .none
    var airElevation: CGFloat { max(0, offsetY + max(0, screenOffset.y)) }
}

// MARK: - Supersampled Pixel Texture Cache

final class SupersampledSpriteCache {
    private var cache: [ObjectIdentifier: CGImage] = [:]
    private var insertionOrder: [ObjectIdentifier] = []
    private let maxEntries = 48

    func resolveCrispTexture(for source: CGImage) -> CGImage {
        let maxSide = max(source.width, source.height)
        if maxSide >= 512 {
            return source
        }
        let key = ObjectIdentifier(source)
        if let hit = cache[key] {
            return hit
        }

        let factor = max(2, min(8, 768 / max(1, maxSide)))
        let outW = source.width * factor
        let outH = source.height * factor
        let cs = CGColorSpaceCreateDeviceRGB()
        guard let ctx = CGContext(
            data: nil,
            width: outW,
            height: outH,
            bitsPerComponent: 8,
            bytesPerRow: 0,
            space: cs,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
        ) else {
            return source
        }
        ctx.clear(CGRect(x: 0, y: 0, width: outW, height: outH))
        ctx.interpolationQuality = .none
        ctx.draw(source, in: CGRect(x: 0, y: 0, width: outW, height: outH))
        guard let upscaled = ctx.makeImage() else {
            return source
        }

        if cache.count >= maxEntries, let oldest = insertionOrder.first {
            insertionOrder.removeFirst()
            cache.removeValue(forKey: oldest)
        }
        cache[key] = upscaled
        insertionOrder.append(key)
        return upscaled
    }
}

// MARK: - Pet Choreographer Engine

final class PetChoreographer {
    var activeArchetype: PetInteractionArchetype = .cozyPurrLoaf
    var activeLocomotionProfile: PetLocomotionProfile = .loafCalm

    // Primary & secondary overlapping springs
    // Tap / drag / rub reaction springs (zero continuous cursor-following warp)
    private var tiltSpring = SpringValue(value: 0, target: 0)
    private var squashSpring = SpringValue(value: 0, target: 0)
    private var liftSpring = SpringValue(value: 0, target: 0)
    private var hopSpring = SpringValue(value: 0, target: 0)
    private var sleepSpring = SpringValue(value: 0, target: 0)

    private var earFollowSpring = SpringValue(value: 0, target: 0)
    private var blushSpring = SpringValue(value: 0, target: 0)

    // Interaction & rub progression state
    private(set) var isDraggingPet = false
    private(set) var dragVelocityX: CGFloat = 0
    private(set) var dragVelocityY: CGFloat = 0
    private var lastDragSampleMouse: NSPoint = .zero
    private var lastDragSampleAt: Date = .distantPast

    private var lastTouchSamplePoint: NSPoint?
    private var lastActiveStrokeAt: Date = .distantPast
    private var lastContactParticleAt: Date = .distantPast
    private var lastSignatureTriggerAt: Date = .distantPast
    private var rubTravelDistance: CGFloat = 0
    private var lastStrokeSide: CGFloat = 1.0
    private var affectionHeat: CGFloat = 0
    private var touchParticleSeq: Int = 0

    // Special trick / signature / idle vignette playback
    private var lastIdleStartAt: Date = Date()
    private var nextVignetteAt: Date = Date().addingTimeInterval(10.0)
    private var activeVignette: (kind: PetIdleVignette, elapsed: TimeInterval, duration: TimeInterval, phaseFlag: Int)?
    private var activeTrick: (kind: PetSpecialTrick, elapsed: TimeInterval, duration: TimeInterval, phaseFlag: Int)?
    private var activeSignature: (
        kind: PetInteractionArchetype,
        elapsed: TimeInterval,
        duration: TimeInterval,
        dir: CGFloat,
        room: ScreenRoomHints,
        phaseFlag: Int
    )?
    private var nextTrickCursor: Int = 0
    private var tapCycleCounter: Int = 0
    private var lastWorkLoopCycle: Int = -1
    private var lastCodeSparkAt: TimeInterval = 0
    private var lastNoteSpawnAt: TimeInterval = 0

    private(set) var currentScreenOffset: NSPoint = .zero
    private(set) var particles: [PetParticle] = []

    var sleepProgress: CGFloat { sleepSpring.value }
    var activeSleepAmt: CGFloat { max(0, min(1, sleepSpring.value)) }
    var isRunningScreenExcursion: Bool {
        return activeSignature != nil && (abs(currentScreenOffset.x) > 0.2 || abs(currentScreenOffset.y) > 0.2)
    }

    var hasActiveAnimation: Bool {
        return isDraggingPet
            || activeSignature != nil
            || activeTrick != nil
            || activeVignette != nil
            || affectionHeat > 0.02
            || !tiltSpring.isSettled
            || !squashSpring.isSettled
            || !liftSpring.isSettled
            || !hopSpring.isSettled
            || !sleepSpring.isSettled
            || !earFollowSpring.isSettled
            || !blushSpring.isSettled
            || !particles.isEmpty
    }

    // MARK: - Triggers & Input Events

    func notifyStateChanged(from oldState: PetVisualState, to newState: PetVisualState, wasSleeping: Bool, isSleeping: Bool) {
        if wasSleeping && !isSleeping {
            squashSpring.velocity += 2.2
            hopSpring.velocity += 24.0
        }
        if newState == .idle && !isSleeping {
            if oldState != .idle || wasSleeping {
                lastIdleStartAt = Date()
                nextVignetteAt = Date().addingTimeInterval(Double.random(in: 8.5...14.0))
            }
        } else {
            activeVignette = nil
        }
        lastWorkLoopCycle = -1
    }

    func cancelScreenExcursion() {
        activeSignature = nil
        currentScreenOffset = .zero
    }

    func triggerSignatureReaction(
        _ archetype: PetInteractionArchetype,
        cursorSide: CGFloat,
        room: ScreenRoomHints,
        bounds: NSRect,
        petVisualSize: CGFloat
    ) {
        activeVignette = nil
        activeTrick = nil

        let preferredDir: CGFloat
        switch archetype {
        case .bashfulShy:
            if abs(cursorSide) > 0.15 {
                let away = cursorSide >= 0 ? -1.0 : 1.0
                let roomAvail = away > 0 ? room.right : room.left
                preferredDir = roomAvail >= 48 ? away : -away
            } else {
                preferredDir = (room.right >= room.left) ? 1.0 : -1.0
            }
        default:
            preferredDir = (room.right >= room.left) ? 1.0 : -1.0
        }

        let dur: TimeInterval
        switch archetype {
        case .takeoffFlight:
            dur = 2.15
            squashSpring.velocity -= 2.4
            spawnParticles(count: 4, kind: .jetFlame, around: nil, bounds: bounds, petVisualSize: petVisualSize, upwardBias: false)
        case .zoomiesRun:
            dur = 1.95
            spawnLandingDust(bounds: bounds)
        case .bashfulShy:
            dur = 1.80
            affectionHeat = 1.0
            hopSpring.velocity += 34.0
            spawnParticles(count: 3, kind: .heart, around: nil, bounds: bounds, petVisualSize: petVisualSize, upwardBias: true)
        case .cozyPurrLoaf:
            dur = 1.75
            affectionHeat = max(affectionHeat, 0.90)
            spawnParticles(count: 4, kind: .musicNote, around: nil, bounds: bounds, petVisualSize: petVisualSize, upwardBias: true)
        case .electricZap:
            dur = 1.45
            spawnParticles(count: 5, kind: .sparkle, around: nil, bounds: bounds, petVisualSize: petVisualSize, upwardBias: true)
        case .bubbleSplash:
            dur = 1.70
            spawnParticles(count: 5, kind: .bubble, around: nil, bounds: bounds, petVisualSize: petVisualSize, upwardBias: true)
        case .ghostPhase:
            dur = 1.80
            spawnParticles(count: 4, kind: .codeMote, around: nil, bounds: bounds, petVisualSize: petVisualSize, upwardBias: true)
        case .zenLevitate:
            dur = 2.10
            spawnParticles(count: 4, kind: .sparkle, around: nil, bounds: bounds, petVisualSize: petVisualSize, upwardBias: true)
        case .jellySlimeBounce:
            dur = 1.55
            spawnParticles(count: 4, kind: .bubble, around: nil, bounds: bounds, petVisualSize: petVisualSize, upwardBias: true)
        case .arcadeClickClack:
            dur = 1.45
            squashSpring.velocity -= 3.5
        }

        activeSignature = (
            kind: archetype,
            elapsed: 0,
            duration: dur,
            dir: preferredDir,
            room: room,
            phaseFlag: 0
        )
    }

    func triggerSpecialTrick(_ trick: PetSpecialTrick, bounds: NSRect, petVisualSize: CGFloat) {
        activeVignette = nil
        activeSignature = nil
        currentScreenOffset = .zero
        let dur: TimeInterval
        switch trick {
        case .happyFlip:
            dur = 0.88
            spawnParticles(count: 4, kind: .sparkle, around: nil, bounds: bounds, petVisualSize: petVisualSize, upwardBias: true)
        case .shyWiggle:
            dur = 1.15
            affectionHeat = max(affectionHeat, 0.72)
            spawnParticles(count: 3, kind: .heart, around: nil, bounds: bounds, petVisualSize: petVisualSize, upwardBias: true)
        case .idolCheer:
            dur = 1.28
            spawnParticles(count: 3, kind: .musicNote, around: nil, bounds: bounds, petVisualSize: petVisualSize, upwardBias: true)
        case .curiousTilt:
            dur = 1.10
            earFollowSpring.velocity += 2.6
        }
        activeTrick = (kind: trick, elapsed: 0, duration: dur, phaseFlag: 0)
    }

    func triggerNextSpecialTrick(bounds: NSRect, petVisualSize: CGFloat) {
        let all = PetSpecialTrick.allCases
        let chosen = all[nextTrickCursor % all.count]
        nextTrickCursor = (nextTrickCursor + 1) % all.count
        triggerSpecialTrick(chosen, bounds: bounds, petVisualSize: petVisualSize)
    }

    func triggerIdleVignette(_ vignette: PetIdleVignette) {
        guard activeTrick == nil && activeSignature == nil else { return }
        let dur: TimeInterval
        switch vignette {
        case .lookAround: dur = 2.4
        case .stretchYawn: dur = 2.15
        case .humMelody: dur = 2.2
        case .drowsyNod: dur = 2.6
        }
        activeVignette = (kind: vignette, elapsed: 0, duration: dur, phaseFlag: 0)
    }

    func triggerTapReaction(
        allowSpecialTrick: Bool,
        room: ScreenRoomHints,
        bounds: NSRect,
        petVisualSize: CGFloat
    ) {
        if allowSpecialTrick {
            tapCycleCounter = (tapCycleCounter + 1) % 2
            if tapCycleCounter == 1 || activeSignature == nil {
                triggerSignatureReaction(activeArchetype, cursorSide: lastStrokeSide, room: room, bounds: bounds, petVisualSize: petVisualSize)
            } else {
                triggerNextSpecialTrick(bounds: bounds, petVisualSize: petVisualSize)
            }
        } else {
            squashSpring.velocity += 3.2
            hopSpring.velocity += 34.0
            earFollowSpring.velocity -= 1.8
            spawnParticles(count: 3, kind: .sparkle, around: nil, bounds: bounds, petVisualSize: petVisualSize, upwardBias: true)
        }
    }

    func handleMouseDownOnPet() {
        cancelScreenExcursion()
        squashSpring.velocity -= 3.2
        earFollowSpring.velocity += 1.6
    }

    func beginDragTracking(mouse: NSPoint) {
        lastDragSampleMouse = mouse
        lastDragSampleAt = Date()
        dragVelocityX = 0
        dragVelocityY = 0
    }

    func updateDragTracking(mouse: NSPoint, startedDraggingNow: Bool) {
        let now = Date()
        let sampleDt = max(1.0 / 240.0, now.timeIntervalSince(lastDragSampleAt))
        let instVx = (mouse.x - lastDragSampleMouse.x) / CGFloat(sampleDt)
        let instVy = (mouse.y - lastDragSampleMouse.y) / CGFloat(sampleDt)
        dragVelocityX = dragVelocityX * 0.55 + instVx * 0.45
        dragVelocityY = dragVelocityY * 0.55 + instVy * 0.45
        lastDragSampleMouse = mouse
        lastDragSampleAt = now

        if startedDraggingNow {
            isDraggingPet = true
            activeVignette = nil
            activeTrick = nil
            cancelScreenExcursion()
            squashSpring.velocity += 1.8
        }
    }

    func endDragTracking(bounds: NSRect, petVisualSize: CGFloat) {
        isDraggingPet = false
        let dropImpact = min(7.2, max(3.6, abs(dragVelocityY) * 0.0035 + abs(dragVelocityX) * 0.0012 + 3.8))
        squashSpring.velocity = -dropImpact
        earFollowSpring.velocity += (dragVelocityX >= 0 ? -2.2 : 2.2)
        dragVelocityX = 0
        dragVelocityY = 0
        spawnLandingDust(bounds: bounds)
        if dropImpact > 5.0 {
            spawnParticles(count: 2, kind: .sparkle, around: nil, bounds: bounds, petVisualSize: petVisualSize, upwardBias: true)
        }
    }

    func clearTouchTargets() {
        lastTouchSamplePoint = nil
        rubTravelDistance = 0
    }

    func processHoverAndTouch(
        localPt: NSPoint,
        inTouchZone: Bool,
        isHoveringPet: Bool,
        dockIsIcons: Bool,
        isSleeping: Bool,
        state: PetVisualState,
        room: ScreenRoomHints,
        bounds: NSRect,
        petVisualSize: CGFloat,
        dt: TimeInterval,
        now: Date,
        onPettedTriggered: (() -> Void)?
    ) {
        _ = isHoveringPet
        _ = isSleeping
        _ = state
        _ = dt

        guard dockIsIcons && !isDraggingPet && inTouchZone && activeSignature == nil else {
            lastTouchSamplePoint = nil
            if now.timeIntervalSince(lastActiveStrokeAt) > 0.6 {
                rubTravelDistance = 0
            }
            return
        }

        let nx = max(-1.0, min(1.0, (localPt.x - bounds.midX) / max(28.0, petVisualSize * 0.46)))

        if let prevPt = lastTouchSamplePoint {
            let stepDist = hypot(localPt.x - prevPt.x, localPt.y - prevPt.y)
            if stepDist > 1.5 {
                lastActiveStrokeAt = now
                lastStrokeSide = nx
                let heatGain: CGFloat = (activeArchetype == .bashfulShy) ? 0.0036 : 0.0026
                affectionHeat = min(1.0, affectionHeat + CGFloat(stepDist) * heatGain)
                rubTravelDistance += min(45.0, stepDist)

                if now.timeIntervalSince(lastContactParticleAt) >= 0.20 {
                    lastContactParticleAt = now
                    touchParticleSeq += 1
                    let kind = contactParticleKind(for: activeArchetype, seq: touchParticleSeq)
                    spawnParticles(count: 1, kind: kind, around: localPt, bounds: bounds, petVisualSize: petVisualSize, upwardBias: false)
                }

                if rubTravelDistance >= 190.0 && now.timeIntervalSince(lastSignatureTriggerAt) > 2.2 {
                    rubTravelDistance = 0
                    lastSignatureTriggerAt = now
                    triggerSignatureReaction(
                        activeArchetype,
                        cursorSide: nx,
                        room: room,
                        bounds: bounds,
                        petVisualSize: petVisualSize
                    )
                    onPettedTriggered?()
                }
            }
        } else {
            lastActiveStrokeAt = now
        }
        lastTouchSamplePoint = localPt
    }

    private func contactParticleKind(for archetype: PetInteractionArchetype, seq: Int) -> PetParticleKind {
        switch archetype {
        case .takeoffFlight, .electricZap:
            return .sparkle
        case .zoomiesRun:
            return (seq % 2 == 0) ? .sparkle : .musicNote
        case .bashfulShy, .cozyPurrLoaf:
            return (seq % 2 == 0) ? .heart : .sakura
        case .bubbleSplash, .jellySlimeBounce:
            return .bubble
        case .ghostPhase:
            return .codeMote
        case .zenLevitate:
            return (seq % 2 == 0) ? .musicNote : .sparkle
        case .arcadeClickClack:
            return (seq % 3 == 0) ? .coin : .sparkle
        }
    }

    // MARK: - Frame Step

    func step(
        dt: TimeInterval,
        animClock: Double,
        snapshot: ActiveOverlaySnapshot,
        dockMode: DockMode,
        viewBounds: NSRect,
        petVisualSize: CGFloat
    ) {
        let now = Date()
        let decay = CGFloat(exp(-14.0 * dt))
        dragVelocityX *= decay
        dragVelocityY *= decay

        let isRubbingRecently = now.timeIntervalSince(lastActiveStrokeAt) < 0.35
        let keepingBlush = (activeTrick?.kind == .shyWiggle)
            || (activeSignature?.kind == .bashfulShy)
            || (activeSignature?.kind == .cozyPurrLoaf)
        if !isDraggingPet && !isRubbingRecently && !keepingBlush {
            affectionHeat = max(0, affectionHeat - CGFloat(dt) * 0.22)
        } else if keepingBlush {
            affectionHeat = max(affectionHeat, 0.85)
        }

        if isDraggingPet {
            let rawTilt = max(-0.34, min(0.34, -dragVelocityX * 0.00038))
            tiltSpring.target = rawTilt
            liftSpring.target = 1.0
        } else {
            tiltSpring.target = 0.0
            liftSpring.target = 0.0
        }

        // Overlapping ear/head secondary follow-through (drag/tap impulses only)
        earFollowSpring.target = tiltSpring.value * 0.52

        squashSpring.target = 0.0
        hopSpring.target = 0.0
        sleepSpring.target = snapshot.isSleeping ? 1.0 : 0.0
        blushSpring.target = affectionHeat > 0.22 ? min(1.0, (affectionHeat - 0.18) * 1.3) : 0.0

        tiltSpring.step(dt: dt, response: isDraggingPet ? 0.16 : 0.28, dampingFraction: isDraggingPet ? 0.72 : 0.54)
        squashSpring.step(dt: dt, response: 0.24, dampingFraction: 0.50)
        liftSpring.step(dt: dt, response: 0.20, dampingFraction: 0.78)
        hopSpring.step(dt: dt, response: 0.26, dampingFraction: 0.56)
        sleepSpring.step(dt: dt, response: 0.45, dampingFraction: 0.92)
        earFollowSpring.step(dt: dt, response: 0.28, dampingFraction: 0.58)
        blushSpring.step(dt: dt, response: 0.28, dampingFraction: 0.90)

        // Advance active per-pet signature reaction
        if var sig = activeSignature {
            sig.elapsed += dt
            let p = sig.elapsed
            switch sig.kind {
            case .takeoffFlight:
                if p >= 0.28 && p < 1.60 && Int((p * 12.0)) != sig.phaseFlag {
                    sig.phaseFlag = Int(p * 12.0)
                    let kind: PetParticleKind = (sig.phaseFlag % 3 == 0) ? .jetFlame : .sparkle
                    spawnParticles(count: 1, kind: kind, around: NSPoint(x: viewBounds.midX, y: 44), bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: false)
                }
            case .zoomiesRun:
                if p >= 0.98 && sig.phaseFlag == 0 {
                    sig.phaseFlag = 1
                    spawnLandingDust(bounds: viewBounds)
                }
            case .bashfulShy:
                if p >= 0.45 && sig.phaseFlag == 0 {
                    sig.phaseFlag = 1
                    spawnParticles(count: 3, kind: .heart, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                }
            case .cozyPurrLoaf:
                if p >= 0.50 && sig.phaseFlag == 0 {
                    sig.phaseFlag = 1
                    spawnParticles(count: 4, kind: .sakura, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                    spawnParticles(count: 3, kind: .heart, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                }
            case .electricZap:
                if p >= 0.30 && p < 1.08 && Int(p * 9.0) != sig.phaseFlag {
                    sig.phaseFlag = Int(p * 9.0)
                    spawnParticles(count: 2, kind: .sparkle, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: false)
                }
            case .bubbleSplash:
                if p >= 0.30 && p < 1.30 && Int(p * 7.0) != sig.phaseFlag {
                    sig.phaseFlag = Int(p * 7.0)
                    spawnParticles(count: 2, kind: .bubble, around: NSPoint(x: viewBounds.midX + sig.dir * 12, y: 44 + petVisualSize * 0.52), bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                }
            case .ghostPhase:
                if p >= 0.50 && sig.phaseFlag == 0 {
                    sig.phaseFlag = 1
                    spawnParticles(count: 4, kind: .codeMote, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                }
            case .zenLevitate:
                if p >= 0.40 && p < 1.70 && Int(p * 4.0) != sig.phaseFlag {
                    sig.phaseFlag = Int(p * 4.0)
                    spawnParticles(count: 2, kind: .sparkle, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                }
            case .jellySlimeBounce:
                if p >= 0.45 && Int(p * 3.0) != sig.phaseFlag {
                    sig.phaseFlag = Int(p * 3.0)
                    spawnLandingDust(bounds: viewBounds)
                    spawnParticles(count: 2, kind: .bubble, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                }
            case .arcadeClickClack:
                if p >= 0.22 && sig.phaseFlag == 0 {
                    sig.phaseFlag = 1
                    spawnParticles(count: 7, kind: .coin, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                }
            }

            if sig.elapsed >= sig.duration {
                activeSignature = nil
                currentScreenOffset = .zero
            } else {
                activeSignature = sig
            }
        }

        // Advance active special trick
        if var trick = activeTrick {
            trick.elapsed += dt
            switch trick.kind {
            case .happyFlip:
                if trick.elapsed >= 0.54 && trick.phaseFlag == 0 {
                    trick.phaseFlag = 1
                    spawnLandingDust(bounds: viewBounds)
                    spawnParticles(count: 4, kind: .confetti, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                }
            case .idolCheer:
                if trick.elapsed >= 0.55 && trick.phaseFlag == 0 {
                    trick.phaseFlag = 1
                    spawnParticles(count: 3, kind: .musicNote, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                } else if trick.elapsed >= 0.95 && trick.phaseFlag == 1 {
                    trick.phaseFlag = 2
                    spawnParticles(count: 4, kind: .sparkle, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                }
            case .shyWiggle:
                if trick.elapsed >= 0.40 && trick.phaseFlag == 0 {
                    trick.phaseFlag = 1
                    spawnParticles(count: 3, kind: .heart, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                }
            case .curiousTilt:
                break
            }
            if trick.elapsed >= trick.duration {
                activeTrick = nil
            } else {
                activeTrick = trick
            }
        }

        // Schedule and advance calm idle vignettes
        if !snapshot.isSleeping && snapshot.state == .idle && !isDraggingPet && dockMode == .icons && activeTrick == nil && activeSignature == nil && !isRubbingRecently {
            if var vig = activeVignette {
                vig.elapsed += dt
                if vig.kind == .stretchYawn && vig.elapsed >= 0.85 && vig.phaseFlag == 0 {
                    vig.phaseFlag = 1
                    spawnParticles(count: 3, kind: .sparkle, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                } else if vig.kind == .humMelody && animClock - lastNoteSpawnAt >= 0.55 {
                    lastNoteSpawnAt = animClock
                    spawnParticles(count: 1, kind: .musicNote, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                } else if vig.kind == .drowsyNod && vig.elapsed >= 1.92 && vig.phaseFlag == 0 {
                    vig.phaseFlag = 1
                    hopSpring.velocity += 58.0
                    squashSpring.velocity += 2.6
                }
                if vig.elapsed >= vig.duration {
                    activeVignette = nil
                    nextVignetteAt = now.addingTimeInterval(Double.random(in: 9.0...15.0))
                } else {
                    activeVignette = vig
                }
            } else if now >= nextVignetteAt {
                let idleAge = now.timeIntervalSince(lastIdleStartAt)
                let chosen: PetIdleVignette = (idleAge > 75 && Bool.random())
                    ? .drowsyNod
                    : (PetIdleVignette.allCases.randomElement() ?? .lookAround)
                triggerIdleVignette(chosen)
            }
        } else {
            activeVignette = nil
        }

        // Work-state ambient particles
        if !snapshot.isSleeping && !isDraggingPet && activeTrick == nil && activeSignature == nil {
            switch snapshot.state {
            case .running:
                if animClock - lastCodeSparkAt >= 0.95 {
                    lastCodeSparkAt = animClock
                    spawnParticles(count: 1, kind: .codeMote, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                }
            case .jumping:
                let cycle = Int(animClock / 1.25)
                let cycleFrac = animClock.truncatingRemainder(dividingBy: 1.25)
                if cycle != lastWorkLoopCycle && cycleFrac > 0.52 {
                    lastWorkLoopCycle = cycle
                    spawnLandingDust(bounds: viewBounds)
                    spawnParticles(count: 4, kind: .confetti, around: nil, bounds: viewBounds, petVisualSize: petVisualSize, upwardBias: true)
                }
            default:
                break
            }
        }

        // Step active particles
        if !particles.isEmpty {
            for i in particles.indices {
                particles[i].age += dt
                let kind = particles[i].kind
                if kind == .dustPuff {
                    let damp = CGFloat(exp(-5.0 * dt))
                    particles[i].position.x += particles[i].velocity.x * CGFloat(dt)
                    particles[i].position.y += particles[i].velocity.y * CGFloat(dt)
                    particles[i].velocity.x *= damp
                } else if kind == .sakura {
                    let sway = sin(CGFloat(particles[i].age) * 4.5 + particles[i].phase) * 0.45
                    particles[i].position.x += particles[i].velocity.x * CGFloat(dt) + sway
                    particles[i].position.y += particles[i].velocity.y * CGFloat(dt)
                } else if kind == .bubble {
                    let sway = sin(CGFloat(particles[i].age) * 5.0 + particles[i].phase) * 0.55
                    particles[i].position.x += particles[i].velocity.x * CGFloat(dt) + sway
                    particles[i].position.y += particles[i].velocity.y * CGFloat(dt)
                } else if kind == .confetti || kind == .coin {
                    particles[i].position.x += particles[i].velocity.x * CGFloat(dt)
                    particles[i].position.y += particles[i].velocity.y * CGFloat(dt)
                    particles[i].velocity.y -= 150.0 * CGFloat(dt)
                } else if kind == .jetFlame {
                    particles[i].position.x += particles[i].velocity.x * CGFloat(dt)
                    particles[i].position.y += particles[i].velocity.y * CGFloat(dt)
                } else {
                    let flutter = sin(CGFloat(particles[i].age) * 6.5 + particles[i].phase) * 0.28
                    particles[i].position.x += particles[i].velocity.x * CGFloat(dt) + flutter
                    particles[i].position.y += particles[i].velocity.y * CGFloat(dt)
                    particles[i].velocity.y *= CGFloat(exp(-1.25 * dt))
                }
            }
            particles.removeAll { $0.age >= $0.lifetime }
        }
    }

    // MARK: - Pose Composition

    func composePose(snapshot: ActiveOverlaySnapshot, animClock: Double, isGif: Bool) -> PetPose {
        var pose = PetPose()
        let state = snapshot.state
        let t = animClock

        // 1. Base State Choreography (3D Spatial Depth + Species-Specific Locomotion; zero pendulum sway)
        if snapshot.isSleeping {
            let sleepWave = CGFloat(sin(t * 1.15))
            pose.scaleY = 0.91 + sleepWave * 0.025
            pose.scaleX = 1.05 - sleepWave * 0.016
            pose.pitchRadX = 0.14 + sleepWave * 0.03
            pose.yawRadY = 0.08
            pose.depthOffsetZ = -4.0 + sleepWave * 2.0
            pose.mangaEmote = .sleepBubble(breathPhase: CGFloat(t * 1.15), alpha: activeSleepAmt)
        } else {
            switch state {
            case .idle:
                if !isGif {
                    let breath = CGFloat(sin(t * 1.65))
                    switch activeLocomotionProfile {
                    case .loafCalm:
                        pose.scaleY = 1.0 + breath * 0.018
                        pose.scaleX = 1.0 - breath * 0.010
                        pose.pitchRadX = breath * 0.055
                        pose.yawRadY = 0.06 * CGFloat(sin(t * 0.45))
                        pose.depthOffsetZ = breath * 3.5
                    case .floatOrbit:
                        pose.offsetY = 5.0 + CGFloat(sin(t * 1.55)) * 4.5
                        pose.depthOffsetZ = CGFloat(cos(t * 1.55)) * 8.0
                        pose.yawRadY = CGFloat(sin(t * 0.85)) * 0.18
                        pose.pitchRadX = CGFloat(cos(t * 1.55)) * 0.08
                    case .jellyBounce:
                        let pulse = CGFloat(pow(max(0.0, sin(t * 1.9)), 3.0))
                        pose.scaleY = 0.98 + pulse * 0.065
                        pose.scaleX = 1.02 - pulse * 0.045
                        pose.offsetY = pulse * 3.5
                        pose.pitchRadX = (pulse - 0.3) * 0.09
                        pose.depthOffsetZ = pulse * 6.0
                    case .mechKeystroke:
                        let step = floor(t * 0.65)
                        let frac = CGFloat((t * 0.65).truncatingRemainder(dividingBy: 1.0))
                        let snapYaw: CGFloat = (Int(step) % 2 == 0 ? 1.0 : -1.0) * 0.16 * min(1.0, frac * 4.5)
                        pose.yawRadY = snapYaw
                        pose.pitchRadX = (frac < 0.15) ? 0.07 : -0.02
                        pose.depthOffsetZ = 3.0
                    case .agileTrot:
                        pose.scaleY = 1.0 + breath * 0.016
                        pose.scaleX = 1.0 - breath * 0.008
                        pose.pitchRadX = -0.04 + breath * 0.05
                        pose.yawRadY = CGFloat(sin(t * 0.72)) * 0.14
                        pose.depthOffsetZ = 4.0 + breath * 3.0
                    case .perchSnap:
                        let cycle = t.truncatingRemainder(dividingBy: 4.4)
                        let snapAngle: CGFloat = cycle < 1.1 ? 0.20 : (cycle < 2.2 ? 0.0 : (cycle < 3.3 ? -0.18 : 0.0))
                        pose.scaleY = 1.0 + breath * 0.014
                        pose.yawRadY = snapAngle
                        pose.pitchRadX = (cycle < 1.1 || (cycle >= 2.2 && cycle < 3.3)) ? -0.06 : 0.02
                        pose.depthOffsetZ = breath * 2.5
                    }
                }
            case .running:
                let tapPhase = (t * 5.2).truncatingRemainder(dividingBy: 1.0)
                let tapWave = CGFloat(sin(tapPhase * .pi * 2.0))
                switch activeLocomotionProfile {
                case .floatOrbit:
                    pose.offsetY = 5.5 + CGFloat(sin(t * 3.2)) * 3.5
                    pose.pitchRadX = -0.14 + tapWave * 0.045
                    pose.yawRadY = CGFloat(sin(t * 1.9)) * 0.22
                    pose.depthOffsetZ = 8.0 + CGFloat(cos(t * 3.2)) * 5.0
                case .jellyBounce:
                    pose.scaleY = 1.0 + (tapWave > 0 ? 0.045 : -0.048)
                    pose.scaleX = 1.0 - (tapWave > 0 ? 0.032 : -0.036)
                    pose.offsetY = max(0, tapWave) * 4.0
                    pose.pitchRadX = -0.10 + tapWave * 0.07
                    pose.depthOffsetZ = max(0, tapWave) * 7.0
                case .mechKeystroke:
                    pose.offsetY = (tapWave > 0 ? -1.5 : 2.2)
                    pose.pitchRadX = (tapWave > 0 ? 0.14 : -0.08)
                    pose.yawRadY = CGFloat(sin(t * 1.4)) * 0.12
                    pose.depthOffsetZ = tapWave > 0 ? 8.0 : 2.0
                default:
                    pose.scaleY = 1.0 + (tapWave > 0 ? 0.022 : -0.024)
                    pose.scaleX = 1.0 - (tapWave > 0 ? 0.014 : -0.016)
                    pose.offsetY = tapWave > 0 ? 2.2 : 0
                    pose.pitchRadX = -0.12 + tapWave * 0.055
                    pose.yawRadY = CGFloat(sin(t * 1.8)) * 0.10
                    pose.depthOffsetZ = 5.0 + (tapWave > 0 ? 4.0 : 0.0)
                }
            case .review:
                let scan = CGFloat(sin(t * 1.45))
                let nod = CGFloat(cos(t * 2.9))
                switch activeLocomotionProfile {
                case .floatOrbit:
                    pose.offsetY = 6.0 + CGFloat(sin(t * 1.9)) * 3.2
                    pose.yawRadY = scan * 0.28
                    pose.pitchRadX = -0.08 + nod * 0.06
                    pose.depthOffsetZ = 8.0 + CGFloat(cos(t * 1.45)) * 4.5
                case .mechKeystroke:
                    let quantized = round(scan * 2.0) / 2.0
                    pose.yawRadY = quantized * 0.28
                    pose.pitchRadX = -0.09
                    pose.depthOffsetZ = 6.0
                default:
                    pose.yawRadY = scan * 0.24
                    pose.pitchRadX = -0.08 + nod * 0.055
                    pose.depthOffsetZ = 5.0 + nod * 3.0
                    pose.scaleY = 1.0 + CGFloat(cos(t * 1.6)) * 0.012
                }
                pose.mangaEmote = .thinkingDots(clock: t, alpha: 1.0)
            case .runningRight:
                let walkCycle = (t * 2.2).truncatingRemainder(dividingBy: 1.0)
                let hop = CGFloat(abs(sin(walkCycle * .pi * 2.0)))
                pose.offsetY = hop * (isGif ? 4.0 : 8.5)
                pose.offsetX = CGFloat(sin(walkCycle * .pi * 2.0)) * 3.0
                pose.yawRadY = 0.26
                pose.pitchRadX = -0.10 + hop * 0.08
                pose.depthOffsetZ = hop * 8.0
                if !isGif {
                    pose.scaleY = 1.0 + (hop - 0.35) * 0.055
                    pose.scaleX = 1.0 - (hop - 0.35) * 0.035
                }
            case .runningLeft:
                let walkCycle = (t * 2.2).truncatingRemainder(dividingBy: 1.0)
                let hop = CGFloat(abs(sin(walkCycle * .pi * 2.0)))
                pose.flipX = true
                pose.offsetY = hop * (isGif ? 4.0 : 8.5)
                pose.offsetX = -CGFloat(sin(walkCycle * .pi * 2.0)) * 3.0
                pose.yawRadY = -0.26
                pose.pitchRadX = -0.10 + hop * 0.08
                pose.depthOffsetZ = hop * 8.0
                if !isGif {
                    pose.scaleY = 1.0 + (hop - 0.35) * 0.055
                    pose.scaleX = 1.0 - (hop - 0.35) * 0.035
                }
            case .waiting:
                let cycle = t.truncatingRemainder(dividingBy: 2.6)
                if cycle < 0.65 {
                    let h = CGFloat(abs(sin((cycle / 0.65) * .pi * 2.0)))
                    pose.offsetY = h * 7.5
                    pose.scaleY = 1.0 + (h - 0.3) * 0.05
                    pose.scaleX = 1.0 - (h - 0.3) * 0.03
                    pose.pitchRadX = -h * 0.12
                    pose.depthOffsetZ = h * 9.0
                    pose.mangaEmote = .question(alpha: 1.0, tilt: 0.08)
                } else {
                    let holdIn = min(1.0, (cycle - 0.65) / 0.25)
                    let holdOut = cycle > 2.25 ? max(0.0, (2.6 - cycle) / 0.35) : 1.0
                    let amt = CGFloat(holdIn * holdOut)
                    pose.yawRadY = amt * 0.28
                    pose.pitchRadX = amt * 0.08
                    pose.bodyTiltRad = -amt * 0.10
                    pose.depthOffsetZ = amt * 6.0
                    pose.mangaEmote = .question(alpha: 1.0, tilt: -0.10 * amt)
                }
            case .jumping:
                let c = t.truncatingRemainder(dividingBy: 1.25)
                if c < 0.12 {
                    let k = CGFloat(c / 0.12)
                    pose.scaleX = 1.0 + 0.11 * k
                    pose.scaleY = 1.0 - 0.12 * k
                    pose.pitchRadX = 0.16 * k
                    pose.depthOffsetZ = -5.0 * k
                } else if c < 0.52 {
                    let u = CGFloat((c - 0.12) / 0.40)
                    let arc = sin(u * .pi)
                    pose.offsetY = arc * 21.0
                    pose.scaleX = 1.0 - 0.05 * arc
                    pose.scaleY = 1.0 + 0.07 * arc
                    pose.yawRadY = sin(u * .pi * 2.0) * 0.34
                    pose.pitchRadX = -0.14 * arc
                    pose.depthOffsetZ = arc * 16.0
                } else if c < 0.72 {
                    let u = CGFloat((c - 0.52) / 0.20)
                    let sq = sin(u * .pi)
                    pose.scaleX = 1.0 + 0.10 * sq
                    pose.scaleY = 1.0 - 0.10 * sq
                    pose.pitchRadX = 0.12 * sq
                } else {
                    let u = CGFloat((c - 0.72) / 0.53)
                    let settle = sin(u * .pi * 2.0) * (1.0 - u)
                    pose.yawRadY = settle * 0.16
                }
            case .waving:
                let wave = CGFloat(sin(t * 4.8))
                pose.yawRadY = wave * 0.24
                pose.pitchRadX = 0.06
                pose.bodyTiltRad = -wave * 0.045
                pose.offsetY = abs(wave) * 3.5
                pose.depthOffsetZ = abs(wave) * 8.0
            case .failed:
                let cycle = t.truncatingRemainder(dividingBy: 2.2)
                pose.scaleY = 0.93
                pose.scaleX = 1.05
                pose.pitchRadX = 0.14
                pose.depthOffsetZ = -8.0
                if cycle < 0.55 {
                    let env = CGFloat(1.0 - cycle / 0.55)
                    let sh = CGFloat(sin(cycle * 36.0)) * env
                    pose.offsetX = sh * 4.5
                    pose.yawRadY = sh * 0.26
                }
                pose.mangaEmote = .dizzyStarsAndSweat(clock: t, alpha: 1.0)
            }
        }

        // 2. Idle Vignette Overlay (3D Gaze / Stretch / Sniff / Drowsy Nod; zero pendulum sway)
        if let vig = activeVignette, !snapshot.isSleeping, state == .idle, !isDraggingPet {
            let p = vig.elapsed
            switch vig.kind {
            case .lookAround:
                let wave: CGFloat
                if p < 0.85 {
                    wave = -CGFloat(sin((p / 0.85) * .pi)) * 0.9
                } else if p < 1.15 {
                    wave = 0
                } else {
                    wave = CGFloat(sin(((p - 1.15) / 1.25) * .pi)) * 0.9
                }
                pose.yawRadY += wave * 0.34
                pose.pitchRadX += 0.04 * abs(wave)
            case .stretchYawn:
                if p < 0.35 {
                    let u = CGFloat(sin((p / 0.35) * (.pi / 2)))
                    pose.scaleX += 0.07 * u
                    pose.scaleY -= 0.07 * u
                    pose.pitchRadX += 0.14 * u
                } else if p < 1.35 {
                    let u = CGFloat(sin(((p - 0.35) / 1.0) * .pi))
                    pose.scaleX -= 0.08 * u
                    pose.scaleY += 0.11 * u
                    pose.pitchRadX -= 0.18 * u
                    pose.depthOffsetZ += 10.0 * u
                }
            case .humMelody:
                let u = CGFloat(p / vig.duration)
                let env = sin(u * .pi)
                let beat = CGFloat(sin(p * 6.4)) * env
                pose.pitchRadX += beat * 0.12
                pose.yawRadY += CGFloat(cos(p * 3.2)) * 0.18 * env
                pose.offsetY += abs(beat) * 3.5
                pose.depthOffsetZ += abs(beat) * 5.0
            case .drowsyNod:
                if p < 1.85 {
                    let nod = CGFloat(max(0, sin((p / 0.925) * .pi)))
                    pose.scaleY -= 0.065 * nod
                    pose.scaleX += 0.045 * nod
                    pose.pitchRadX += 0.24 * nod
                    pose.depthOffsetZ -= 6.0 * nod
                } else {
                    let wakeFade = CGFloat(max(0, 1.0 - (p - 1.85) / 0.75))
                    pose.pitchRadX -= 0.12 * wakeFade
                    pose.mangaEmote = .exclamation(alpha: wakeFade, popScale: 1.0 + 0.15 * wakeFade)
                }
            }
        }

        // 3. Special Trick Choreography Override
        if let trick = activeTrick, !isDraggingPet {
            let p = trick.elapsed
            switch trick.kind {
            case .happyFlip:
                if p < 0.12 {
                    let u = CGFloat(p / 0.12)
                    pose.scaleX = 1.0 + 0.12 * u
                    pose.scaleY = 1.0 - 0.14 * u
                } else if p < 0.56 {
                    let u = CGFloat((p - 0.12) / 0.44)
                    let arc = sin(u * .pi)
                    let easedSpin = u * u * (3.0 - 2.0 * u)
                    pose.offsetY = arc * 26.0
                    pose.bodyTiltRad = easedSpin * .pi * 2.0
                    pose.scaleX = 0.95
                    pose.scaleY = 1.06
                } else {
                    let u = CGFloat((p - 0.56) / 0.32)
                    let settle = sin(u * .pi) * (1.0 - u)
                    pose.scaleX = 1.0 + 0.11 * settle
                    pose.scaleY = 1.0 - 0.11 * settle
                }
            case .shyWiggle:
                let u = CGFloat(p / trick.duration)
                let env = sin(u * .pi)
                let wig = CGFloat(sin(p * 14.0)) * env
                pose.scaleX = 1.0 + 0.05 * env
                pose.scaleY = 1.0 - 0.06 * env
                pose.footShearX = wig * 0.095
                pose.bodyTiltRad = -wig * 0.07
                pose.blushAlpha = max(pose.blushAlpha, env)
            case .idolCheer:
                let beat = CGFloat(abs(sin(p * 7.5)))
                let sway = CGFloat(sin(p * 5.0))
                pose.offsetY = beat * 11.0
                pose.footShearX = sway * 0.08
                pose.bodyTiltRad = -sway * 0.10
                pose.scaleY = 1.0 + (beat - 0.3) * 0.06
            case .curiousTilt:
                let u = CGFloat(p / trick.duration)
                let fadeIn = min(1.0, p / 0.16)
                let tailOver = max(0.0, p - 0.85)
                let fadeOut = max(0.0, 1.0 - tailOver / 0.25)
                let env = CGFloat(fadeIn * fadeOut)
                pose.footShearX = 0.11 * env
                pose.bodyTiltRad = -0.22 * env + sin(u * .pi * 3.0) * 0.025 * env
                pose.mangaEmote = .question(alpha: env, tilt: -0.14 * env)
            }
        }

        // 4. Per-Pet Signature Archetype Reaction (10 Unique Experiences!)
        if let sig = activeSignature, !isDraggingPet {
            applySignaturePose(sig: sig, animClock: t, pose: &pose)
        }
        currentScreenOffset = pose.screenOffset

        // 5. Drag Dangle & Shaking Flustered Sweat
        if isDraggingPet {
            let dangle = CGFloat(sin(t * 10.5)) * 0.032
            pose.footShearX = dangle
            if abs(dragVelocityX) > 680 {
                pose.mangaEmote = .sweatDrops(clock: t, alpha: 0.95)
            }
        }

        // 6. Couple Drag & Signature Physics (zero continuous cursor-following warp)
        let lift = max(0, liftSpring.value)
        let sq = max(-0.28, min(0.28, squashSpring.value))
        let hopY = max(-6.0, hopSpring.value)

        pose.offsetY += lift * 6.0 + hopY
        pose.scaleX *= (1.0 - sq * 0.65) * (1.0 - 0.05 * lift)
        pose.scaleY *= (1.0 + sq) * (1.0 + 0.065 * lift)
        pose.bodyTiltRad += tiltSpring.value - earFollowSpring.value * 0.18
        pose.yawRadY = max(-0.48, min(0.48, pose.yawRadY + tiltSpring.value * 0.65))
        pose.pitchRadX = max(-0.34, min(0.34, pose.pitchRadX + (isDraggingPet ? max(-0.22, min(0.22, -dragVelocityY * 0.00024)) : 0) + lift * 0.08))
        pose.depthOffsetZ += lift * 14.0
        pose.sheenOffset = max(-1.0, min(1.0, pose.yawRadY * 2.1 - pose.pitchRadX * 0.75))
        pose.blushAlpha = max(pose.blushAlpha, blushSpring.value)

        return pose
    }

    private func applySignaturePose(
        sig: (kind: PetInteractionArchetype, elapsed: TimeInterval, duration: TimeInterval, dir: CGFloat, room: ScreenRoomHints, phaseFlag: Int),
        animClock: Double,
        pose: inout PetPose
    ) {
        let p = sig.elapsed
        let d = sig.duration
        let dir = sig.dir
        let availHoriz = max(0.0, (dir > 0 ? sig.room.right : sig.room.left) - 24.0)
        let maxRunDist = min(185.0, availHoriz)
        let maxFlyHeight = min(160.0, max(54.0, sig.room.up - 24.0))

        switch sig.kind {
        case .takeoffFlight:
            if p < 0.28 {
                let u = CGFloat(p / 0.28)
                pose.scaleX = 1.0 + 0.15 * u
                pose.scaleY = 1.0 - 0.17 * u
            } else if p < 1.60 {
                let u = CGFloat((p - 0.28) / 1.32)
                let flyArch = sin(u * .pi)
                let bank = sin(u * .pi * 2.0)
                let swingDist = min(96.0, max(36.0, availHoriz * 0.72))
                pose.screenOffset.y = flyArch * maxFlyHeight
                pose.screenOffset.x = bank * swingDist * dir
                pose.bodyTiltRad = -bank * 0.26 * dir
                pose.footShearX = bank * 0.09 * dir
                pose.scaleX = 0.94
                pose.scaleY = 1.07
                pose.flipX = (cos(u * .pi * 2.0) * dir) < 0
            } else {
                let u = CGFloat((p - 1.60) / (d - 1.60))
                let settle = sin(u * .pi) * (1.0 - u)
                pose.scaleX = 1.0 + 0.12 * settle
                pose.scaleY = 1.0 - 0.12 * settle
            }

        case .zoomiesRun:
            if p < 0.25 {
                let rev = CGFloat(sin(p * 42.0)) * 0.06
                pose.footShearX = dir * 0.12 + rev
                pose.scaleY = 0.90
                pose.scaleX = 1.08
                pose.flipX = (dir < 0)
            } else if p < 1.00 {
                let u = CGFloat((p - 0.25) / 0.75)
                let easeOut = 1.0 - pow(1.0 - u, 2.0)
                let strideHop = abs(sin(u * .pi * 4.0))
                pose.screenOffset.x = dir * maxRunDist * easeOut
                pose.offsetY = strideHop * 12.0
                pose.flipX = (dir < 0)
                pose.footShearX = dir * 0.14
                pose.bodyTiltRad = -dir * 0.10
                pose.scaleY = 0.96 + strideHop * 0.08
                pose.scaleX = 1.05 - strideHop * 0.05
                pose.mangaEmote = .speedLines(dir: dir, clock: animClock, alpha: 0.95)
            } else if p < 1.20 {
                let u = CGFloat((p - 1.00) / 0.20)
                pose.screenOffset.x = dir * maxRunDist
                pose.footShearX = -dir * 0.14 * sin(u * .pi)
                pose.scaleX = 1.12
                pose.scaleY = 0.88
            } else {
                let u = CGFloat((p - 1.20) / (d - 1.20))
                let strideHop = abs(sin(u * .pi * 3.0))
                pose.screenOffset.x = dir * maxRunDist * (1.0 - u)
                pose.offsetY = strideHop * 9.0
                pose.flipX = (dir > 0)
                pose.footShearX = -dir * 0.10
                pose.bodyTiltRad = dir * 0.07
            }

        case .bashfulShy:
            let shyDist = min(46.0, availHoriz)
            if p < 0.18 {
                let u = CGFloat(p / 0.18)
                pose.offsetY = sin(u * .pi) * 10.0
                pose.blushAlpha = u
            } else if p < 1.30 {
                let u = CGFloat((p - 0.18) / 1.12)
                let env = sin(u * .pi)
                let sway = CGFloat(sin(p * 11.0)) * 0.05 * env
                pose.screenOffset.x = dir * shyDist * env
                pose.scaleX = 0.88 + sway * 0.4
                pose.scaleY = 0.85 - abs(sway) * 0.4
                pose.footShearX = dir * 0.14 * env + sway
                pose.bodyTiltRad = -dir * 0.10 * env
                pose.blushAlpha = 1.0
                pose.mangaEmote = .shySteam(clock: animClock, alpha: 0.92 * env)
            } else {
                let u = CGFloat((p - 1.30) / (d - 1.30))
                let env = 1.0 - u
                pose.blushAlpha = env
                pose.footShearX = dir * 0.06 * env
            }

        case .cozyPurrLoaf:
            if p < 0.45 {
                let u = CGFloat(sin((p / 0.45) * .pi))
                pose.scaleY = 1.0 + 0.13 * u
                pose.scaleX = 1.0 - 0.09 * u
                pose.footShearX = -0.05 * u
                pose.blushAlpha = 0.65 * u
            } else if p < 1.35 {
                let u = CGFloat((p - 0.45) / 0.90)
                let roll = sin(u * .pi * 3.0)
                pose.scaleY = 0.87
                pose.scaleX = 1.12
                pose.bodyTiltRad = roll * 0.34
                pose.footShearX = roll * 0.10
                pose.blushAlpha = 0.92
            } else {
                let u = CGFloat((p - 1.35) / (d - 1.35))
                let pop = sin(u * .pi)
                pose.offsetY = pop * 12.0
                pose.blushAlpha = 0.85 * (1.0 - u)
            }

        case .electricZap:
            if p < 0.28 {
                let vib = CGFloat(sin(p * 55.0)) * 2.5
                pose.offsetX = vib
                pose.scaleX = 1.08
                pose.scaleY = 0.90
                pose.mangaEmote = .lightningAura(clock: animClock, alpha: 1.0)
            } else if p < 1.05 {
                let u = CGFloat((p - 0.28) / 0.77)
                let hopArc = sin(u * .pi)
                let zig = sin(u * .pi * 3.0)
                let maxDash = min(65.0, max(24.0, min(sig.room.left, sig.room.right) - 20.0))
                pose.screenOffset.x = zig * maxDash * dir
                pose.screenOffset.y = hopArc * min(58.0, maxFlyHeight)
                pose.bodyTiltRad = -zig * 0.24
                pose.scaleY = 1.04
                pose.mangaEmote = .lightningAura(clock: animClock, alpha: 1.0)
            } else {
                let u = CGFloat((p - 1.05) / (d - 1.05))
                let settle = sin(u * .pi) * (1.0 - u)
                pose.scaleX = 1.0 + 0.10 * settle
                pose.scaleY = 1.0 - 0.10 * settle
                pose.mangaEmote = .lightningAura(clock: animClock, alpha: 1.0 - u)
            }

        case .bubbleSplash:
            if p < 0.30 {
                let u = CGFloat(p / 0.30)
                pose.scaleX = 1.0 + 0.18 * u
                pose.scaleY = 1.0 - 0.08 * u
            } else if p < 1.35 {
                let u = CGFloat((p - 0.30) / 1.05)
                let waddle = sin(u * .pi * 4.0)
                let bounce = abs(waddle)
                pose.offsetY = bounce * 9.0
                pose.footShearX = waddle * 0.09
                pose.bodyTiltRad = -waddle * 0.08
                pose.scaleX = 1.06 - bounce * 0.06
                pose.scaleY = 0.96 + bounce * 0.08
            } else {
                let u = CGFloat((p - 1.35) / (d - 1.35))
                pose.offsetY = sin(u * .pi) * 6.0
            }

        case .ghostPhase:
            let jumpDist = min(90.0, availHoriz)
            if p < 0.42 {
                let u = CGFloat(p / 0.42)
                pose.offsetY = u * 12.0
                pose.spriteAlpha = max(0.08, 1.0 - u * 0.92)
                pose.scaleY = 1.0 + 0.08 * u
            } else if p < 1.20 {
                let u = CGFloat((p - 0.42) / 0.78)
                let appear = min(1.0, u / 0.26)
                pose.screenOffset.x = dir * jumpDist
                pose.offsetY = 12.0 + sin(u * .pi * 2.0) * 5.0
                pose.spriteAlpha = 0.08 + appear * 0.92
                let popScale: CGFloat = appear < 1.0 ? (1.0 + sin(appear * .pi) * 0.14) : 1.0
                pose.scaleX = popScale
                pose.scaleY = popScale
                pose.mangaEmote = .exclamation(alpha: appear, popScale: 1.05)
            } else {
                let u = CGFloat((p - 1.20) / (d - 1.20))
                pose.screenOffset.x = dir * jumpDist * (1.0 - u)
                pose.offsetY = 12.0 * (1.0 - u)
                pose.footShearX = -dir * 0.08 * sin(u * .pi)
            }

        case .zenLevitate:
            let u = CGFloat(p / d)
            let arch = sin(u * .pi)
            let levH = min(64.0, maxFlyHeight)
            pose.screenOffset.y = arch * levH
            pose.offsetY = sin(u * .pi * 4.0) * 3.0 * arch
            pose.scaleX = 0.98
            pose.scaleY = 1.02
            pose.mangaEmote = .zenHalo(clock: animClock, alpha: min(1.0, arch * 1.4))

        case .jellySlimeBounce:
            if p < 0.25 {
                let u = CGFloat(p / 0.25)
                pose.scaleX = 1.0 + 0.30 * u
                pose.scaleY = 1.0 - 0.30 * u
            } else {
                let u = CGFloat((p - 0.25) / (d - 0.25))
                let hopArc = abs(sin(u * .pi * 3.0))
                let jiggle = sin(p * 22.0) * (1.0 - u)
                pose.offsetY = hopArc * 24.0
                pose.scaleY = 1.0 + (hopArc - 0.35) * 0.24 + jiggle * 0.16
                pose.scaleX = 1.0 - (hopArc - 0.35) * 0.18 - jiggle * 0.14
            }

        case .arcadeClickClack:
            if p < 0.22 {
                let u = CGFloat(p / 0.22)
                pose.scaleX = 1.0 + 0.18 * u
                pose.scaleY = 1.0 - 0.24 * u
            } else if p < 0.95 {
                let u = CGFloat((p - 0.22) / 0.73)
                let arc = sin(u * .pi)
                pose.offsetY = arc * 28.0
                pose.scaleX = 0.94 + (1.0 - arc) * 0.06
                pose.scaleY = 1.08 - (1.0 - arc) * 0.08
                pose.bodyTiltRad = sin(u * .pi * 2.0) * 0.08
            } else {
                let u = CGFloat((p - 0.95) / (d - 0.95))
                let settle = sin(u * .pi) * (1.0 - u)
                pose.scaleX = 1.0 + 0.14 * settle
                pose.scaleY = 1.0 - 0.14 * settle
            }
        }
    }

    // MARK: - Particle Spawners

    private func spawnLandingDust(bounds: NSRect) {
        let footY: CGFloat = 44
        for dir in [-1.0 as CGFloat, 1.0 as CGFloat] {
            let p = PetParticle(
                position: NSPoint(x: bounds.midX + dir * 10, y: footY),
                velocity: NSPoint(x: dir * CGFloat.random(in: 24...36), y: CGFloat.random(in: 5...11)),
                age: 0,
                lifetime: 0.36,
                size: CGFloat.random(in: 9.0...12.0),
                kind: .dustPuff,
                phase: CGFloat.random(in: 0...(CGFloat.pi * 2))
            )
            particles.append(p)
        }
        trimParticles()
    }

    private func spawnParticles(
        count: Int,
        kind: PetParticleKind,
        around origin: NSPoint?,
        bounds: NSRect,
        petVisualSize: CGFloat,
        upwardBias: Bool
    ) {
        for i in 0..<count {
            let pos: NSPoint
            if let pt = origin {
                pos = NSPoint(
                    x: max(12, min(bounds.width - 12, pt.x + CGFloat.random(in: -12...12))),
                    y: max(48, min(bounds.height - 16, pt.y + CGFloat.random(in: -4...12)))
                )
            } else {
                pos = NSPoint(
                    x: bounds.midX + CGFloat.random(in: -30...30),
                    y: 44 + petVisualSize * CGFloat.random(in: 0.56...0.92)
                )
            }
            let vx: CGFloat
            let vy: CGFloat
            if kind == .jetFlame {
                vx = CGFloat.random(in: -18...18)
                vy = CGFloat.random(in: -75 ... -42)
            } else if kind == .coin {
                vx = CGFloat.random(in: -55...55)
                vy = CGFloat.random(in: 75...120)
            } else {
                vx = CGFloat.random(in: -24...24)
                vy = upwardBias ? CGFloat.random(in: 36...66) : CGFloat.random(in: 24...44)
            }
            let life: TimeInterval
            switch kind {
            case .jetFlame: life = Double.random(in: 0.25...0.40)
            case .coin: life = Double.random(in: 0.65...0.95)
            case .bubble: life = Double.random(in: 0.70...1.15)
            default: life = Double.random(in: 0.55...0.90)
            }
            let p = PetParticle(
                position: pos,
                velocity: NSPoint(x: vx, y: vy),
                age: 0,
                lifetime: life,
                size: CGFloat.random(in: 8.0...12.5),
                kind: kind,
                phase: CGFloat.random(in: 0...(CGFloat.pi * 2)),
                tintIndex: i
            )
            particles.append(p)
        }
        trimParticles()
    }

    private func trimParticles() {
        if particles.count > 26 {
            particles.removeFirst(particles.count - 26)
        }
    }
}

// MARK: - Vector Manga Effects, Shadow, Blush & Particles Renderer

enum PetMangaEffectsRenderer {
    static func drawGroundShadow(in petRect: NSRect, pose: PetPose, petVisualSize: CGFloat, ctx: CGContext) {
        let airFactor = min(1.0, pose.airElevation / 34.0)
        let widthRatio = (1.0 - 0.30 * airFactor) * min(1.12, max(0.86, pose.scaleX))
        let shadowW = min(petRect.width * 0.56, petVisualSize * 0.64) * widthRatio
        let shadowH: CGFloat = 6.5 * (1.0 - 0.24 * airFactor)
        let sRect = CGRect(
            x: petRect.midX + pose.offsetX - shadowW / 2,
            y: petRect.minY - 0.5,
            width: shadowW,
            height: shadowH
        )
        let alpha = 0.13 * (1.0 - 0.55 * airFactor) * pose.spriteAlpha
        guard alpha > 0.01 else { return }
        ctx.saveGState()
        ctx.setFillColor(NSColor(calibratedWhite: 0.0, alpha: alpha).cgColor)
        ctx.fillEllipse(in: sRect)
        ctx.restoreGState()
    }

    static func drawCheekBlush(alpha: CGFloat, drawRect: CGRect, ctx: CGContext) {
        guard alpha > 0.03 else { return }
        let a = min(1.0, alpha)
        let leftCenter = CGPoint(x: drawRect.minX + drawRect.width * 0.28, y: drawRect.minY + drawRect.height * 0.44)
        let rightCenter = CGPoint(x: drawRect.minX + drawRect.width * 0.72, y: drawRect.minY + drawRect.height * 0.44)
        let rx = max(6.0, drawRect.width * 0.095)
        let ry = max(4.0, drawRect.height * 0.055)

        ctx.saveGState()
        for center in [leftCenter, rightCenter] {
            ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.46, blue: 0.58, alpha: 0.34 * a).cgColor)
            ctx.fillEllipse(in: CGRect(x: center.x - rx, y: center.y - ry, width: rx * 2, height: ry * 2))

            ctx.setStrokeColor(NSColor(calibratedRed: 0.95, green: 0.28, blue: 0.46, alpha: 0.68 * a).cgColor)
            ctx.setLineWidth(1.3)
            ctx.setLineCap(.round)
            for idx in -1...1 {
                let cx = center.x + CGFloat(idx) * 3.4
                ctx.move(to: CGPoint(x: cx - 1.4, y: center.y - 2.4))
                ctx.addLine(to: CGPoint(x: cx + 1.4, y: center.y + 2.4))
            }
            ctx.strokePath()
        }
        ctx.restoreGState()
    }

    static func drawMangaEmote(
        _ emote: MangaEmote,
        headX: CGFloat,
        headTopY: CGFloat,
        petVisualSize: CGFloat,
        ctx: CGContext
    ) {
        switch emote {
        case .none:
            return

        case let .question(alpha, tilt):
            guard alpha > 0.02 else { return }
            drawOutlinedGlyph(
                "？",
                at: NSPoint(x: headX + petVisualSize * 0.24, y: headTopY + 3),
                size: 16,
                rotation: tilt,
                fill: NSColor(calibratedRed: 0.98, green: 0.65, blue: 0.14, alpha: alpha),
                ctx: ctx
            )

        case let .exclamation(alpha, popScale):
            guard alpha > 0.02 else { return }
            drawOutlinedGlyph(
                "！",
                at: NSPoint(x: headX + petVisualSize * 0.22, y: headTopY + 4),
                size: 17 * popScale,
                rotation: -0.10,
                fill: NSColor(calibratedRed: 0.98, green: 0.32, blue: 0.32, alpha: alpha),
                ctx: ctx
            )

        case let .thinkingDots(clock, alpha):
            guard alpha > 0.02 else { return }
            let phase = (clock * 1.4).truncatingRemainder(dividingBy: 1.0)
            let baseX = headX + petVisualSize * 0.25
            let baseY = headTopY - 2
            let dots: [(dx: CGFloat, dy: CGFloat, r: CGFloat, delay: Double)] = [
                (0, 0, 2.4, 0.0),
                (7, 6, 3.4, 0.22),
                (16, 13, 4.8, 0.44),
            ]
            ctx.saveGState()
            for d in dots {
                let localA = CGFloat(0.45 + 0.55 * abs(sin((phase - d.delay) * .pi))) * alpha
                let rect = CGRect(x: baseX + d.dx - d.r, y: baseY + d.dy - d.r, width: d.r * 2, height: d.r * 2)
                ctx.setFillColor(NSColor(calibratedWhite: 1.0, alpha: 0.95 * localA).cgColor)
                ctx.setStrokeColor(NSColor(calibratedRed: 0.22, green: 0.30, blue: 0.44, alpha: 0.85 * localA).cgColor)
                ctx.setLineWidth(1.2)
                ctx.fillEllipse(in: rect)
                ctx.strokeEllipse(in: rect)
            }
            ctx.restoreGState()

        case let .dizzyStarsAndSweat(clock, alpha):
            guard alpha > 0.02 else { return }
            let orbitY = headTopY + 5
            let rx: CGFloat = min(28, petVisualSize * 0.26)
            let ry: CGFloat = 6.5
            ctx.saveGState()
            for i in 0..<3 {
                let angle = clock * 3.4 + Double(i) * (.pi * 2.0 / 3.0)
                let sx = headX + CGFloat(cos(angle)) * rx
                let sy = orbitY + CGFloat(sin(angle)) * ry
                let depthScale = 0.72 + 0.28 * CGFloat((sin(angle) + 1.0) * 0.5)
                drawStarShape(center: NSPoint(x: sx, y: sy), radius: 5.5 * depthScale, alpha: alpha, ctx: ctx)
            }
            let dropCycle = (clock * 1.1).truncatingRemainder(dividingBy: 1.0)
            let dropX = headX + petVisualSize * 0.34
            let dropY = headTopY - 8 - CGFloat(dropCycle) * 10.0
            let dropAlpha = alpha * CGFloat(1.0 - max(0, dropCycle - 0.55) / 0.45)
            drawAnimeSweatDrop(at: NSPoint(x: dropX, y: dropY), size: 9.0, alpha: dropAlpha, ctx: ctx)
            ctx.restoreGState()

        case let .sweatDrops(clock, alpha):
            guard alpha > 0.02 else { return }
            let d1 = CGFloat((clock * 2.2).truncatingRemainder(dividingBy: 1.0))
            drawAnimeSweatDrop(
                at: NSPoint(x: headX + petVisualSize * 0.36 + d1 * 6, y: headTopY - 4 - d1 * 6),
                size: 8.5,
                alpha: alpha * (1.0 - d1 * 0.5),
                ctx: ctx
            )

        case let .sleepBubble(breathPhase, alpha):
            guard alpha > 0.02 else { return }
            let swell = 0.5 + 0.5 * sin(breathPhase)
            let radius = (4.5 + swell * 4.5) * alpha
            let bx = headX + petVisualSize * 0.14
            let by = headTopY - petVisualSize * 0.34
            let rect = CGRect(x: bx - radius, y: by - radius, width: radius * 2, height: radius * 2)
            ctx.saveGState()
            ctx.setFillColor(NSColor(calibratedRed: 0.78, green: 0.90, blue: 1.0, alpha: 0.56 * alpha).cgColor)
            ctx.setStrokeColor(NSColor(calibratedRed: 0.45, green: 0.68, blue: 0.96, alpha: 0.80 * alpha).cgColor)
            ctx.setLineWidth(1.1)
            ctx.fillEllipse(in: rect)
            ctx.strokeEllipse(in: rect)
            let dotR = max(1.0, radius * 0.26)
            ctx.setFillColor(NSColor(calibratedWhite: 1.0, alpha: 0.85 * alpha).cgColor)
            ctx.fillEllipse(in: CGRect(x: bx - radius * 0.45, y: by + radius * 0.15, width: dotR, height: dotR))
            ctx.restoreGState()

        case let .speedLines(dir, clock, alpha):
            guard alpha > 0.02 else { return }
            ctx.saveGState()
            ctx.setStrokeColor(NSColor(calibratedRed: 0.94, green: 0.97, blue: 1.0, alpha: 0.82 * alpha).cgColor)
            ctx.setLineWidth(1.8)
            ctx.setLineCap(.round)
            let baseY = headTopY - petVisualSize * 0.48
            for idx in 0..<3 {
                let jitter = CGFloat(((Int(clock * 20.0) + idx * 7) % 10)) * 1.4
                let ly = baseY + CGFloat(idx - 1) * 14.0
                let x0 = headX - dir * (petVisualSize * 0.42 + jitter)
                let x1 = x0 - dir * (18.0 + CGFloat(idx % 2) * 8.0)
                ctx.move(to: CGPoint(x: x0, y: ly))
                ctx.addLine(to: CGPoint(x: x1, y: ly))
            }
            ctx.strokePath()
            ctx.restoreGState()

        case let .lightningAura(clock, alpha):
            guard alpha > 0.02 else { return }
            ctx.saveGState()
            ctx.setStrokeColor(NSColor(calibratedRed: 1.0, green: 0.88, blue: 0.18, alpha: 0.95 * alpha).cgColor)
            ctx.setLineWidth(2.0)
            ctx.setLineJoin(.miter)
            let flicker = CGFloat(sin(clock * 38.0))
            for side in [-1.0 as CGFloat, 1.0 as CGFloat] {
                let bx = headX + side * (petVisualSize * 0.42)
                let by = headTopY - petVisualSize * 0.30 + flicker * 3.0
                ctx.move(to: CGPoint(x: bx, y: by + 12))
                ctx.addLine(to: CGPoint(x: bx + side * 6, y: by + 3))
                ctx.addLine(to: CGPoint(x: bx - side * 2, y: by + 2))
                ctx.addLine(to: CGPoint(x: bx + side * 5, y: by - 9))
            }
            ctx.strokePath()
            ctx.restoreGState()

        case let .zenHalo(clock, alpha):
            guard alpha > 0.02 else { return }
            let bob = CGFloat(sin(clock * 3.0)) * 2.0
            let rx: CGFloat = min(22, petVisualSize * 0.22)
            let ry: CGFloat = 5.5
            let rect = CGRect(x: headX - rx, y: headTopY + 5 + bob - ry, width: rx * 2, height: ry * 2)
            ctx.saveGState()
            ctx.setStrokeColor(NSColor(calibratedRed: 1.0, green: 0.84, blue: 0.24, alpha: 0.92 * alpha).cgColor)
            ctx.setLineWidth(2.4)
            ctx.strokeEllipse(in: rect)
            ctx.setStrokeColor(NSColor(calibratedWhite: 1.0, alpha: 0.70 * alpha).cgColor)
            ctx.setLineWidth(0.9)
            ctx.strokeEllipse(in: rect)
            ctx.restoreGState()

        case let .shySteam(clock, alpha):
            guard alpha > 0.02 else { return }
            ctx.saveGState()
            for side in [-1.0 as CGFloat, 1.0 as CGFloat] {
                let lift = CGFloat((clock * 1.8).truncatingRemainder(dividingBy: 1.0)) * 10.0
                let bx = headX + side * (petVisualSize * 0.28)
                let by = headTopY + 2 + lift
                let r: CGFloat = 3.2
                ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.76, blue: 0.84, alpha: 0.85 * alpha * (1.0 - lift / 12.0)).cgColor)
                ctx.fillEllipse(in: CGRect(x: bx - r, y: by - r, width: r * 2, height: r * 2))
                ctx.fillEllipse(in: CGRect(x: bx + side * 4 - r * 0.7, y: by + 4 - r * 0.7, width: r * 1.4, height: r * 1.4))
            }
            ctx.restoreGState()
        }
    }

    static func drawParticles(_ particles: [PetParticle], ctx: CGContext) {
        for p in particles {
            let progress = CGFloat(p.age / max(0.01, p.lifetime))
            let alpha = max(0.0, min(1.0, (1.0 - progress) * 1.45))
            if alpha <= 0.02 { continue }
            let scale = 0.75 + 0.35 * sin(min(1.0, progress * 1.5) * .pi)
            let s = p.size * scale

            ctx.saveGState()
            ctx.translateBy(x: p.position.x, y: p.position.y)

            switch p.kind {
            case .heart:
                let path = NSBezierPath()
                path.move(to: NSPoint(x: 0, y: -s * 0.42))
                path.curve(
                    to: NSPoint(x: -s * 0.52, y: s * 0.12),
                    controlPoint1: NSPoint(x: -s * 0.48, y: -s * 0.18),
                    controlPoint2: NSPoint(x: -s * 0.56, y: -s * 0.02)
                )
                path.curve(
                    to: NSPoint(x: 0, y: s * 0.24),
                    controlPoint1: NSPoint(x: -s * 0.46, y: s * 0.45),
                    controlPoint2: NSPoint(x: -s * 0.08, y: s * 0.45)
                )
                path.curve(
                    to: NSPoint(x: s * 0.52, y: s * 0.12),
                    controlPoint1: NSPoint(x: s * 0.08, y: s * 0.45),
                    controlPoint2: NSPoint(x: s * 0.46, y: s * 0.45)
                )
                path.curve(
                    to: NSPoint(x: 0, y: -s * 0.42),
                    controlPoint1: NSPoint(x: s * 0.56, y: -s * 0.02),
                    controlPoint2: NSPoint(x: s * 0.48, y: -s * 0.18)
                )
                path.close()
                NSColor(calibratedRed: 0.98, green: 0.38, blue: 0.54, alpha: alpha).setFill()
                path.fill()

            case .sparkle:
                drawStarShape(center: .zero, radius: s * 0.55, alpha: alpha, ctx: ctx)

            case .musicNote:
                let note = (p.tintIndex % 2 == 0) ? "♪" : "♫"
                drawOutlinedGlyph(
                    note,
                    at: .zero,
                    size: max(10, s * 1.15),
                    rotation: sin(p.phase + progress * 4.0) * 0.15,
                    fill: NSColor(calibratedRed: 0.25, green: 0.68, blue: 0.98, alpha: alpha),
                    ctx: ctx
                )

            case .sakura:
                ctx.rotate(by: p.phase + progress * 3.5)
                let petal = NSBezierPath()
                petal.move(to: NSPoint(x: 0, y: -s * 0.45))
                petal.curve(
                    to: NSPoint(x: 0, y: s * 0.45),
                    controlPoint1: NSPoint(x: -s * 0.5, y: -s * 0.1),
                    controlPoint2: NSPoint(x: -s * 0.4, y: s * 0.35)
                )
                petal.curve(
                    to: NSPoint(x: 0, y: -s * 0.45),
                    controlPoint1: NSPoint(x: s * 0.4, y: s * 0.35),
                    controlPoint2: NSPoint(x: s * 0.5, y: -s * 0.1)
                )
                petal.close()
                NSColor(calibratedRed: 1.0, green: 0.72, blue: 0.84, alpha: alpha).setFill()
                petal.fill()

            case .dustPuff:
                let expand = 0.7 + progress * 0.9
                let puffA = max(0, (1.0 - progress) * 0.65)
                let r = s * 0.42 * expand
                ctx.setFillColor(NSColor(calibratedWhite: 0.96, alpha: puffA).cgColor)
                ctx.fillEllipse(in: CGRect(x: -r, y: -r * 0.6, width: r * 2, height: r * 1.2))

            case .confetti:
                ctx.rotate(by: p.phase + progress * 7.0)
                let palette: [NSColor] = [
                    NSColor(calibratedRed: 0.98, green: 0.42, blue: 0.56, alpha: alpha),
                    NSColor(calibratedRed: 0.22, green: 0.75, blue: 0.98, alpha: alpha),
                    NSColor(calibratedRed: 0.98, green: 0.80, blue: 0.20, alpha: alpha),
                    NSColor(calibratedRed: 0.42, green: 0.86, blue: 0.54, alpha: alpha),
                ]
                ctx.setFillColor(palette[p.tintIndex % palette.count].cgColor)
                ctx.fill(CGRect(x: -s * 0.35, y: -s * 0.18, width: s * 0.7, height: s * 0.36))

            case .codeMote:
                ctx.setFillColor(NSColor(calibratedRed: 0.20, green: 0.82, blue: 0.95, alpha: alpha).cgColor)
                let r = s * 0.34
                ctx.fillEllipse(in: CGRect(x: -r, y: -r, width: r * 2, height: r * 2))

            case .bubble:
                let r = s * 0.48
                let bRect = CGRect(x: -r, y: -r, width: r * 2, height: r * 2)
                ctx.setFillColor(NSColor(calibratedRed: 0.72, green: 0.92, blue: 1.0, alpha: 0.36 * alpha).cgColor)
                ctx.setStrokeColor(NSColor(calibratedRed: 0.48, green: 0.82, blue: 0.98, alpha: 0.85 * alpha).cgColor)
                ctx.setLineWidth(1.2)
                ctx.fillEllipse(in: bRect)
                ctx.strokeEllipse(in: bRect)
                ctx.setFillColor(NSColor(calibratedWhite: 1.0, alpha: 0.88 * alpha).cgColor)
                ctx.fillEllipse(in: CGRect(x: -r * 0.45, y: r * 0.15, width: r * 0.42, height: r * 0.42))

            case .coin:
                let spinW = max(0.28, abs(cos(progress * 9.0 + p.phase)))
                let rw = s * 0.46 * spinW
                let rh = s * 0.46
                let cRect = CGRect(x: -rw, y: -rh, width: rw * 2, height: rh * 2)
                ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.82, blue: 0.16, alpha: alpha).cgColor)
                ctx.setStrokeColor(NSColor(calibratedRed: 0.76, green: 0.50, blue: 0.04, alpha: alpha).cgColor)
                ctx.setLineWidth(1.2)
                ctx.fillEllipse(in: cRect)
                ctx.strokeEllipse(in: cRect)

            case .jetFlame:
                let r = s * 0.46 * (1.0 - progress * 0.35)
                let fColor = (p.tintIndex % 2 == 0)
                    ? NSColor(calibratedRed: 1.0, green: 0.48, blue: 0.14, alpha: alpha)
                    : NSColor(calibratedRed: 1.0, green: 0.84, blue: 0.24, alpha: alpha)
                ctx.setFillColor(fColor.cgColor)
                ctx.fillEllipse(in: CGRect(x: -r, y: -r, width: r * 2, height: r * 2))
            }

            ctx.restoreGState()
        }
    }

    private static func drawStarShape(center: NSPoint, radius r: CGFloat, alpha: CGFloat, ctx: CGContext) {
        let c = r * 0.25
        let cgPath = CGMutablePath()
        cgPath.move(to: CGPoint(x: center.x, y: center.y + r))
        cgPath.addQuadCurve(to: CGPoint(x: center.x + r, y: center.y), control: CGPoint(x: center.x + c, y: center.y + c))
        cgPath.addQuadCurve(to: CGPoint(x: center.x, y: center.y - r), control: CGPoint(x: center.x + c, y: center.y - c))
        cgPath.addQuadCurve(to: CGPoint(x: center.x - r, y: center.y), control: CGPoint(x: center.x - c, y: center.y - c))
        cgPath.addQuadCurve(to: CGPoint(x: center.x, y: center.y + r), control: CGPoint(x: center.x - c, y: center.y + c))
        cgPath.closeSubpath()
        ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.80, blue: 0.24, alpha: alpha).cgColor)
        ctx.addPath(cgPath)
        ctx.fillPath()
    }

    private static func drawAnimeSweatDrop(at origin: NSPoint, size s: CGFloat, alpha: CGFloat, ctx: CGContext) {
        guard alpha > 0.02 else { return }
        let path = NSBezierPath()
        path.move(to: NSPoint(x: origin.x, y: origin.y + s * 0.55))
        path.curve(
            to: NSPoint(x: origin.x - s * 0.36, y: origin.y - s * 0.22),
            controlPoint1: NSPoint(x: origin.x - s * 0.14, y: origin.y + s * 0.15),
            controlPoint2: NSPoint(x: origin.x - s * 0.38, y: origin.y - s * 0.02)
        )
        path.curve(
            to: NSPoint(x: origin.x + s * 0.36, y: origin.y - s * 0.22),
            controlPoint1: NSPoint(x: origin.x - s * 0.34, y: origin.y - s * 0.52),
            controlPoint2: NSPoint(x: origin.x + s * 0.34, y: origin.y - s * 0.52)
        )
        path.curve(
            to: NSPoint(x: origin.x, y: origin.y + s * 0.55),
            controlPoint1: NSPoint(x: origin.x + s * 0.38, y: origin.y - s * 0.02),
            controlPoint2: NSPoint(x: origin.x + s * 0.14, y: origin.y + s * 0.15)
        )
        path.close()
        ctx.saveGState()
        NSColor(calibratedRed: 0.36, green: 0.78, blue: 1.0, alpha: 0.92 * alpha).setFill()
        path.fill()
        NSColor(calibratedWhite: 1.0, alpha: 0.88 * alpha).setStroke()
        path.lineWidth = 1.1
        path.stroke()
        ctx.restoreGState()
    }

    private static func drawOutlinedGlyph(
        _ str: String,
        at origin: NSPoint,
        size: CGFloat,
        rotation: CGFloat,
        fill: NSColor,
        ctx: CGContext
    ) {
        let font = NSFont.systemFont(ofSize: size, weight: .heavy)
        let alpha = fill.alphaComponent
        let outlineAttrs: [NSAttributedString.Key: Any] = [
            .font: font,
            .foregroundColor: NSColor(calibratedWhite: 1.0, alpha: 0.92 * alpha),
        ]
        let fillAttrs: [NSAttributedString.Key: Any] = [
            .font: font,
            .foregroundColor: fill,
        ]
        let nsStr = NSString(string: str)
        ctx.saveGState()
        ctx.translateBy(x: origin.x, y: origin.y)
        ctx.rotate(by: rotation)
        for (ox, oy) in [(-1.0, 0.0), (1.0, 0.0), (0.0, -1.0), (0.0, 1.0)] {
            nsStr.draw(at: NSPoint(x: ox, y: oy), withAttributes: outlineAttrs)
        }
        nsStr.draw(at: .zero, withAttributes: fillAttrs)
        ctx.restoreGState()
    }
}
