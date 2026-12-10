using System;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Media3D;
using PetPetOverlay.Services;

namespace PetPetOverlay.Rendering
{
    public sealed class PetViewport3DControl : Grid
    {
        private sealed class ArticulatedJoint
        {
            public readonly Model3DGroup Group = new Model3DGroup();
            public readonly ScaleTransform3D Scale = new ScaleTransform3D(1, 1, 1);
            public readonly AxisAngleRotation3D RotX = new AxisAngleRotation3D(new Vector3D(1, 0, 0), 0);
            public readonly AxisAngleRotation3D RotY = new AxisAngleRotation3D(new Vector3D(0, 1, 0), 0);
            public readonly AxisAngleRotation3D RotZ = new AxisAngleRotation3D(new Vector3D(0, 0, 1), 0);
            public readonly TranslateTransform3D Translate;

            public ArticulatedJoint(double x = 0, double y = 0, double z = 0)
            {
                Translate = new TranslateTransform3D(x, y, z);
                Transform3DGroup tg = new Transform3DGroup();
                tg.Children.Add(Scale);
                tg.Children.Add(new RotateTransform3D(RotZ));
                tg.Children.Add(new RotateTransform3D(RotX));
                tg.Children.Add(new RotateTransform3D(RotY));
                tg.Children.Add(Translate);
                Group.Transform = tg;
            }

            public void SetEulerRadians(double rx, double ry, double rz)
            {
                RotX.Angle = rx * (180.0 / Math.PI);
                RotY.Angle = ry * (180.0 / Math.PI);
                RotZ.Angle = rz * (180.0 / Math.PI);
            }
        }

        private readonly Viewport3D _viewport;
        private readonly ArticulatedJoint _actorRoot = new ArticulatedJoint();

        private string _loadedSignature = string.Empty;
        private ArticulatedJoint? _headJoint;
        private ArticulatedJoint? _tailJoint;
        private ArticulatedJoint? _leftEarJoint;
        private ArticulatedJoint? _rightEarJoint;
        private ArticulatedJoint? _leftPawJoint;
        private ArticulatedJoint? _rightPawJoint;
        private ArticulatedJoint? _leftWingJoint;
        private ArticulatedJoint? _rightWingJoint;
        private ArticulatedJoint? _orbitCharmJoint;
        private double _pawRestY = -0.34;

        public PetViewport3DControl()
        {
            Background = Brushes.Transparent;
            IsHitTestVisible = false;
            ClipToBounds = false;

            _viewport = new Viewport3D
            {
                ClipToBounds = false,
                IsHitTestVisible = false
            };

            _viewport.Camera = new PerspectiveCamera
            {
                FieldOfView = 34.0,
                NearPlaneDistance = 0.1,
                FarPlaneDistance = 50.0,
                Position = new Point3D(0, 0.12, 3.75),
                LookDirection = new Vector3D(0, -0.12, -3.75),
                UpDirection = new Vector3D(0, 1, 0)
            };

            Model3DGroup lights = new Model3DGroup();
            // 3-point studio lighting + soft ambient fill
            lights.Children.Add(new DirectionalLight(Color.FromRgb(255, 247, 235), new Vector3D(-0.52, -0.56, -0.64)));
            lights.Children.Add(new PointLight(Color.FromRgb(166, 214, 255), new Point3D(-2.1, 0.7, 2.2)));
            lights.Children.Add(new DirectionalLight(Color.FromRgb(255, 224, 194), new Vector3D(0.42, -0.32, 0.85)));
            lights.Children.Add(new AmbientLight(Color.FromRgb(92, 94, 104)));

            _viewport.Children.Add(new ModelVisual3D { Content = lights });
            _viewport.Children.Add(new ModelVisual3D { Content = _actorRoot.Group });
            Children.Add(_viewport);
        }

