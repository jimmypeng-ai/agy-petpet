using System;
using System.Collections.Generic;
using System.Windows;
using PetPetOverlay.Services;
using Localization = PetPetOverlay.Services.Localization;

namespace PetPetOverlay.Rendering
{
    public enum PetLocomotionProfile
    {
        LoafCalm,
        FloatOrbit,
        JellyBounce,
        MechKeystroke,
        AgileTrot,
        PerchSnap
    }

    public enum PetInteractionArchetype
    {
        TakeoffFlight,
        ZoomiesRun,
        BashfulShy,
        CozyPurrLoaf,
        ElectricZap,
        BubbleSplash,
        GhostPhase,
        ZenLevitate,
        JellySlimeBounce,
        ArcadeClickClack
    }

    public enum PetSpecialTrick
    {
        HappyFlip,
        ShyWiggle,
        IdolCheer,
        CuriousTilt
    }

    public enum PetParticleKind
    {
        Heart,
        Sparkle,
        SleepZzz,
        Bubble,
        Coin,
        CodeMote
    }

    public sealed class PetParticle
    {
        public Point Position { get; set; }
        public Vector Velocity { get; set; }
        public double Age { get; set; }
        public double Lifetime { get; set; }
        public double Size { get; set; }
        public PetParticleKind Kind { get; set; }
        public double Phase { get; set; }
    }

    public struct PetPose
    {
        public double OffsetX;
        public double OffsetY;
        public double ScaleX;
        public double ScaleY;
        public double BodyTiltDeg;
        public double PitchDegX;
        public double YawDegY;
        public double DepthOffsetZ;
        public double SheenShift;
        public bool FlipX;
        public double SpriteAlpha;

        public static PetPose Identity => new PetPose
        {
            ScaleX = 1.0,
            ScaleY = 1.0,
            SpriteAlpha = 1.0
        };
    }

    public struct SpringValue
    {
        public double Value;
        public double Velocity;
        public double Target;

        public SpringValue(double initial)
        {
            Value = initial;
            Velocity = 0;
            Target = initial;
        }

        public void Step(double dt, double response = 0.24, double dampingRatio = 0.82)
        {
            double clampedDt = Math.Clamp(dt, 0.0, 1.0 / 24.0);
            if (clampedDt <= 0.0)
            {
                return;
            }
            double omega = (2.0 * Math.PI) / Math.Max(0.05, response);
            double stiffness = omega * omega;
            double damping = 2.0 * dampingRatio * omega;
            double disp = Value - Target;
            double accel = -stiffness * disp - damping * Velocity;
            Velocity += accel * clampedDt;
            Value += Velocity * clampedDt;

            if (Math.Abs(Value - Target) < 0.0008 && Math.Abs(Velocity) < 0.003)
            {
                Value = Target;
                Velocity = 0;
            }
        }
    }

    public static class PetPersonalityCatalog
    {
        public static string DisplayName(this PetInteractionArchetype archetype)
        {
            return archetype switch
            {
                PetInteractionArchetype.TakeoffFlight => Localization.Tr("冲天起飞翱翔", "Takeoff Flight", "ロケット飛行"),
                PetInteractionArchetype.ZoomiesRun => Localization.Tr("撒欢疾风奔跑", "Zoomies Sprint", "ダッシュ疾走"),
                PetInteractionArchetype.BashfulShy => Localization.Tr("害羞躲闪摇摆", "Bashful Wiggle", "照れ隠れ"),
                PetInteractionArchetype.CozyPurrLoaf => Localization.Tr("呼噜蹭手弹跳", "Cozy Loaf Purr", "ゴロゴロ甘え"),
                PetInteractionArchetype.ElectricZap => Localization.Tr("电光跳跃脉冲", "Electric Pulse", "エレキスパーク"),
                PetInteractionArchetype.BubbleSplash => Localization.Tr("吐泡泡轻盈跳", "Bubble Splash", "バブルスプラッシュ"),
                PetInteractionArchetype.GhostPhase => Localization.Tr("幽灵半透漂浮", "Phantom Phase", "ゴーストフェーズ"),
                PetInteractionArchetype.ZenLevitate => Localization.Tr("佛系悬浮呼吸", "Zen Levitation", "禅フローティング"),
                PetInteractionArchetype.JellySlimeBounce => Localization.Tr("果冻弹性回弹", "Jelly Bounce", "ゼリーバウンス"),
                PetInteractionArchetype.ArcadeClickClack => Localization.Tr("街机金币跳跃", "Arcade Coin Hop", "アーケードコインジャンプ"),
                _ => archetype.ToString()
            };
        }

