using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Threading;
using Microsoft.Win32;
using PetPetOverlay.Rendering;
using PetPetOverlay.Services;
using Localization = PetPetOverlay.Services.Localization;

namespace PetPetOverlay.Views
{
    public partial class OverlayWindow : Window
    {
        private sealed class AutocompleteCandidate
        {
            public string InsertToken { get; init; } = string.Empty;
            public string DisplayText { get; init; } = string.Empty;
            public bool IsFileAttachment { get; init; }
            public string? FilePath { get; init; }

            public override string ToString() => DisplayText;
        }

        private readonly StateStore _stateStore;
        private readonly AgyClient _agyClient;
        private readonly WindowSnapper _windowSnapper;
        private readonly PetChoreographer _choreographer = new PetChoreographer();
        private readonly DispatcherTimer _animTimer;
        private readonly DispatcherTimer _stateTickTimer;
        private readonly Stopwatch _clock = Stopwatch.StartNew();

        private readonly List<string> _attachedFilePaths = new List<string>();
        private readonly List<AutocompleteCandidate> _autocompleteItems = new List<AutocompleteCandidate>();

        private IntPtr _hwnd = IntPtr.Zero;
        private LoadedSkin? _activeSkin;
        private double _lastFrameTimeSec;
        private bool _isHoveringInteractive;
        private bool _isDraggingWindow;
        private Point _dragStartScreenDip;
        private Point _windowStartOriginDip;
        private bool _dragMovedSignificantly;
        private Point? _lastHoverMousePos;
        private int _resultPageIndex;

        public Action<int>? OnRequestOpenControlCenter { get; set; }
        public Action? OnRequestOpenWebStudio { get; set; }
        public Action? OnStateChangedForTray { get; set; }

        public PetChoreographer Choreographer => _choreographer;

        public OverlayWindow(StateStore stateStore, AgyClient agyClient, WindowSnapper windowSnapper)
        {
            InitializeComponent();
            _stateStore = stateStore;
            _agyClient = agyClient;
            _windowSnapper = windowSnapper;

            _animTimer = new DispatcherTimer(DispatcherPriority.Render)
            {
                Interval = TimeSpan.FromMilliseconds(16)
            };
            _animTimer.Tick += OnAnimationFrame;

            _stateTickTimer = new DispatcherTimer
            {
                Interval = TimeSpan.FromMilliseconds(450)
            };
            _stateTickTimer.Tick += OnPeriodicTick;

            _stateStore.SnapshotChanged += snap => Dispatcher.BeginInvoke(() => ApplySnapshotUI(snap));
            Localization.LanguageChanged += () => Dispatcher.BeginInvoke(RefreshLocalizedLabels);
        }

        private void OnWindowLoaded(object sender, RoutedEventArgs e)
        {
            _hwnd = new WindowInteropHelper(this).Handle;
            Win32Interop.ConfigureOverlayWindowStyles(_hwnd, _stateStore.Config.ClickThrough);

            HwndSource? source = HwndSource.FromHwnd(_hwnd);
            source?.AddHook(WndProc);

            PositionInitialWindow();
            RefreshLocalizedLabels();
            ApplyVisualPreferences();
            ApplySnapshotUI(_stateStore.GetSnapshot());

            _lastFrameTimeSec = _clock.Elapsed.TotalSeconds;
            _animTimer.Start();
            _stateTickTimer.Start();
        }

        private void OnWindowClosing(object? sender, System.ComponentModel.CancelEventArgs e)
        {
            _animTimer.Stop();
            _stateTickTimer.Stop();
        }

        public void SetClickThrough(bool enabled)
        {
            _stateStore.Config.ClickThrough = enabled;
            _stateStore.SaveConfig();
            if (_hwnd != IntPtr.Zero)
            {
                Win32Interop.ConfigureOverlayWindowStyles(_hwnd, enabled);
            }
        }

        public void ApplyVisualPreferences()
        {
            PetHitBox.Opacity = Math.Clamp(_stateStore.Config.PetOpacity, 0.25, 1.0);
            UpdateDockVisibility();
            ApplySnapshotUI(_stateStore.GetSnapshot());
        }

        public void SetActiveSkin(LoadedSkin skin)
        {
            _activeSkin = skin;
            _stateStore.Config.ArchetypeOverrides.TryGetValue(skin.Id, out string? overrideRaw);
            _choreographer.ConfigureForSkin(skin, overrideRaw);

            if (skin.Is3D)
            {
                Pet3DHost.Visibility = Visibility.Visible;
                Pet25DHost.Visibility = Visibility.Collapsed;
                Pet3DHost.ConfigureForSkin(skin);
            }
            else
            {
                Pet3DHost.Visibility = Visibility.Collapsed;
                Pet25DHost.Visibility = Visibility.Visible;
                Pet25DHost.ConfigureForSkin(skin);
            }
        }