        public void ConfigureForSkin(LoadedSkin skin)
        {
            string sig = skin.Kind == SkinFormatKind.Procedural3D
                ? $"proc:{skin.Preset3D.SkinId()}"
                : $"ext:{skin.ExternalModelPath}:{skin.ModifiedAtUtc.Ticks}";

            if (string.Equals(sig, _loadedSignature, StringComparison.Ordinal))
            {
                return;
            }
            _loadedSignature = sig;

            _actorRoot.Group.Children.Clear();
            _headJoint = null;
            _tailJoint = null;
            _leftEarJoint = null;
            _rightEarJoint = null;
            _leftPawJoint = null;
            _rightPawJoint = null;
            _leftWingJoint = null;
            _rightWingJoint = null;
            _orbitCharmJoint = null;
            _pawRestY = -0.34;

            if (skin.Kind == SkinFormatKind.Procedural3D)
            {
                switch (skin.Preset3D)
                {
                    case Procedural3DPetPreset.ClaySlime3D:
                        BuildClaySlime3D();
                        break;
                    case Procedural3DPetPreset.VoxelShiba3D:
                        BuildVoxelShiba3D();
                        break;
                    case Procedural3DPetPreset.ClayCapy3D:
                        BuildClayCapy3D();
                        break;
                    case Procedural3DPetPreset.VoxelCat3D:
                        BuildVoxelCat3D();
                        break;
                    case Procedural3DPetPreset.ClayBunny3D:
                        BuildClayBunny3D();
                        break;
                    case Procedural3DPetPreset.VoxelDragon3D:
                        BuildVoxelDragon3D();
                        break;
                }
            }
            else if (skin.Kind == SkinFormatKind.ExternalObj3D && !string.IsNullOrEmpty(skin.ExternalModelPath))
            {
                MeshGeometry3D mesh = ProceduralMeshBuilder.LoadNormalizedWavefrontObj(skin.ExternalModelPath);
                Material mat = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(236, 240, 248));
                ArticulatedJoint head = new ArticulatedJoint(0, 0, 0);
                head.Group.Children.Add(MakePart(mesh, mat, 0, 0, 0));
                _actorRoot.Group.Children.Add(head.Group);
                _headJoint = head;
            }
        }