        public static string DisplayName(this PetSpecialTrick trick)
        {
            return trick switch
            {
                PetSpecialTrick.HappyFlip => Localization.Tr("360° 庆祝空翻", "360° Happy Flip", "360° 宙返り"),
                PetSpecialTrick.ShyWiggle => Localization.Tr("害羞左右摇摆", "Shy Wiggle", "照れ揺れ"),
                PetSpecialTrick.IdolCheer => Localization.Tr("连跳应援欢呼", "Double Hop Cheer", "応援ジャンプ"),
                PetSpecialTrick.CuriousTilt => Localization.Tr("好奇歪头张望", "Curious Head Tilt", "首かしげ"),
                _ => trick.ToString()
            };
        }

        public static PetLocomotionProfile ResolveLocomotionProfile(string skinId, string displayName, string? theme)
        {
            switch (skinId)
            {
                case "jade-dragon":
                case "star-drake":
                case "ember-sprite":
                case "ghost-shell":
                case "witch-cat":
                case "lantern-spirit":
                case "moon-moth":
                case "dream-whale":
                case "coffee-spirit":
                case "crystal-deer":
                case "cloud-qilin":
                case "voxel-dragon-3d":
                    return PetLocomotionProfile.FloatOrbit;

                case "cloud-slime":
                case "slime-king":
                case "pudding-pup":
                case "boba-duck":
                case "dumpling-bun":
                case "onigiri-san":
                case "cloud-bunny":
                case "clay-slime-3d":
                case "clay-bunny-3d":
                    return PetLocomotionProfile.JellyBounce;

                case "keycap-mech":
                case "pixel-bot":
                case "gpu-furnace":
                case "alien-invader":
                case "mecha-duck":
                case "chest-mimic":
                case "cyber-octopus":
                case "voxel-cat-3d":
                    return PetLocomotionProfile.MechKeystroke;

                case "shiba-coder":
                case "knit-corgi":
                case "red-panda":
                case "sprout-dino":
                case "sakura-fox":
                case "glitch-fox":
                case "lion-dance-cub":
                case "moon-rabbit":
                case "voxel-shiba-3d":
                    return PetLocomotionProfile.AgileTrot;

                case "tamago-chick":
                case "felt-owl":
                case "frost-pengu":
                case "mushroom-kin":
                case "axolotl-axl":
                case "matcha-frog":
                case "plush-frog-hat":
                case "lucky-koi":
                case "honey-bee-cub":
                case "taiyaki-fish":
                case "aqua-shell":
                case "volt-bun":
                    return PetLocomotionProfile.PerchSnap;

                case "capy-zen":
                case "cat-terminal":
                case "calico-loaf":
                case "wool-lamb":
                case "crochet-bear":
                case "bamboo-panda":
                case "cream-hedgehog":
                case "plush-seal":
                case "clay-capy-3d":
                    return PetLocomotionProfile.LoafCalm;
            }

            string hay = $"{skinId} {displayName} {theme}".ToLowerInvariant();
            if (hay.Contains("dragon") || hay.Contains("ghost") || hay.Contains("龙") || hay.Contains("幽灵"))
                return PetLocomotionProfile.FloatOrbit;
            if (hay.Contains("slime") || hay.Contains("jelly") || hay.Contains("史莱姆"))
                return PetLocomotionProfile.JellyBounce;
            if (hay.Contains("bot") || hay.Contains("mech") || hay.Contains("keycap"))
                return PetLocomotionProfile.MechKeystroke;
            if (hay.Contains("shiba") || hay.Contains("corgi") || hay.Contains("fox") || hay.Contains("柴"))
                return PetLocomotionProfile.AgileTrot;
            if (hay.Contains("cat") || hay.Contains("capy") || hay.Contains("猫"))
                return PetLocomotionProfile.LoafCalm;

            return PetLocomotionProfile.PerchSnap;
        }