        public void OpenNewChatComposer()
        {
            ResultPagerCard.Visibility = Visibility.Collapsed;
            ComposerCard.Visibility = Visibility.Visible;
            UpdateDockVisibility();
            ComposerInputBox.Focus();
        }

        private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
        {
            if (msg == Win32Interop.WM_NCHITTEST)
            {
                if (_stateStore.Config.ClickThrough)
                {
                    handled = true;
                    return new IntPtr(Win32Interop.HTTRANSPARENT);
                }

                var (screenX, screenY) = Win32Interop.UnpackSignedScreenPoint(lParam);
                Point localPt = PointFromScreen(new Point(screenX, screenY));

                if (!IsPointInsideInteractiveRegion(localPt))
                {
                    handled = true;
                    return new IntPtr(Win32Interop.HTTRANSPARENT);
                }
            }
            return IntPtr.Zero;
        }

        private bool IsPointInsideInteractiveRegion(Point windowPt)
        {
            if (IsElementHit(PetHitBox, windowPt, inflate: 6.0))
            {
                return true;
            }
            if (BellBadgeButton.Visibility == Visibility.Visible && IsElementHit(BellBadgeButton, windowPt, inflate: 4.0))
            {
                return true;
            }
            if (QuickDockBorder.Visibility == Visibility.Visible && IsElementHit(QuickDockBorder, windowPt, inflate: 4.0))
            {
                return true;
            }
            if (RunningCard.Visibility == Visibility.Visible && IsElementHit(RunningCard, windowPt, inflate: 4.0))
            {
                return true;
            }
            if (ComposerCard.Visibility == Visibility.Visible && IsElementHit(ComposerCard, windowPt, inflate: 4.0))
            {
                return true;
            }
            if (AutocompleteCard.Visibility == Visibility.Visible && IsElementHit(AutocompleteCard, windowPt, inflate: 4.0))
            {
                return true;
            }
            if (ResultPagerCard.Visibility == Visibility.Visible && IsElementHit(ResultPagerCard, windowPt, inflate: 4.0))
            {
                return true;
            }
            return false;
        }

        private bool IsElementHit(FrameworkElement element, Point windowPt, double inflate)
        {
            if (!element.IsVisible || element.ActualWidth <= 0 || element.ActualHeight <= 0)
            {
                return false;
            }
            Point topLeft = element.TranslatePoint(new Point(0, 0), this);
            Rect bounds = new Rect(topLeft.X - inflate, topLeft.Y - inflate, element.ActualWidth + inflate * 2, element.ActualHeight + inflate * 2);
            return bounds.Contains(windowPt);
        }

        private void PositionInitialWindow()
        {
            DpiScale dpi = VisualTreeHelper.GetDpi(this);
            Point? snapped = _windowSnapper.ComputeTargetDipOrigin(new Size(Width, Height), dpi.DpiScaleX, dpi.DpiScaleY, requireForeground: false);
            if (snapped.HasValue)
            {
                Left = snapped.Value.X;
                Top = snapped.Value.Y;
                return;
            }

            if (_stateStore.Config.SavedWindowLeft.HasValue && _stateStore.Config.SavedWindowTop.HasValue)
            {
                Left = _stateStore.Config.SavedWindowLeft.Value;
                Top = _stateStore.Config.SavedWindowTop.Value;
                return;
            }

            Rect work = SystemParameters.WorkArea;
            Left = Math.Max(work.Left + 20, work.Right - Width - 36);
            Top = Math.Max(work.Top + 20, work.Bottom - Height - 36);
        }

        public void SnapNowIfEnabled(bool requireForeground)
        {
            if (_isDraggingWindow || !_windowSnapper.IsSnapEnabled)
            {
                return;
            }
            DpiScale dpi = VisualTreeHelper.GetDpi(this);
            Point? target = _windowSnapper.ComputeTargetDipOrigin(new Size(Width, Height), dpi.DpiScaleX, dpi.DpiScaleY, requireForeground);
            if (target.HasValue)
            {
                if (Math.Abs(Left - target.Value.X) > 1.0 || Math.Abs(Top - target.Value.Y) > 1.0)
                {
                    Left = target.Value.X;
                    Top = target.Value.Y;
                }
            }
        }

        private void OnPeriodicTick(object? sender, EventArgs e)
        {
            _stateStore.Tick();
            SnapNowIfEnabled(requireForeground: true);
        }