        public void ApplyPose(ActiveOverlaySnapshot snapshot, PetPose pose, double animClock, double visualSize)
        {
            double sizeFactor = Math.Clamp(visualSize / 118.0, 0.72, 1.9);
            const double posScale = 0.0115;

            _actorRoot.Translate.OffsetX = pose.OffsetX * posScale;
            _actorRoot.Translate.OffsetY = (-pose.OffsetY * posScale) - 0.10;
            _actorRoot.Translate.OffsetZ = pose.DepthOffsetZ * 0.008;

            double sx = pose.ScaleX * sizeFactor * (pose.FlipX ? -1.0 : 1.0);
            double sy = pose.ScaleY * sizeFactor;
            double sz = (1.0 + (pose.ScaleX - 1.0) * 0.35) * sizeFactor;
            _actorRoot.Scale.ScaleX = sx;
            _actorRoot.Scale.ScaleY = sy;
            _actorRoot.Scale.ScaleZ = sz;

            double rootYawDeg = pose.YawDegY + Math.Sin(animClock * 0.65) * 9.0;
            double rootPitchDeg = pose.PitchDegX;
            double rootRollDeg = -pose.BodyTiltDeg;

            if (snapshot.State == PetVisualState.Jumping && !snapshot.IsSleeping)
            {
                double cycle = animClock % 1.25;
                if (cycle >= 0.12 && cycle < 0.56)
                {
                    double u = (cycle - 0.12) / 0.44;
                    rootYawDeg += Math.Sin(u * Math.PI * 2.0) * 65.0;
                }
            }
            if (snapshot.IsSleeping)
            {
                rootPitchDeg += 8.0;
                rootYawDeg = 10.0;
                rootRollDeg = 3.0;
            }

            _actorRoot.RotX.Angle = rootPitchDeg;
            _actorRoot.RotY.Angle = rootYawDeg;
            _actorRoot.RotZ.Angle = rootRollDeg;
            Opacity = Math.Clamp(pose.SpriteAlpha, 0.08, 1.0);

            if (_headJoint != null)
            {
                double hx = 0, hy = 0, hz = 0;
                if (snapshot.IsSleeping)
                {
                    hx = 0.22 + Math.Sin(animClock * 1.15) * 0.04;
                    hz = 0.08;
                }
                else
                {
                    switch (snapshot.State)
                    {
                        case PetVisualState.Idle:
                            hy = Math.Sin(animClock * 0.9) * 0.24;
                            hx = Math.Sin(animClock * 1.6) * 0.06;
                            break;
                        case PetVisualState.Running:
                            hx = 0.14 + Math.Sin(animClock * 10.0) * 0.04;
                            hy = Math.Sin(animClock * 2.1) * 0.10;
                            break;
                        case PetVisualState.Review:
                            hy = Math.Sin(animClock * 1.9) * 0.34;
                            hx = -0.06 + Math.Cos(animClock * 2.5) * 0.05;
                            break;
                        case PetVisualState.Waiting:
                            hz = -0.24;
                            hy = 0.20;
                            break;
                        case PetVisualState.Jumping:
                            hx = -0.12;
                            break;
                        case PetVisualState.Waving:
                            hz = Math.Sin(animClock * 4.8) * 0.16;
                            hy = 0.14;
                            break;
                        case PetVisualState.Failed:
                            hy = Math.Sin(animClock * 14.0) * 0.22;
                            hx = 0.16;
                            break;
                        default:
                            hy = Math.Sin(animClock * 1.4) * 0.18;
                            break;
                    }
                }
                _headJoint.SetEulerRadians(hx, hy, hz);
            }

            if (_tailJoint != null)
            {
                double speed = (snapshot.State == PetVisualState.Jumping || snapshot.State == PetVisualState.Waving)
                    ? 8.5
                    : (snapshot.IsSleeping ? 1.2 : 3.6);
                double amp = snapshot.IsSleeping ? 0.08 : 0.32;
                _tailJoint.SetEulerRadians(
                    -0.45 + Math.Cos(animClock * speed * 0.5) * 0.08,
                    0,
                    Math.Sin(animClock * speed) * amp);
            }

            if (_leftEarJoint != null && _rightEarJoint != null)
            {
                double twitch = snapshot.IsSleeping
                    ? 0.0
                    : Math.Pow(Math.Max(0.0, Math.Sin(animClock * 2.3)), 6.0) * 0.18;
                _leftEarJoint.SetEulerRadians(twitch, 0, 0.22 + twitch * 0.4);
                _rightEarJoint.SetEulerRadians(0, 0, -0.22 - twitch * 0.25);
            }

            if (_leftPawJoint != null && _rightPawJoint != null)
            {
                if (snapshot.State == PetVisualState.Running && !snapshot.IsSleeping)
                {
                    double tap = Math.Sin(animClock * 14.0);
                    _leftPawJoint.Translate.OffsetY = _pawRestY + Math.Max(0, tap) * 0.05;
                    _rightPawJoint.Translate.OffsetY = _pawRestY + Math.Max(0, -tap) * 0.05;
                }
                else
                {
                    _leftPawJoint.Translate.OffsetY = _pawRestY;
                    _rightPawJoint.Translate.OffsetY = _pawRestY;
                }
            }

            if (_orbitCharmJoint != null)
            {
                double angle = animClock * 1.55;
                _orbitCharmJoint.Translate.OffsetX = Math.Cos(angle) * 0.68;
                _orbitCharmJoint.Translate.OffsetY = 0.38 + Math.Sin(angle * 2.0) * 0.07;
                _orbitCharmJoint.Translate.OffsetZ = Math.Sin(angle) * 0.52;
                _orbitCharmJoint.SetEulerRadians(0, angle * 1.4, 0.25);
            }

            if (_leftWingJoint != null && _rightWingJoint != null)
            {
                double wingSpeed = (snapshot.State == PetVisualState.Jumping || snapshot.State == PetVisualState.Running)
                    ? 10.5
                    : (snapshot.IsSleeping ? 1.2 : 4.2);
                double wingAmp = snapshot.IsSleeping
                    ? 0.06
                    : ((snapshot.State == PetVisualState.Jumping || snapshot.State == PetVisualState.Running) ? 0.42 : 0.22);
                double flap = Math.Sin(animClock * wingSpeed) * wingAmp;
                _leftWingJoint.SetEulerRadians(0.18, 0.28 + flap, 0.24 + flap * 0.5);
                _rightWingJoint.SetEulerRadians(0.18, -0.28 - flap, -0.24 - flap * 0.5);
            }
        }