        public static PetInteractionArchetype ResolveDefaultArchetype(string skinId, string displayName, string? theme)
        {
            switch (skinId)
            {
                case "ember-sprite":
                case "star-drake":
                case "pixel-bot":
                case "gpu-furnace":
                case "alien-invader":
                case "astro-bear":
                case "moon-moth":
                case "lantern-spirit":
                case "jade-dragon":
                case "voxel-dragon-3d":
                    return PetInteractionArchetype.TakeoffFlight;

                case "shiba-coder":
                case "sprout-dino":
                case "tamago-chick":
                case "cloud-qilin":
                case "knit-corgi":
                case "voxel-shiba-3d":
                    return PetInteractionArchetype.ZoomiesRun;

                case "red-panda":
                case "axolotl-axl":
                case "mushroom-kin":
                case "taiyaki-fish":
                case "cream-hedgehog":
                case "sakura-fox":
                case "moon-rabbit":
                case "clay-bunny-3d":
                    return PetInteractionArchetype.BashfulShy;

                case "cat-terminal":
                case "calico-loaf":
                case "honey-bee-cub":
                case "dumpling-bun":
                case "wool-lamb":
                case "crochet-bear":
                case "voxel-cat-3d":
                    return PetInteractionArchetype.CozyPurrLoaf;

                case "volt-bun":
                case "cyber-octopus":
                case "glitch-fox":
                    return PetInteractionArchetype.ElectricZap;

                case "aqua-shell":
                case "boba-duck":
                case "frost-pengu":
                case "matcha-frog":
                case "dream-whale":
                case "lucky-koi":
                case "plush-frog-hat":
                    return PetInteractionArchetype.BubbleSplash;

                case "ghost-shell":
                case "witch-cat":
                    return PetInteractionArchetype.GhostPhase;

                case "capy-zen":
                case "onigiri-san":
                case "coffee-spirit":
                case "crystal-deer":
                case "bamboo-panda":
                case "felt-owl":
                case "clay-capy-3d":
                    return PetInteractionArchetype.ZenLevitate;

                case "cloud-slime":
                case "slime-king":
                case "cloud-bunny":
                case "pudding-pup":
                case "plush-seal":
                case "clay-slime-3d":
                    return PetInteractionArchetype.JellySlimeBounce;

                case "chest-mimic":
                case "keycap-mech":
                case "mecha-duck":
                case "lion-dance-cub":
                    return PetInteractionArchetype.ArcadeClickClack;
            }
            return PetInteractionArchetype.CozyPurrLoaf;
        }
    }

    public sealed class PetChoreographer
    {
        private readonly Random _rng = new Random();
        private readonly List<PetParticle> _particles = new List<PetParticle>();

        private SpringValue _hopSpring = new SpringValue(0);
        private SpringValue _squashSpring = new SpringValue(0);
        private SpringValue _tiltSpring = new SpringValue(0);
        private SpringValue _sleepSpring = new SpringValue(0);

        private (PetInteractionArchetype Kind, double Elapsed, double Duration)? _activeSignature;
        private (PetSpecialTrick Kind, double Elapsed, double Duration)? _activeTrick;
        private double _lastSleepNoteClock;
        private double _lastWorkParticleClock;
        private double _rubDistanceAccum;

        public PetLocomotionProfile LocomotionProfile { get; set; } = PetLocomotionProfile.LoafCalm;
        public PetInteractionArchetype Archetype { get; set; } = PetInteractionArchetype.CozyPurrLoaf;
        public IReadOnlyList<PetParticle> Particles => _particles;

        public void ConfigureForSkin(LoadedSkin skin, string? archetypeOverrideRaw)
        {
            LocomotionProfile = PetPersonalityCatalog.ResolveLocomotionProfile(skin.Id, skin.DisplayName, skin.Theme);
            if (!string.IsNullOrWhiteSpace(archetypeOverrideRaw) &&
                Enum.TryParse<PetInteractionArchetype>(archetypeOverrideRaw, ignoreCase: true, out var customArch))
            {
                Archetype = customArch;
            }
            else
            {
                Archetype = PetPersonalityCatalog.ResolveDefaultArchetype(skin.Id, skin.DisplayName, skin.Theme);
            }
        }

        public void TriggerClickTap()
        {
            _hopSpring.Velocity -= 185.0; // negative Y in WPF = upward jump!
            _squashSpring.Velocity += 2.6;
            _tiltSpring.Velocity += (_rng.NextDouble() - 0.5) * 85.0;
            SpawnBurst(PetParticleKind.Heart, count: 3, originY: -36);
        }

        public void TriggerSignatureReaction()
        {
            _activeSignature = (Archetype, 0.0, 1.35);
            PetParticleKind pKind = Archetype switch
            {
                PetInteractionArchetype.BubbleSplash => PetParticleKind.Bubble,
                PetInteractionArchetype.ArcadeClickClack => PetParticleKind.Coin,
                PetInteractionArchetype.ElectricZap or PetInteractionArchetype.TakeoffFlight => PetParticleKind.Sparkle,
                _ => PetParticleKind.Heart
            };
            SpawnBurst(pKind, count: 6, originY: -40);
        }