        private void OnAnimationFrame(object? sender, EventArgs e)
        {
            double nowSec = _clock.Elapsed.TotalSeconds;
            double dt = Math.Clamp(nowSec - _lastFrameTimeSec, 0.001, 0.05);
            _lastFrameTimeSec = nowSec;

            ActiveOverlaySnapshot snapshot = _stateStore.GetSnapshot();
            PetPose pose = _choreographer.Step(dt, nowSec, snapshot);
            double petSize = _stateStore.Config.PetSize;

            if (_activeSkin != null)
            {
                if (_activeSkin.Is3D)
                {
                    Pet3DHost.ApplyPose(snapshot, pose, nowSec, petSize);
                }
                else
                {
                    Pet25DHost.StepAndRender(dt, snapshot, pose, petSize);
                }
            }

            double airLift = Math.Max(0.0, -pose.OffsetY);
            double shadowScale = Math.Clamp(1.0 - airLift / 55.0, 0.42, 1.0);
            GroundShadow.Width = (petSize * 0.62) * shadowScale;
            GroundShadow.Opacity = 0.34 * shadowScale;

            RenderParticles();
        }

        private void RenderParticles()
        {
            ParticleCanvas.Children.Clear();
            IReadOnlyList<PetParticle> list = _choreographer.Particles;
            if (list.Count == 0)
            {
                return;
            }

            double centerX = ParticleCanvas.Width * 0.5;
            double baseY = ParticleCanvas.Height - 28.0;

            foreach (PetParticle p in list)
            {
                double alpha = Math.Clamp(1.0 - (p.Age / Math.Max(0.1, p.Lifetime)), 0.0, 1.0);
                string glyph = p.Kind switch
                {
                    PetParticleKind.Heart => "♥",
                    PetParticleKind.Sparkle => "✦",
                    PetParticleKind.SleepZzz => "Zzz",
                    PetParticleKind.Bubble => "○",
                    PetParticleKind.Coin => "◈",
                    PetParticleKind.CodeMote => "</>",
                    _ => "✦"
                };
                Color color = p.Kind switch
                {
                    PetParticleKind.Heart => Color.FromArgb((byte)(alpha * 245), 251, 113, 133),
                    PetParticleKind.SleepZzz => Color.FromArgb((byte)(alpha * 235), 147, 197, 253),
                    PetParticleKind.Bubble => Color.FromArgb((byte)(alpha * 230), 103, 232, 249),
                    PetParticleKind.Coin => Color.FromArgb((byte)(alpha * 245), 250, 204, 21),
                    PetParticleKind.CodeMote => Color.FromArgb((byte)(alpha * 230), 52, 211, 153),
                    _ => Color.FromArgb((byte)(alpha * 245), 253, 224, 71)
                };

                TextBlock tb = new TextBlock
                {
                    Text = glyph,
                    FontSize = p.Size,
                    FontWeight = FontWeights.Bold,
                    Foreground = new SolidColorBrush(color),
                    IsHitTestVisible = false
                };
                Canvas.SetLeft(tb, centerX + p.Position.X);
                Canvas.SetTop(tb, baseY + p.Position.Y);
                ParticleCanvas.Children.Add(tb);
            }
        }

        private void RefreshLocalizedLabels()
        {
            NewChatDockBtn.Content = Localization.Tr("+ 对话", "+ Chat", "+ 会話");
            WardrobeDockBtn.Content = Localization.Tr("衣橱", "60 Pets", "60種");
            CustomSkinDockBtn.Content = Localization.Tr("定制", "1-Photo", "作成");
            SnapDockBtn.Content = _windowSnapper.IsSnapEnabled
                ? Localization.Tr("吸附✓", "Snap✓", "吸着✓")
                : Localization.Tr("吸附", "Snap", "吸着");
            ResultsDockBtn.Content = Localization.Tr("结果", "Results", "履歴");

            ToggleFollowUpBtn.Content = Localization.Tr("追问", "Reply", "追記");
            StopTurnBtn.Content = Localization.Tr("停止", "Stop", "停止");
            SendFollowUpBtn.Content = Localization.Tr("发送", "Send", "送信");
            SendPromptBtn.Content = Localization.Tr("发送", "Send", "送信");
            OpenInAgyBtn.Content = Localization.Tr("打开 AGY", "Open AGY", "AGY を開く");

            ComposerInputBox.ToolTip = Localization.Tr(
                "输入提示词，支持 @文件 与 /命令 自动补全 (Enter 发送)",
                "Type a prompt; supports @file and /command autocomplete (Enter to send)",
                "プロンプトを入力（@ファイル・/コマンド補完対応、Enterで送信）");

            ApplySnapshotUI(_stateStore.GetSnapshot());
            RenderResultPager();
        }