        private static GeometryModel3D MakePart(
            MeshGeometry3D mesh,
            Material material,
            double x,
            double y,
            double z,
            double sx = 1.0,
            double sy = 1.0,
            double sz = 1.0,
            double rxDeg = 0,
            double ryDeg = 0,
            double rzDeg = 0)
        {
            GeometryModel3D model = new GeometryModel3D(mesh, material)
            {
                BackMaterial = material
            };
            Transform3DGroup tg = new Transform3DGroup();
            if (Math.Abs(sx - 1.0) > 1e-4 || Math.Abs(sy - 1.0) > 1e-4 || Math.Abs(sz - 1.0) > 1e-4)
            {
                tg.Children.Add(new ScaleTransform3D(sx, sy, sz));
            }
            if (Math.Abs(rzDeg) > 1e-4)
            {
                tg.Children.Add(new RotateTransform3D(new AxisAngleRotation3D(new Vector3D(0, 0, 1), rzDeg)));
            }
            if (Math.Abs(rxDeg) > 1e-4)
            {
                tg.Children.Add(new RotateTransform3D(new AxisAngleRotation3D(new Vector3D(1, 0, 0), rxDeg)));
            }
            if (Math.Abs(ryDeg) > 1e-4)
            {
                tg.Children.Add(new RotateTransform3D(new AxisAngleRotation3D(new Vector3D(0, 1, 0), ryDeg)));
            }
            if (Math.Abs(x) > 1e-4 || Math.Abs(y) > 1e-4 || Math.Abs(z) > 1e-4)
            {
                tg.Children.Add(new TranslateTransform3D(x, y, z));
            }
            model.Transform = tg;
            return model;
        }