        public void TriggerSpecialTrick(PetSpecialTrick trick)
        {
            _activeTrick = (trick, 0.0, 1.15);
            SpawnBurst(PetParticleKind.Sparkle, count: 5, originY: -38);
        }

        public void RecordPointerStroke(double deltaPixels)
        {
            _rubDistanceAccum += Math.Abs(deltaPixels);
            if (_rubDistanceAccum > 95.0)
            {
                _rubDistanceAccum = 0;
                _squashSpring.Velocity -= 0.9;
                SpawnBurst(PetParticleKind.Heart, count: 1, originY: -42);
            }
        }

        private void SpawnBurst(PetParticleKind kind, int count, double originY)
        {
            for (int i = 0; i < count; i++)
            {
                if (_particles.Count >= 32) break;
                double vx = (_rng.NextDouble() - 0.5) * 64.0;
                double vy = -38.0 - _rng.NextDouble() * 44.0;
                _particles.Add(new PetParticle
                {
                    Position = new Point((_rng.NextDouble() - 0.5) * 32.0, originY + (_rng.NextDouble() - 0.5) * 14.0),
                    Velocity = new Vector(vx, vy),
                    Lifetime = 0.85 + _rng.NextDouble() * 0.45,
                    Size = 10.0 + _rng.NextDouble() * 5.0,
                    Kind = kind,
                    Phase = _rng.NextDouble() * Math.PI * 2.0
                });
            }
        }

