using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using PetPetOverlay.Services;

namespace PetPetOverlay.Rendering
{
    public sealed class Sprite25DControl : Grid
    {
        private readonly Image _depthBack2;
        private readonly Image _depthBack1;
        private readonly Image _mainSprite;

        private readonly ScaleTransform _mainScale = new ScaleTransform(1, 1);
        private readonly SkewTransform _mainSkew = new SkewTransform(0, 0);
        private readonly RotateTransform _mainRotate = new RotateTransform(0);
        private readonly TranslateTransform _mainTranslate = new TranslateTransform(0, 0);

        private readonly TranslateTransform _back1Translate = new TranslateTransform(0, 0);
        private readonly TranslateTransform _back2Translate = new TranslateTransform(0, 0);

        private LoadedSkin? _activeSkin;
        private PetVisualState _lastState = PetVisualState.Idle;
        private int _sheetFrameIndex;
        private double _sheetFrameAccumSec;
        private int _gifFrameIndex;
        private double _gifFrameAccumSec;

        public Sprite25DControl()
        {
            Background = Brushes.Transparent;
            IsHitTestVisible = false;
            ClipToBounds = false;

            _depthBack2 = CreateLayerImage(opacity: 0.16);
            _depthBack1 = CreateLayerImage(opacity: 0.28);
            _mainSprite = CreateLayerImage(opacity: 1.0);

            TransformGroup mainGroup = new TransformGroup();
            mainGroup.Children.Add(_mainScale);
            mainGroup.Children.Add(_mainSkew);
            mainGroup.Children.Add(_mainRotate);
            mainGroup.Children.Add(_mainTranslate);
            _mainSprite.RenderTransform = mainGroup;
            _mainSprite.RenderTransformOrigin = new Point(0.5, 0.56);

            TransformGroup b1Group = new TransformGroup();
            b1Group.Children.Add(_mainScale);
            b1Group.Children.Add(_mainSkew);
            b1Group.Children.Add(_mainRotate);
            b1Group.Children.Add(_back1Translate);
            _depthBack1.RenderTransform = b1Group;
            _depthBack1.RenderTransformOrigin = new Point(0.5, 0.56);

            TransformGroup b2Group = new TransformGroup();
            b2Group.Children.Add(_mainScale);
            b2Group.Children.Add(_mainSkew);
            b2Group.Children.Add(_mainRotate);
            b2Group.Children.Add(_back2Translate);
            _depthBack2.RenderTransform = b2Group;
            _depthBack2.RenderTransformOrigin = new Point(0.5, 0.56);

            Children.Add(_depthBack2);
            Children.Add(_depthBack1);
            Children.Add(_mainSprite);
        }

        private static Image CreateLayerImage(double opacity)
        {
            return new Image
            {
                Stretch = Stretch.Uniform,
                HorizontalAlignment = HorizontalAlignment.Center,
                VerticalAlignment = VerticalAlignment.Bottom,
                Opacity = opacity,
                SnapsToDevicePixels = true,
                IsHitTestVisible = false
            };
        }

        public void ConfigureForSkin(LoadedSkin skin)
        {
            if (ReferenceEquals(_activeSkin, skin))
            {
                return;
            }
            _activeSkin = skin;
            _sheetFrameIndex = 0;
            _sheetFrameAccumSec = 0;
            _gifFrameIndex = 0;
            _gifFrameAccumSec = 0;

            BitmapScalingMode scaling = skin.PrefersPixelCrisp
                ? BitmapScalingMode.NearestNeighbor
                : BitmapScalingMode.HighQuality;

            RenderOptions.SetBitmapScalingMode(_mainSprite, scaling);
            RenderOptions.SetBitmapScalingMode(_depthBack1, scaling);
            RenderOptions.SetBitmapScalingMode(_depthBack2, scaling);
        }

        public void StepAndRender(double dt, ActiveOverlaySnapshot snapshot, PetPose pose, double visualSize)
        {
            if (_activeSkin == null || _activeSkin.Is3D)
            {
                return;
            }

            if (snapshot.State != _lastState)
            {
                _lastState = snapshot.State;
                _sheetFrameIndex = 0;
                _sheetFrameAccumSec = 0;
            }

            if (_activeSkin.Kind == SkinFormatKind.OpenPetsSheet && !snapshot.IsSleeping)
            {
                double frameInterval = 1.0 / Math.Max(1.0, snapshot.State.Fps());
                _sheetFrameAccumSec += dt;
                if (_sheetFrameAccumSec >= frameInterval)
                {
                    _sheetFrameAccumSec -= frameInterval;
                    _sheetFrameIndex++;
                }
            }
            else if (_activeSkin.Kind == SkinFormatKind.AnimatedGif &&
                     _activeSkin.GifDurationsSec != null &&
                     _activeSkin.GifDurationsSec.Length > 0)
            {
                double curDur = _activeSkin.GifDurationsSec[_gifFrameIndex % _activeSkin.GifDurationsSec.Length];
                _gifFrameAccumSec += dt;
                if (_gifFrameAccumSec >= curDur)
                {
                    _gifFrameAccumSec = 0;
                    _gifFrameIndex = (_gifFrameIndex + 1) % _activeSkin.GifDurationsSec.Length;
                }
            }

            BitmapSource? tex = _activeSkin.ResolveFrame(snapshot.State, _sheetFrameIndex, _gifFrameIndex);
            if (!ReferenceEquals(_mainSprite.Source, tex))
            {
                _mainSprite.Source = tex;
                _depthBack1.Source = tex;
                _depthBack2.Source = tex;
            }

            double targetBox = Math.Clamp(visualSize, 64.0, 220.0);
            _mainSprite.Width = targetBox;
            _mainSprite.Height = targetBox;
            _depthBack1.Width = targetBox;
            _depthBack1.Height = targetBox;
            _depthBack2.Width = targetBox;
            _depthBack2.Height = targetBox;

            Opacity = Math.Clamp(pose.SpriteAlpha, 0.05, 1.0);

            // 2.5D perspective foreshortening + acrylic/clay backing slice relief
            double yawRad = pose.YawDegY * (Math.PI / 180.0);
            double pitchRad = pose.PitchDegX * (Math.PI / 180.0);
            double foreshortenX = Math.Max(0.76, Math.Cos(yawRad));
            double foreshortenY = Math.Max(0.82, Math.Cos(pitchRad));

            _mainScale.ScaleX = pose.ScaleX * foreshortenX * (pose.FlipX ? -1.0 : 1.0);
            _mainScale.ScaleY = pose.ScaleY * foreshortenY;
            _mainSkew.AngleY = Math.Clamp(-pose.YawDegY * 0.22, -10.0, 10.0);
            _mainSkew.AngleX = Math.Clamp(pose.PitchDegX * 0.16, -8.0, 8.0);
            _mainRotate.Angle = pose.BodyTiltDeg;

            _mainTranslate.X = pose.OffsetX;
            _mainTranslate.Y = pose.OffsetY;

            double reliefX = -Math.Sin(yawRad) * 4.2;
            double reliefY = Math.Sin(pitchRad) * 3.2;

            _back1Translate.X = pose.OffsetX + reliefX;
            _back1Translate.Y = pose.OffsetY + reliefY;

            _back2Translate.X = pose.OffsetX + reliefX * 1.85;
            _back2Translate.Y = pose.OffsetY + reliefY * 1.85;
        }
    }
}