        private void ApplySnapshotUI(ActiveOverlaySnapshot snap)
        {
            bool hasBubble = _stateStore.Config.ShowBubble && !string.IsNullOrWhiteSpace(snap.Bubble);
            BubbleBorder.Visibility = hasBubble ? Visibility.Visible : Visibility.Collapsed;
            if (hasBubble)
            {
                BubbleText.Text = snap.Bubble;
            }

            if (snap.UnreadCount > 0)
            {
                BellBadgeButton.Visibility = Visibility.Visible;
                BellBadgeButton.Background = new SolidColorBrush(
                    snap.HasUnreadError ? Color.FromRgb(239, 68, 68) : Color.FromRgb(249, 115, 22));
                BellBadgeText.Text = snap.UnreadCount > 9 ? "9+" : snap.UnreadCount.ToString();
            }
            else
            {
                BellBadgeButton.Visibility = Visibility.Collapsed;
            }

            if (snap.IsWorking)
            {
                RunningCard.Visibility = Visibility.Visible;
                RunningStatusText.Text = !string.IsNullOrWhiteSpace(snap.Bubble)
                    ? snap.Bubble
                    : Localization.Tr("正在思考...", "Thinking...", "思考中...");
                RunningStatusDot.Fill = new SolidColorBrush(
                    snap.State == PetVisualState.Waiting ? Color.FromRgb(250, 204, 21) : Color.FromRgb(249, 115, 22));
            }
            else
            {
                RunningCard.Visibility = Visibility.Collapsed;
                RunningFollowUpPanel.Visibility = Visibility.Collapsed;
            }

            UpdateDockVisibility();
            OnStateChangedForTray?.Invoke();
        }

        private void UpdateDockVisibility()
        {
            bool show = _stateStore.Config.AlwaysShowDock ||
                        _isHoveringInteractive ||
                        ComposerCard.Visibility == Visibility.Visible ||
                        ResultPagerCard.Visibility == Visibility.Visible;
            QuickDockBorder.Visibility = show ? Visibility.Visible : Visibility.Collapsed;
            SnapDockBtn.Content = _windowSnapper.IsSnapEnabled
                ? Localization.Tr("吸附✓", "Snap✓", "吸着✓")
                : Localization.Tr("吸附", "Snap", "吸着");
        }

        // --- Mouse Interactions on Pet Stage ---

        private void OnPetOrCapsuleMouseEnter(object sender, MouseEventArgs e)
        {
            _isHoveringInteractive = true;
            UpdateDockVisibility();
        }

        private void OnPetOrCapsuleMouseLeave(object sender, MouseEventArgs e)
        {
            _isHoveringInteractive = false;
            _lastHoverMousePos = null;
            UpdateDockVisibility();
        }

        private void OnPetMouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            _stateStore.RecordUserInteraction();
            if (e.ClickCount >= 2)
            {
                _choreographer.TriggerSignatureReaction();
                e.Handled = true;
                return;
            }

            _isDraggingWindow = true;
            _dragMovedSignificantly = false;
            _dragStartScreenDip = PointToScreen(e.GetPosition(this));
            DpiScale dpi = VisualTreeHelper.GetDpi(this);
            _dragStartScreenDip = new Point(_dragStartScreenDip.X / dpi.DpiScaleX, _dragStartScreenDip.Y / dpi.DpiScaleY);
            _windowStartOriginDip = new Point(Left, Top);
            PetHitBox.CaptureMouse();
            e.Handled = true;
        }

        private void OnPetMouseMove(object sender, MouseEventArgs e)
        {
            Point localPos = e.GetPosition(PetHitBox);
            if (!_isDraggingWindow)
            {
                if (_lastHoverMousePos.HasValue)
                {
                    double dist = (localPos - _lastHoverMousePos.Value).Length;
                    _choreographer.RecordPointerStroke(dist);
                }
                _lastHoverMousePos = localPos;
                return;
            }

            Point curPx = PointToScreen(e.GetPosition(this));
            DpiScale dpi = VisualTreeHelper.GetDpi(this);
            Point curDip = new Point(curPx.X / dpi.DpiScaleX, curPx.Y / dpi.DpiScaleY);
            Vector delta = curDip - _dragStartScreenDip;

            if (delta.Length > 4.0)
            {
                _dragMovedSignificantly = true;
                _windowSnapper.PauseTracking(0.8);
                Left = _windowStartOriginDip.X + delta.X;
                Top = _windowStartOriginDip.Y + delta.Y;
            }
        }