        // 1. clay-slime-3d
        private void BuildClaySlime3D()
        {
            Material mintClay = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(61, 217, 173), 38, 70);
            Material darkEye = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(23, 26, 38), 72, 140);
            Material glintMat = ProceduralMeshBuilder.CreateEmissiveMaterial(Colors.White, Color.FromRgb(230, 230, 235));
            Material cheekMat = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(250, 138, 163), 24, 35);
            Material cloudMat = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(252, 250, 247), 20, 30);
            Material goldStar = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(255, 209, 56), 54, 150);

            _actorRoot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.48), mintClay, 0, 0, 0, 1.12, 0.88, 1.04));

            ArticulatedJoint face = new ArticulatedJoint(0, 0.02, 0);
            foreach (double side in new[] { -1.0, 1.0 })
            {
                face.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.072), darkEye, side * 0.175, 0.03, 0.455, 1.0, 1.16, 0.72));
                face.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.024), glintMat, side * 0.175 - 0.02, 0.06, 0.502));
                face.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.068), cheekMat, side * 0.28, -0.08, 0.39, 1.3, 0.65, 0.48));
            }
            face.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateTorusSmileArc(0.062, 0.017), darkEye, 0, -0.01, 0.46));

            (double X, double Y, double Z, double R)[] puffs =
            {
                (0.0, 0.44, 0.02, 0.14),
                (-0.11, 0.40, 0.02, 0.105),
                (0.11, 0.40, 0.02, 0.105),
                (0.0, 0.41, -0.08, 0.10)
            };
            foreach (var p in puffs)
            {
                face.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(p.R), cloudMat, p.X, p.Y, p.Z));
            }
            _actorRoot.Group.Children.Add(face.Group);
            _headJoint = face;

            ArticulatedJoint charm = new ArticulatedJoint(0.66, 0.36, 0.12);
            charm.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateOctahedron(0.088), goldStar, 0, 0, 0));
            _actorRoot.Group.Children.Add(charm.Group);
            _orbitCharmJoint = charm;
        }

        // 2. voxel-shiba-3d
        private void BuildVoxelShiba3D()
        {
            Material golden = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(245, 158, 51));
            Material cream = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(252, 245, 227));
            Material dark = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(28, 28, 38), 64, 120);
            Material glint = ProceduralMeshBuilder.CreateEmissiveMaterial(Colors.White, Color.FromRgb(220, 220, 225));
            Material blush = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(250, 133, 148));
            Material bandana = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(235, 61, 61));

            _actorRoot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.46, 0.38, 0.48, 0.055), golden, 0, -0.18, -0.02));
            _actorRoot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.30, 0.28, 0.08, 0.03), cream, 0, -0.19, 0.21));
            _actorRoot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.50, 0.08, 0.52, 0.035), bandana, 0, 0.02, -0.01));

            MeshGeometry3D pawMesh = ProceduralMeshBuilder.CreateChamferedBox(0.14, 0.16, 0.16, 0.035);
            _pawRestY = -0.34;
            ArticulatedJoint fl = new ArticulatedJoint(-0.15, -0.34, 0.17);
            fl.Group.Children.Add(MakePart(pawMesh, cream, 0, 0, 0));
            ArticulatedJoint fr = new ArticulatedJoint(0.15, -0.34, 0.17);
            fr.Group.Children.Add(MakePart(pawMesh, cream, 0, 0, 0));
            _actorRoot.Group.Children.Add(fl.Group);
            _actorRoot.Group.Children.Add(fr.Group);
            _leftPawJoint = fl;
            _rightPawJoint = fr;

            _actorRoot.Group.Children.Add(MakePart(pawMesh, cream, -0.15, -0.34, -0.16));
            _actorRoot.Group.Children.Add(MakePart(pawMesh, cream, 0.15, -0.34, -0.16));

            ArticulatedJoint tail = new ArticulatedJoint(0, -0.12, -0.25);
            tail.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.14, 0.28, 0.14, 0.05), golden, 0, 0.12, -0.05));
            tail.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.13, 0.13, 0.13, 0.05), cream, 0, 0.24, 0.03));
            _actorRoot.Group.Children.Add(tail.Group);
            _tailJoint = tail;

            ArticulatedJoint head = new ArticulatedJoint(0, 0.24, 0.02);
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.62, 0.50, 0.54, 0.08), golden, 0, 0, 0));
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.54, 0.24, 0.10, 0.04), cream, 0, -0.10, 0.24));
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.22, 0.15, 0.16, 0.045), cream, 0, -0.09, 0.30));
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.09, 0.06, 0.06, 0.02), dark, 0, -0.04, 0.37));

            foreach (double side in new[] { -1.0, 1.0 })
            {
                head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.085, 0.10, 0.05, 0.02), dark, side * 0.15, 0.03, 0.265));
                head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.03, 0.03, 0.02, 0.008), glint, side * 0.15 - 0.018, 0.055, 0.288));
                head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.08, 0.045, 0.04, 0.015), cream, side * 0.15, 0.125, 0.265));
                head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.095, 0.05, 0.04, 0.015), blush, side * 0.23, -0.075, 0.265));
            }

            ArticulatedJoint lEar = MakePointedEar(-1, golden, cream);
            ArticulatedJoint rEar = MakePointedEar(1, golden, cream);
            head.Group.Children.Add(lEar.Group);
            head.Group.Children.Add(rEar.Group);
            _actorRoot.Group.Children.Add(head.Group);

            _headJoint = head;
            _leftEarJoint = lEar;
            _rightEarJoint = rEar;
        }

        // 3. clay-capy-3d
        private void BuildClayCapy3D()
        {
            Material cocoa = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(158, 112, 77), 24, 40);
            Material darkSnout = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(112, 77, 54), 22, 35);
            Material darkEye = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(28, 23, 20), 60, 100);
            Material blush = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(245, 143, 148));
            Material yuzu = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(250, 148, 31), 40, 80);
            Material leaf = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(56, 189, 92));

            _actorRoot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.45), cocoa, 0, -0.14, -0.02, 1.06, 0.86, 1.16));

            MeshGeometry3D pawGeo = ProceduralMeshBuilder.CreateSphere(0.10);
            _pawRestY = -0.44;
            ArticulatedJoint fl = new ArticulatedJoint(-0.20, -0.44, 0.24);
            fl.Group.Children.Add(MakePart(pawGeo, darkSnout, 0, 0, 0, 1.0, 0.75, 1.2));
            ArticulatedJoint fr = new ArticulatedJoint(0.20, -0.44, 0.24);
            fr.Group.Children.Add(MakePart(pawGeo, darkSnout, 0, 0, 0, 1.0, 0.75, 1.2));
            _actorRoot.Group.Children.Add(fl.Group);
            _actorRoot.Group.Children.Add(fr.Group);
            _leftPawJoint = fl;
            _rightPawJoint = fr;

            _actorRoot.Group.Children.Add(MakePart(pawGeo, darkSnout, -0.21, -0.44, -0.22, 1.0, 0.75, 1.2));
            _actorRoot.Group.Children.Add(MakePart(pawGeo, darkSnout, 0.21, -0.44, -0.22, 1.0, 0.75, 1.2));

            ArticulatedJoint head = new ArticulatedJoint(0, 0.24, 0.12);
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.32), cocoa, 0, 0, 0, 1.04, 0.94, 1.08));
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.36, 0.26, 0.32, 0.10), darkSnout, 0, -0.04, 0.22));
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.038), darkEye, 0, 0.02, 0.375, 1.2, 0.8, 0.8));

            foreach (double side in new[] { -1.0, 1.0 })
            {
                head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.095, 0.028, 0.04, 0.012), darkEye, side * 0.145, 0.08, 0.295));
                head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.055), blush, side * 0.22, -0.02, 0.265, 1.2, 0.65, 0.45));
            }

            ArticulatedJoint lEar = new ArticulatedJoint(-0.22, 0.23, -0.04);
            lEar.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.082), darkSnout, 0, 0, 0, 0.85, 1.0, 0.65));
            ArticulatedJoint rEar = new ArticulatedJoint(0.22, 0.23, -0.04);
            rEar.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.082), darkSnout, 0, 0, 0, 0.85, 1.0, 0.65));
            head.Group.Children.Add(lEar.Group);
            head.Group.Children.Add(rEar.Group);

            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.12), yuzu, 0, 0.35, 0.04, 1.06, 0.90, 1.06));
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.055), leaf, 0.05, 0.46, 0.04, 1.3, 0.35, 0.65, 0, 0, 20));
            _actorRoot.Group.Children.Add(head.Group);

            _headJoint = head;
            _leftEarJoint = lEar;
            _rightEarJoint = rEar;
        }

        // 4. voxel-cat-3d
        private void BuildVoxelCat3D()
        {
            Material midnight = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(33, 41, 59));
            Material slate = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(61, 71, 97));
            Material emerald = ProceduralMeshBuilder.CreateEmissiveMaterial(Color.FromRgb(51, 224, 158), Color.FromRgb(18, 120, 82));
            Material pinkEar = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(250, 148, 173));
            Material glint = ProceduralMeshBuilder.CreateEmissiveMaterial(Colors.White, Color.FromRgb(225, 225, 230));
            Material cyanScreen = ProceduralMeshBuilder.CreateEmissiveMaterial(Color.FromRgb(56, 189, 248), Color.FromRgb(20, 110, 170));

            _actorRoot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.44, 0.38, 0.44, 0.055), midnight, 0, -0.18, -0.02));
            _actorRoot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.26, 0.16, 0.06, 0.02), slate, 0, -0.17, 0.20));
            _actorRoot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.18, 0.09, 0.03, 0.01), cyanScreen, 0, -0.17, 0.22));

            MeshGeometry3D pawMesh = ProceduralMeshBuilder.CreateChamferedBox(0.13, 0.15, 0.15, 0.035);
            _pawRestY = -0.34;
            ArticulatedJoint fl = new ArticulatedJoint(-0.14, -0.34, 0.16);
            fl.Group.Children.Add(MakePart(pawMesh, slate, 0, 0, 0));
            ArticulatedJoint fr = new ArticulatedJoint(0.14, -0.34, 0.16);
            fr.Group.Children.Add(MakePart(pawMesh, slate, 0, 0, 0));
            _actorRoot.Group.Children.Add(fl.Group);
            _actorRoot.Group.Children.Add(fr.Group);
            _leftPawJoint = fl;
            _rightPawJoint = fr;

            _actorRoot.Group.Children.Add(MakePart(pawMesh, slate, -0.14, -0.34, -0.16));
            _actorRoot.Group.Children.Add(MakePart(pawMesh, slate, 0.14, -0.34, -0.16));

            ArticulatedJoint tail = new ArticulatedJoint(0, -0.18, -0.23);
            tail.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.10, 0.34, 0.10, 0.04), midnight, 0, 0.15, -0.04));
            _actorRoot.Group.Children.Add(tail.Group);
            _tailJoint = tail;

            ArticulatedJoint head = new ArticulatedJoint(0, 0.23, 0.02);
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.58, 0.46, 0.50, 0.075), midnight, 0, 0, 0));
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.065, 0.045, 0.04, 0.015), pinkEar, 0, -0.055, 0.255));

            foreach (double side in new[] { -1.0, 1.0 })
            {
                head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.10, 0.11, 0.04, 0.02), emerald, side * 0.14, 0.02, 0.245));
                head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.032, 0.032, 0.02, 0.008), glint, side * 0.14 - 0.02, 0.048, 0.262));
            }

            ArticulatedJoint lEar = MakePointedEar(-1, midnight, pinkEar, xPos: 0.19, yPos: 0.21);
            ArticulatedJoint rEar = MakePointedEar(1, midnight, pinkEar, xPos: 0.19, yPos: 0.21);
            head.Group.Children.Add(lEar.Group);
            head.Group.Children.Add(rEar.Group);
            _actorRoot.Group.Children.Add(head.Group);

            _headJoint = head;
            _leftEarJoint = lEar;
            _rightEarJoint = rEar;
        }

        // 5. clay-bunny-3d
        private void BuildClayBunny3D()
        {
            Material mochiWhite = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(252, 245, 248), 34, 65);
            Material rosePink = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(250, 143, 173));
            Material darkEye = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(26, 26, 38), 70, 130);
            Material glint = ProceduralMeshBuilder.CreateEmissiveMaterial(Colors.White, Color.FromRgb(225, 225, 230));
            Material carrot = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(250, 117, 36));
            Material leaf = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(61, 199, 97));

            _actorRoot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.38), mochiWhite, 0, -0.20, 0, 1.02, 0.92, 0.96));

            ArticulatedJoint tail = new ArticulatedJoint(0, -0.26, -0.35);
            tail.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.11), mochiWhite, 0, 0, 0));
            _actorRoot.Group.Children.Add(tail.Group);
            _tailJoint = tail;

            _actorRoot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateCone(0.02, 0.08, 0.24), carrot, 0, -0.20, 0.36, 1, 1, 1, 130, 0, -14));
            _actorRoot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.045), leaf, 0.03, -0.10, 0.38));

            MeshGeometry3D pawGeo = ProceduralMeshBuilder.CreateSphere(0.095);
            _pawRestY = -0.24;
            ArticulatedJoint fl = new ArticulatedJoint(-0.15, -0.24, 0.33);
            fl.Group.Children.Add(MakePart(pawGeo, mochiWhite, 0, 0, 0));
            ArticulatedJoint fr = new ArticulatedJoint(0.15, -0.24, 0.33);
            fr.Group.Children.Add(MakePart(pawGeo, mochiWhite, 0, 0, 0));
            _actorRoot.Group.Children.Add(fl.Group);
            _actorRoot.Group.Children.Add(fr.Group);
            _leftPawJoint = fl;
            _rightPawJoint = fr;

            ArticulatedJoint head = new ArticulatedJoint(0, 0.22, 0.02);
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.34), mochiWhite, 0, 0, 0, 1.08, 0.92, 0.98));
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.026), rosePink, 0, -0.02, 0.335));

            foreach (double side in new[] { -1.0, 1.0 })
            {
                head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.056), darkEye, side * 0.135, 0.03, 0.305));
                head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.019), glint, side * 0.135 - 0.016, 0.052, 0.348));
                head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateSphere(0.058), rosePink, side * 0.21, -0.05, 0.275, 1.25, 0.65, 0.45));
            }

            ArticulatedJoint lEar = MakeFloppyBunnyEar(-1, mochiWhite, rosePink);
            ArticulatedJoint rEar = MakeFloppyBunnyEar(1, mochiWhite, rosePink);
            head.Group.Children.Add(lEar.Group);
            head.Group.Children.Add(rEar.Group);
            _actorRoot.Group.Children.Add(head.Group);

            _headJoint = head;
            _leftEarJoint = lEar;
            _rightEarJoint = rEar;
        }

        // 6. voxel-dragon-3d
        private void BuildVoxelDragon3D()
        {
            Material jade = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(23, 184, 133), 36, 75);
            Material mintBelly = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(219, 247, 232));
            Material goldHorn = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(250, 199, 51), 54, 140);
            Material darkEye = ProceduralMeshBuilder.CreateClayMaterial(Color.FromRgb(23, 28, 41), 68, 130);
            Material glint = ProceduralMeshBuilder.CreateEmissiveMaterial(Colors.White, Color.FromRgb(225, 225, 230));

            _actorRoot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.46, 0.40, 0.46, 0.055), jade, 0, -0.18, -0.02));
            _actorRoot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.30, 0.28, 0.08, 0.03), mintBelly, 0, -0.19, 0.20));

            MeshGeometry3D pawMesh = ProceduralMeshBuilder.CreateChamferedBox(0.13, 0.15, 0.15, 0.035);
            _pawRestY = -0.34;
            ArticulatedJoint fl = new ArticulatedJoint(-0.15, -0.34, 0.17);
            fl.Group.Children.Add(MakePart(pawMesh, jade, 0, 0, 0));
            ArticulatedJoint fr = new ArticulatedJoint(0.15, -0.34, 0.17);
            fr.Group.Children.Add(MakePart(pawMesh, jade, 0, 0, 0));
            _actorRoot.Group.Children.Add(fl.Group);
            _actorRoot.Group.Children.Add(fr.Group);
            _leftPawJoint = fl;
            _rightPawJoint = fr;

            ArticulatedJoint lWing = new ArticulatedJoint(-0.22, -0.06, -0.18);
            lWing.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.28, 0.22, 0.05, 0.02), mintBelly, -0.15, 0.08, -0.04));
            ArticulatedJoint rWing = new ArticulatedJoint(0.22, -0.06, -0.18);
            rWing.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.28, 0.22, 0.05, 0.02), mintBelly, 0.15, 0.08, -0.04));
            _actorRoot.Group.Children.Add(lWing.Group);
            _actorRoot.Group.Children.Add(rWing.Group);
            _leftWingJoint = lWing;
            _rightWingJoint = rWing;

            ArticulatedJoint tail = new ArticulatedJoint(0, -0.22, -0.24);
            tail.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.16, 0.16, 0.28, 0.04), jade, 0, 0.06, -0.12));
            tail.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.08, 0.10, 0.10, 0.02), goldHorn, 0, 0.16, -0.18));
            _actorRoot.Group.Children.Add(tail.Group);
            _tailJoint = tail;

            ArticulatedJoint head = new ArticulatedJoint(0, 0.24, 0.04);
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.56, 0.44, 0.50, 0.07), jade, 0, 0, 0));
            head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.36, 0.18, 0.18, 0.045), mintBelly, 0, -0.10, 0.24));

            foreach (double side in new[] { -1.0, 1.0 })
            {
                head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.088, 0.105, 0.04, 0.02), darkEye, side * 0.145, 0.04, 0.248));
                head.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateChamferedBox(0.03, 0.03, 0.02, 0.008), glint, side * 0.145 - 0.018, 0.066, 0.264));
            }

            ArticulatedJoint lHorn = new ArticulatedJoint(-0.16, 0.22, -0.02);
            lHorn.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateCone(0.015, 0.075, 0.20), goldHorn, 0, 0.08, 0, 1, 1, 1, -10, 0, 14));
            ArticulatedJoint rHorn = new ArticulatedJoint(0.16, 0.22, -0.02);
            rHorn.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateCone(0.015, 0.075, 0.20), goldHorn, 0, 0.08, 0, 1, 1, 1, -10, 0, -14));
            head.Group.Children.Add(lHorn.Group);
            head.Group.Children.Add(rHorn.Group);
            _actorRoot.Group.Children.Add(head.Group);

            _headJoint = head;
            _leftEarJoint = lHorn;
            _rightEarJoint = rHorn;
        }

        private static ArticulatedJoint MakePointedEar(double side, Material outerMat, Material innerMat, double xPos = 0.21, double yPos = 0.23)
        {
            ArticulatedJoint pivot = new ArticulatedJoint(side * xPos, yPos, -0.02);
            pivot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateCone(0.02, 0.115, 0.21), outerMat, 0, 0.08, 0, 1, 1, 1, 0, 0, -side * 12));
            pivot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateCone(0.01, 0.062, 0.135), innerMat, 0, 0.07, 0.04, 1, 1, 1, 0, 0, -side * 12));
            return pivot;
        }

        private static ArticulatedJoint MakeFloppyBunnyEar(double side, Material outerMat, Material innerMat)
        {
            ArticulatedJoint pivot = new ArticulatedJoint(side * 0.24, 0.20, 0.0);
            pivot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateCapsule(0.082, 0.38), outerMat, side * 0.06, -0.06, 0.02, 1, 1, 1, 6, 0, side * 28));
            pivot.Group.Children.Add(MakePart(ProceduralMeshBuilder.CreateCapsule(0.046, 0.25), innerMat, side * 0.06, -0.07, 0.068, 1, 1, 1, 6, 0, side * 28));
            return pivot;
        }
    }
}