        public PetPose Step(double dt, double animClock, ActiveOverlaySnapshot snapshot)
        {
            _sleepSpring.Target = snapshot.IsSleeping ? 1.0 : 0.0;
            _hopSpring.Step(dt, response: 0.28, dampingRatio: 0.58);
            _squashSpring.Step(dt, response: 0.22, dampingRatio: 0.52);
            _tiltSpring.Step(dt, response: 0.30, dampingRatio: 0.62);
            _sleepSpring.Step(dt, response: 0.55, dampingRatio: 0.88);

            PetPose pose = PetPose.Identity;

            // 1. Species 2.5D/3D locomotion profile curves
            ApplyLocomotionProfile(ref pose, animClock, snapshot);

            // 2. State-specific motion & 2.5D perspective tilt
            if (snapshot.IsSleeping)
            {
                double breath = Math.Sin(animClock * 1.45);
                pose.ScaleX = 1.0 + 0.035 * breath;
                pose.ScaleY = 0.95 - 0.03 * breath;
                pose.OffsetY += 4.0 * _sleepSpring.Value;
                pose.PitchDegX = 8.0 * _sleepSpring.Value;

                if (animClock - _lastSleepNoteClock >= 1.55)
                {
                    _lastSleepNoteClock = animClock;
                    if (_particles.Count < 24)
                    {
                        _particles.Add(new PetParticle
                        {
                            Position = new Point(16.0, -48.0),
                            Velocity = new Vector(10.0, -24.0),
                            Lifetime = 1.8,
                            Size = 13.0,
                            Kind = PetParticleKind.SleepZzz,
                            Phase = animClock
                        });
                    }
                }
            }
            else
            {
                switch (snapshot.State)
                {
                    case PetVisualState.Running:
                        double workBeat = Math.Abs(Math.Sin(animClock * 7.2));
                        pose.OffsetY -= workBeat * 7.5;
                        pose.ScaleX *= 1.0 + 0.035 * Math.Cos(animClock * 14.4);
                        pose.ScaleY *= 1.0 - 0.035 * Math.Cos(animClock * 14.4);
                        pose.YawDegY += Math.Sin(animClock * 2.8) * 11.0;
                        pose.PitchDegX -= 4.0;
                        if (animClock - _lastWorkParticleClock >= 0.65)
                        {
                            _lastWorkParticleClock = animClock;
                            SpawnBurst(PetParticleKind.CodeMote, 1, -46);
                        }
                        break;

                    case PetVisualState.Review:
                        pose.YawDegY += Math.Sin(animClock * 2.1) * 14.5;
                        pose.BodyTiltDeg += Math.Sin(animClock * 2.1) * 4.5;
                        break;

                    case PetVisualState.Waiting:
                        pose.BodyTiltDeg += -7.5 + Math.Sin(animClock * 2.4) * 2.5;
                        pose.YawDegY += 10.0;
                        break;

                    case PetVisualState.Jumping:
                        double cheer = Math.Abs(Math.Sin(animClock * 6.5));
                        pose.OffsetY -= cheer * 16.0;
                        pose.ScaleY *= 0.96 + cheer * 0.10;
                        break;

                    case PetVisualState.Failed:
                        pose.OffsetX += Math.Sin(animClock * 34.0) * 5.0;
                        pose.BodyTiltDeg += Math.Sin(animClock * 26.0) * 6.0;
                        break;

                    case PetVisualState.RunningLeft:
                        pose.FlipX = true;
                        pose.OffsetX -= Math.Sin(animClock * 3.5) * 8.0;
                        pose.OffsetY -= Math.Abs(Math.Sin(animClock * 8.5)) * 6.0;
                        break;

                    case PetVisualState.RunningRight:
                        pose.OffsetX += Math.Sin(animClock * 3.5) * 8.0;
                        pose.OffsetY -= Math.Abs(Math.Sin(animClock * 8.5)) * 6.0;
                        break;

                    case PetVisualState.Waving:
                        pose.BodyTiltDeg += Math.Sin(animClock * 6.0) * 7.5;
                        break;
                }
            }

            // 3. Signature archetype reaction overlay
            if (_activeSignature.HasValue)
            {
                var sig = _activeSignature.Value;
                double nextElapsed = sig.Elapsed + dt;
                if (nextElapsed >= sig.Duration)
                {
                    _activeSignature = null;
                }
                else
                {
                    _activeSignature = (sig.Kind, nextElapsed, sig.Duration);
                    double u = nextElapsed / sig.Duration;
                    ApplySignatureOverlay(ref pose, sig.Kind, u);
                }
            }

            // 4. Special trick overlay
            if (_activeTrick.HasValue)
            {
                var tr = _activeTrick.Value;
                double nextElapsed = tr.Elapsed + dt;
                if (nextElapsed >= tr.Duration)
                {
                    _activeTrick = null;
                }
                else
                {
                    _activeTrick = (tr.Kind, nextElapsed, tr.Duration);
                    double u = nextElapsed / tr.Duration;
                    switch (tr.Kind)
                    {
                        case PetSpecialTrick.HappyFlip:
                            pose.OffsetY -= Math.Sin(u * Math.PI) * 28.0;
                            pose.BodyTiltDeg += u * 360.0;
                            break;
                        case PetSpecialTrick.ShyWiggle:
                            pose.OffsetX += Math.Sin(u * Math.PI * 6.0) * 9.0;
                            pose.YawDegY += Math.Sin(u * Math.PI * 6.0) * 22.0;
                            break;
                        case PetSpecialTrick.IdolCheer:
                            pose.OffsetY -= Math.Abs(Math.Sin(u * Math.PI * 2.0)) * 22.0;
                            break;
                        case PetSpecialTrick.CuriousTilt:
                            pose.BodyTiltDeg += Math.Sin(u * Math.PI) * 18.0;
                            pose.YawDegY += Math.Sin(u * Math.PI) * 16.0;
                            break;
                    }
                }
            }

            // 5. Spring impulses
            pose.OffsetY += _hopSpring.Value;
            pose.ScaleX *= Math.Clamp(1.0 + _squashSpring.Value * 0.08, 0.78, 1.28);
            pose.ScaleY *= Math.Clamp(1.0 - _squashSpring.Value * 0.08, 0.78, 1.28);
            pose.BodyTiltDeg += _tiltSpring.Value;
            pose.SheenShift = Math.Clamp(pose.YawDegY / 24.0, -0.6, 0.6);

            // 6. Step particle system
            for (int i = _particles.Count - 1; i >= 0; i--)
            {
                PetParticle p = _particles[i];
                p.Age += dt;
                if (p.Age >= p.Lifetime)
                {
                    _particles.RemoveAt(i);
                    continue;
                }
                double sway = Math.Sin(p.Phase + p.Age * 4.5) * 12.0;
                p.Position = new Point(
                    p.Position.X + (p.Velocity.X + sway) * dt,
                    p.Position.Y + p.Velocity.Y * dt);
            }

            return pose;
        }