        private void OnPetMouseLeftButtonUp(object sender, MouseButtonEventArgs e)
        {
            if (!_isDraggingWindow)
            {
                return;
            }
            _isDraggingWindow = false;
            PetHitBox.ReleaseMouseCapture();

            if (!_dragMovedSignificantly)
            {
                _choreographer.TriggerClickTap();
            }
            else
            {
                DpiScale dpi = VisualTreeHelper.GetDpi(this);
                Point? magnetic = _windowSnapper.RecordUserDragEndAndSnap(new Point(Left, Top), new Size(Width, Height), dpi.DpiScaleX, dpi.DpiScaleY);
                if (magnetic.HasValue)
                {
                    Left = magnetic.Value.X;
                    Top = magnetic.Value.Y;
                }
                _stateStore.Config.SavedWindowLeft = Left;
                _stateStore.Config.SavedWindowTop = Top;
                _stateStore.SaveConfig();
                UpdateDockVisibility();
            }
        }

        private void OnPetMouseRightButtonUp(object sender, MouseButtonEventArgs e)
        {
            ContextMenu cm = new ContextMenu();

            MenuItem newChat = new MenuItem { Header = Localization.Tr("新建 Antigravity 对话", "New Antigravity Chat", "新規 Antigravity 会話") };
            newChat.Click += (_, _) => OpenNewChatComposer();
            cm.Items.Add(newChat);

            MenuItem trickItem = new MenuItem { Header = Localization.Tr("触发专属动作", "Play Signature Reaction", "専用アクションを再生") };
            trickItem.Click += (_, _) => _choreographer.TriggerSignatureReaction();
            cm.Items.Add(trickItem);

            MenuItem ccItem = new MenuItem { Header = Localization.Tr("打开控制中心 (60 款宠物)", "Open Control Center (60 Pets)", "コントロールセンター") };
            ccItem.Click += (_, _) => OnRequestOpenControlCenter?.Invoke(0);
            cm.Items.Add(ccItem);

            MenuItem customItem = new MenuItem { Header = Localization.Tr("单图定制 8x11 皮肤...", "1-Photo Custom Skin...", "写真からカスタム作成...") };
            customItem.Click += (_, _) => OnRequestOpenControlCenter?.Invoke(1);
            cm.Items.Add(customItem);

            MenuItem studioItem = new MenuItem { Header = Localization.Tr("打开 PetPet Studio 网页工坊", "Open PetPet Studio (Web)", "PetPet Studio を開く") };
            studioItem.Click += (_, _) => OnRequestOpenWebStudio?.Invoke();
            cm.Items.Add(studioItem);

            cm.IsOpen = true;
        }

        // --- Capsule Dock & Composer Workflow ---

        private void OnOpenComposerClicked(object sender, RoutedEventArgs e)
        {
            if (ComposerCard.Visibility == Visibility.Visible)
            {
                ComposerCard.Visibility = Visibility.Collapsed;
                AutocompleteCard.Visibility = Visibility.Collapsed;
            }
            else
            {
                OpenNewChatComposer();
            }
        }

        private void OnCloseComposerClicked(object sender, RoutedEventArgs e)
        {
            ComposerCard.Visibility = Visibility.Collapsed;
            AutocompleteCard.Visibility = Visibility.Collapsed;
            UpdateDockVisibility();
        }

        private void OnOpenWardrobeClicked(object sender, RoutedEventArgs e)
        {
            OnRequestOpenControlCenter?.Invoke(0);
        }

        private void OnOpenCustomizerClicked(object sender, RoutedEventArgs e)
        {
            OnRequestOpenControlCenter?.Invoke(1);
        }

        private void OnToggleSnapClicked(object sender, RoutedEventArgs e)
        {
            _windowSnapper.IsSnapEnabled = !_windowSnapper.IsSnapEnabled;
            if (_windowSnapper.IsSnapEnabled)
            {
                SnapNowIfEnabled(requireForeground: false);
            }
            UpdateDockVisibility();
            OnStateChangedForTray?.Invoke();
        }

        private void OnAttachFileClicked(object sender, RoutedEventArgs e)
        {
            OpenFileDialog dlg = new OpenFileDialog
            {
                Title = Localization.Tr("选择附加到对话的文件", "Attach files to prompt", "添付ファイルを選択"),
                Multiselect = true
            };
            if (dlg.ShowDialog() == true)
            {
                foreach (string file in dlg.FileNames)
                {
                    AddFileAttachment(file);
                }
            }
        }

        private void AddFileAttachment(string path)
        {
            if (string.IsNullOrWhiteSpace(path) || _attachedFilePaths.Count >= 10)
            {
                return;
            }
            if (!_attachedFilePaths.Contains(path, StringComparer.OrdinalIgnoreCase))
            {
                _attachedFilePaths.Add(path);
                string? dir = Path.GetDirectoryName(path);
                if (!string.IsNullOrEmpty(dir))
                {
                    _stateStore.RememberWorkspace(dir);
                }
                RenderAttachmentChips();
            }
        }