        private void ApplyLocomotionProfile(ref PetPose pose, double t, ActiveOverlaySnapshot snapshot)
        {
            if (snapshot.IsSleeping)
            {
                return;
            }
            switch (LocomotionProfile)
            {
                case PetLocomotionProfile.LoafCalm:
                    pose.ScaleX *= 1.0 + 0.018 * Math.Sin(t * 2.0);
                    pose.ScaleY *= 1.0 - 0.018 * Math.Sin(t * 2.0);
                    pose.YawDegY += 6.5 * Math.Sin(t * 0.85);
                    break;

                case PetLocomotionProfile.FloatOrbit:
                    pose.OffsetY += Math.Sin(t * 2.2) * 5.5 - 3.0;
                    pose.OffsetX += Math.Cos(t * 1.1) * 3.2;
                    pose.YawDegY += Math.Sin(t * 1.1) * 12.0;
                    pose.PitchDegX += Math.Cos(t * 2.2) * 5.0;
                    break;

                case PetLocomotionProfile.JellyBounce:
                    double jelly = Math.Sin(t * 3.1);
                    pose.ScaleX *= 1.0 + 0.042 * jelly;
                    pose.ScaleY *= 1.0 - 0.042 * jelly;
                    pose.OffsetY -= Math.Max(0, -jelly) * 4.5;
                    pose.YawDegY += Math.Sin(t * 1.3) * 9.0;
                    break;

                case PetLocomotionProfile.MechKeystroke:
                    double quant = Math.Round(Math.Sin(t * 2.6) * 2.0) / 2.0;
                    pose.OffsetY -= Math.Abs(quant) * 2.2;
                    pose.YawDegY += quant * 9.5;
                    break;

                case PetLocomotionProfile.AgileTrot:
                    pose.OffsetY -= Math.Abs(Math.Sin(t * 3.4)) * 3.8;
                    pose.BodyTiltDeg += Math.Sin(t * 1.7) * 3.2;
                    pose.YawDegY += Math.Sin(t * 1.2) * 10.5;
                    break;

                case PetLocomotionProfile.PerchSnap:
                    double snapLook = Math.Tanh(Math.Sin(t * 1.35) * 3.2);
                    pose.YawDegY += snapLook * 11.0;
                    pose.ScaleY *= 1.0 + 0.015 * Math.Sin(t * 2.8);
                    break;
            }
        }

        private static void ApplySignatureOverlay(ref PetPose pose, PetInteractionArchetype kind, double u)
        {
            double arc = Math.Sin(u * Math.PI);
            switch (kind)
            {
                case PetInteractionArchetype.TakeoffFlight:
                    pose.OffsetY -= arc * 36.0;
                    pose.PitchDegX -= arc * 16.0;
                    break;
                case PetInteractionArchetype.ZoomiesRun:
                    pose.OffsetX += Math.Sin(u * Math.PI * 4.0) * 24.0;
                    pose.BodyTiltDeg += Math.Cos(u * Math.PI * 4.0) * 12.0;
                    break;
                case PetInteractionArchetype.BashfulShy:
                    pose.ScaleX *= 1.0 - arc * 0.08;
                    pose.YawDegY += Math.Sin(u * Math.PI * 5.0) * 24.0;
                    break;
                case PetInteractionArchetype.CozyPurrLoaf:
                    pose.ScaleX *= 1.0 + Math.Sin(u * Math.PI * 6.0) * 0.06;
                    pose.ScaleY *= 1.0 - Math.Sin(u * Math.PI * 6.0) * 0.05;
                    break;
                case PetInteractionArchetype.ElectricZap:
                    pose.OffsetY -= arc * 20.0;
                    pose.OffsetX += Math.Sin(u * Math.PI * 16.0) * 4.0;
                    break;
                case PetInteractionArchetype.BubbleSplash:
                    pose.OffsetY -= Math.Abs(Math.Sin(u * Math.PI * 2.0)) * 18.0;
                    break;
                case PetInteractionArchetype.GhostPhase:
                    pose.SpriteAlpha = 1.0 - arc * 0.58;
                    pose.OffsetY -= arc * 14.0;
                    break;
                case PetInteractionArchetype.ZenLevitate:
                    pose.OffsetY -= arc * 22.0;
                    pose.YawDegY += u * 360.0;
                    break;
                case PetInteractionArchetype.JellySlimeBounce:
                    double decay = (1.0 - u) * Math.Sin(u * Math.PI * 5.0);
                    pose.ScaleX *= 1.0 + decay * 0.18;
                    pose.ScaleY *= 1.0 - decay * 0.16;
                    pose.OffsetY -= arc * 18.0;
                    break;
                case PetInteractionArchetype.ArcadeClickClack:
                    pose.OffsetY -= Math.Abs(Math.Sin(u * Math.PI * 3.0)) * 22.0;
                    break;
            }
        }
    }
}