        private void RenderAttachmentChips()
        {
            AttachmentChipsPanel.Children.Clear();
            foreach (string path in _attachedFilePaths.ToList())
            {
                string captured = path;
                Button chip = new Button
                {
                    Content = $"@{ System.IO.Path.GetFileName(captured) } ×",
                    Margin = new Thickness(0, 0, 4, 4),
                    Padding = new Thickness(7, 2, 7, 2),
                    Background = new SolidColorBrush(Color.FromArgb(48, 249, 115, 22)),
                    Foreground = new SolidColorBrush(Color.FromRgb(253, 186, 116)),
                    BorderThickness = new Thickness(0),
                    FontSize = 10.5,
                    Cursor = Cursors.Hand
                };
                chip.Click += (_, _) =>
                {
                    _attachedFilePaths.Remove(captured);
                    RenderAttachmentChips();
                };
                AttachmentChipsPanel.Children.Add(chip);
            }
        }

        private void OnComposerTextChanged(object sender, TextChangedEventArgs e)
        {
            UpdateAutocompleteSuggestions(ComposerInputBox.Text);
        }

        private void UpdateAutocompleteSuggestions(string rawText)
        {
            _autocompleteItems.Clear();
            AutocompleteList.Items.Clear();

            string trimmedEnd = rawText ?? string.Empty;
            if (trimmedEnd.StartsWith("/", StringComparison.Ordinal) && !trimmedEnd.Contains(' '))
            {
                string prefix = trimmedEnd.ToLowerInvariant();
                foreach (var (cmd, desc) in Localization.GetSlashCommands())
                {
                    if (cmd.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                    {
                        _autocompleteItems.Add(new AutocompleteCandidate
                        {
                            InsertToken = cmd + " ",
                            DisplayText = $"{cmd}  —  {desc}"
                        });
                    }
                }
            }
            else
            {
                int lastAt = trimmedEnd.LastIndexOf('@');
                if (lastAt >= 0 && (lastAt == 0 || char.IsWhiteSpace(trimmedEnd[lastAt - 1])))
                {
                    string query = trimmedEnd.Substring(lastAt + 1);
                    if (!query.Contains(' '))
                    {
                        foreach (string filePath in DiscoverWorkspaceFiles(query, maxResults: 8))
                        {
                            _autocompleteItems.Add(new AutocompleteCandidate
                            {
                                InsertToken = $"@{System.IO.Path.GetFileName(filePath)} ",
                                DisplayText = $"@{System.IO.Path.GetFileName(filePath)}  ({System.IO.Path.GetDirectoryName(filePath)})",
                                IsFileAttachment = true,
                                FilePath = filePath
                            });
                        }
                    }
                }
            }

            if (_autocompleteItems.Count == 0)
            {
                AutocompleteCard.Visibility = Visibility.Collapsed;
                return;
            }

            foreach (AutocompleteCandidate item in _autocompleteItems)
            {
                AutocompleteList.Items.Add(item);
            }
            AutocompleteList.SelectedIndex = 0;
            AutocompleteCard.Visibility = Visibility.Visible;
        }

        private IEnumerable<string> DiscoverWorkspaceFiles(string query, int maxResults)
        {
            List<string> roots = new List<string>();
            roots.AddRange(_stateStore.Config.RecentWorkspaces.Where(Directory.Exists));
            string cwd = Environment.CurrentDirectory;
            if (Directory.Exists(cwd) && !roots.Contains(cwd, StringComparer.OrdinalIgnoreCase))
            {
                roots.Add(cwd);
            }

            List<string> results = new List<string>();
            foreach (string root in roots.Take(3))
            {
                try
                {
                    foreach (string f in Directory.EnumerateFiles(root, "*", SearchOption.TopDirectoryOnly))
                    {
                        string name = System.IO.Path.GetFileName(f);
                        if (string.IsNullOrEmpty(query) || name.IndexOf(query, StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            results.Add(f);
                            if (results.Count >= maxResults)
                            {
                                return results;
                            }
                        }
                    }
                }
                catch
                {
                    // Skip inaccessible directory.
                }
            }
            return results;
        }

        private void ApplySelectedAutocomplete()
        {
            if (AutocompleteList.SelectedItem is not AutocompleteCandidate cand)
            {
                return;
            }

            string cur = ComposerInputBox.Text ?? string.Empty;
            if (cand.IsFileAttachment && !string.IsNullOrEmpty(cand.FilePath))
            {
                AddFileAttachment(cand.FilePath);
                int lastAt = cur.LastIndexOf('@');
                ComposerInputBox.Text = lastAt >= 0 ? cur.Substring(0, lastAt) : cur;
            }
            else if (cur.StartsWith("/", StringComparison.Ordinal))
            {
                ComposerInputBox.Text = cand.InsertToken;
            }
            ComposerInputBox.CaretIndex = ComposerInputBox.Text.Length;
            AutocompleteCard.Visibility = Visibility.Collapsed;
        }

        private void OnAutocompleteItemClicked(object sender, MouseButtonEventArgs e)
        {
            ApplySelectedAutocomplete();
            ComposerInputBox.Focus();
        }

        private void OnComposerPreviewKeyDown(object sender, KeyEventArgs e)
        {
            if (AutocompleteCard.Visibility == Visibility.Visible)
            {
                if (e.Key == Key.Down)
                {
                    AutocompleteList.SelectedIndex = Math.Min(AutocompleteList.Items.Count - 1, AutocompleteList.SelectedIndex + 1);
                    e.Handled = true;
                    return;
                }
                if (e.Key == Key.Up)
                {
                    AutocompleteList.SelectedIndex = Math.Max(0, AutocompleteList.SelectedIndex - 1);
                    e.Handled = true;
                    return;
                }
                if (e.Key == Key.Tab || (e.Key == Key.Enter && AutocompleteList.SelectedItem != null))
                {
                    ApplySelectedAutocomplete();
                    e.Handled = true;
                    return;
                }
            }

            if (e.Key == Key.Escape)
            {
                ComposerCard.Visibility = Visibility.Collapsed;
                AutocompleteCard.Visibility = Visibility.Collapsed;
                e.Handled = true;
                return;
            }

            if (e.Key == Key.Enter && (Keyboard.Modifiers & ModifierKeys.Shift) == 0)
            {
                e.Handled = true;
                _ = SubmitComposerPromptAsync();
            }
        }

        private void OnSendPromptClicked(object sender, RoutedEventArgs e)
        {
            _ = SubmitComposerPromptAsync();
        }

        private async System.Threading.Tasks.Task SubmitComposerPromptAsync()
        {
            string rawPrompt = (ComposerInputBox.Text ?? string.Empty).Trim();
            if (rawPrompt.Length == 0 && _attachedFilePaths.Count == 0)
            {
                return;
            }

            StringBuilder fullPrompt = new StringBuilder();
            if (_attachedFilePaths.Count > 0)
            {
                fullPrompt.AppendLine("Referenced local files:");
                foreach (string p in _attachedFilePaths)
                {
                    fullPrompt.AppendLine($"- `{p}`");
                }
                fullPrompt.AppendLine();
            }
            fullPrompt.Append(rawPrompt);

            string pendingId = $"pending-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}";
            _stateStore.BeginPendingConversation(pendingId, rawPrompt);

            ComposerInputBox.Text = string.Empty;
            _attachedFilePaths.Clear();
            RenderAttachmentChips();
            ComposerCard.Visibility = Visibility.Collapsed;
            AutocompleteCard.Visibility = Visibility.Collapsed;

            string title = rawPrompt.Length > 48 ? rawPrompt.Substring(0, 48) : rawPrompt;
            var res = await _agyClient.CreateConversationAsync(fullPrompt.ToString(), title: title);
            if (!res.Ok)
            {
                _stateStore.ShowToast(res.ConversationIdOrError, PetVisualState.Failed, durationSec: 4.0);
            }
            else if (_stateStore.Config.AutoOpenAgyAfterSend)
            {
                _windowSnapper.FocusAntigravityWindow();
            }
        }

        // --- Running Pill Follow-Up & Stop ---

        private void OnToggleFollowUpClicked(object sender, RoutedEventArgs e)
        {
            if (RunningFollowUpPanel.Visibility == Visibility.Visible)
            {
                RunningFollowUpPanel.Visibility = Visibility.Collapsed;
            }
            else
            {
                RunningFollowUpPanel.Visibility = Visibility.Visible;
                RunningFollowUpBox.Focus();
            }
        }

        private void OnRunningFollowUpKeyDown(object sender, KeyEventArgs e)
        {
            if (e.Key == Key.Enter)
            {
                e.Handled = true;
                SubmitRunningFollowUp();
            }
            else if (e.Key == Key.Escape)
            {
                RunningFollowUpPanel.Visibility = Visibility.Collapsed;
                e.Handled = true;
            }
        }

        private void OnSendFollowUpClicked(object sender, RoutedEventArgs e)
        {
            SubmitRunningFollowUp();
        }

        private void SubmitRunningFollowUp()
        {
            string text = (RunningFollowUpBox.Text ?? string.Empty).Trim();
            if (text.Length == 0)
            {
                return;
            }
            ActiveOverlaySnapshot snap = _stateStore.GetSnapshot();
            _stateStore.EnqueueFollowUp(text, snap.ActiveConversationId);
            RunningFollowUpBox.Text = string.Empty;
            RunningFollowUpPanel.Visibility = Visibility.Collapsed;
            _stateStore.ShowToast(
                Localization.Tr("已排队追加指令", "Queued follow-up instruction", "追加指示をキューに入れました"),
                PetVisualState.Running,
                durationSec: 2.0);
        }

        private void OnStopTurnClicked(object sender, RoutedEventArgs e)
        {
            ActiveOverlaySnapshot snap = _stateStore.GetSnapshot();
            _stateStore.RequestStop(snap.ActiveConversationId);
            _stateStore.ShowToast(
                Localization.Tr("已请求暂停当前执行", "Stop requested for current turn", "現在のターンの停止を要求しました"),
                PetVisualState.Waiting,
                durationSec: 2.2);
        }

        // --- Bell Badge Result History Pager ---

        private void OnBellBadgeClicked(object sender, RoutedEventArgs e)
        {
            _stateStore.MarkNotificationsRead();
            if (ResultPagerCard.Visibility == Visibility.Visible)
            {
                ResultPagerCard.Visibility = Visibility.Collapsed;
                UpdateDockVisibility();
                return;
            }

            _resultPageIndex = 0;
            ComposerCard.Visibility = Visibility.Collapsed;
            AutocompleteCard.Visibility = Visibility.Collapsed;
            ResultPagerCard.Visibility = Visibility.Visible;
            RenderResultPager();
            UpdateDockVisibility();
        }

        private void RenderResultPager()
        {
            IReadOnlyList<CompletedResultItem> results = _stateStore.GetCompletedResults();
            if (results.Count == 0)
            {
                ResultHeaderTitle.Text = Localization.Tr("暂无历史结果", "No Recent Results", "完了履歴はありません");
                ResultPageIndicator.Text = "0/0";
                ResultPromptText.Text = string.Empty;
                ResultReplyText.Text = Localization.Tr(
                    "当 Antigravity 完成任务后，可在此快速翻阅结果与继续追问。",
                    "Completed Antigravity turns will appear here for quick paging and follow-up.",
                    "Antigravity のタスク完了後、ここで結果の確認や追加質問ができます。");
                PrevResultBtn.IsEnabled = false;
                NextResultBtn.IsEnabled = false;
                return;
            }

            _resultPageIndex = Math.Clamp(_resultPageIndex, 0, results.Count - 1);
            CompletedResultItem item = results[_resultPageIndex];

            string durTag = item.DurationSec.HasValue ? $" · {item.DurationSec.Value}s" : string.Empty;
            ResultHeaderTitle.Text = item.IsError
                ? $"{Localization.Tr("任务报错", "Task Error", "タスクエラー")}{durTag}"
                : $"{item.Project}{durTag}";
            ResultPageIndicator.Text = $"{_resultPageIndex + 1}/{results.Count}";
            ResultPromptText.Text = $"› {item.PromptText}";
            ResultReplyText.Text = item.PreviewText;
            PrevResultBtn.IsEnabled = _resultPageIndex > 0;
            NextResultBtn.IsEnabled = _resultPageIndex < results.Count - 1;
        }

        private void OnPrevResultClicked(object sender, RoutedEventArgs e)
        {
            _resultPageIndex = Math.Max(0, _resultPageIndex - 1);
            RenderResultPager();
        }

        private void OnNextResultClicked(object sender, RoutedEventArgs e)
        {
            IReadOnlyList<CompletedResultItem> results = _stateStore.GetCompletedResults();
            _resultPageIndex = Math.Min(Math.Max(0, results.Count - 1), _resultPageIndex + 1);
            RenderResultPager();
        }

        private void OnCloseResultClicked(object sender, RoutedEventArgs e)
        {
            ResultPagerCard.Visibility = Visibility.Collapsed;
            UpdateDockVisibility();
        }

        private void OnOpenInAgyClicked(object sender, RoutedEventArgs e)
        {
            _windowSnapper.FocusAntigravityWindow();
        }

        private async void OnResultFollowUpKeyDown(object sender, KeyEventArgs e)
        {
            if (e.Key != Key.Enter)
            {
                return;
            }
            e.Handled = true;
            string text = (ResultFollowUpBox.Text ?? string.Empty).Trim();
            if (text.Length == 0)
            {
                return;
            }
            IReadOnlyList<CompletedResultItem> results = _stateStore.GetCompletedResults();
            string? convId = (_resultPageIndex >= 0 && _resultPageIndex < results.Count)
                ? results[_resultPageIndex].ConversationId
                : null;

            ResultFollowUpBox.Text = string.Empty;
            await _agyClient.ContinueOrCreateAsync(convId, text, fallbackTitle: text);
            _stateStore.ShowToast(
                Localization.Tr("已发送后续追问", "Sent follow-up message", "追加メッセージを送信しました"),
                PetVisualState.Running,
                durationSec: 2.4);
        }
    }
}
