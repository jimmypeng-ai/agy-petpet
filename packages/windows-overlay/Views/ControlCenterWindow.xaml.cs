using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Microsoft.Win32;
using PetPetOverlay.Rendering;
using PetPetOverlay.Services;
using Localization = PetPetOverlay.Services.Localization;

namespace PetPetOverlay.Views
{
    public partial class ControlCenterWindow : Window
    {
        private static readonly string[] ThemeOrder =
        {
            "全部",
            "原生真 3D 精选",
            "元素像素幻兽",
            "治愈绘本插画",
            "潮玩盲盒 3D",
            "赛博极客搭子",
            "元气甜品拟人",
            "二次元奇幻宠",
            "国潮东方瑞兽",
            "复古街机像素",
            "毛毡针织治愈",
            "本地定制"
        };

        private readonly StateStore _stateStore;
        private readonly AgyClient _agyClient;
        private readonly WindowSnapper _windowSnapper;
        private readonly OverlayWindow _overlayWindow;
        private readonly DispatcherTimer _builderPreviewTimer;

        private bool _suppressUiEvents;
        private int _activeTab;
        private string _selectedThemeKey = "全部";
        private BitmapSource? _builderSourcePhoto;
        private BitmapSource? _builderProcessedCell;
        private BitmapSource[][]? _builderPreviewRows;
        private Color _sampledKeyColor = Colors.White;
        private PetVisualState _builderPreviewState = PetVisualState.Idle;
        private int _builderPreviewFrameIdx;

        public Func<IReadOnlyList<LoadedSkin>>? SkinsProvider { get; set; }
        public Action<string>? OnSelectSkin { get; set; }
        public Action<string?>? OnReloadSkins { get; set; }
        public Action? OnOpenWebStudio { get; set; }
        public Action? OnSettingsUpdated { get; set; }

        public bool AllowPermanentClose { get; set; }

        public ControlCenterWindow(
            StateStore stateStore,
            AgyClient agyClient,
            WindowSnapper windowSnapper,
            OverlayWindow overlayWindow)
        {
            InitializeComponent();
            _stateStore = stateStore;
            _agyClient = agyClient;
            _windowSnapper = windowSnapper;
            _overlayWindow = overlayWindow;

            _builderPreviewTimer = new DispatcherTimer
            {
                Interval = TimeSpan.FromMilliseconds(125)
            };
            _builderPreviewTimer.Tick += OnBuilderPreviewTick;

            Localization.LanguageChanged += () => Dispatcher.BeginInvoke(RefreshAllUI);
            _agyClient.ConnectionStateChanged += () => Dispatcher.BeginInvoke(RefreshHeaderStatus);

            // Seed default sample preview in 1-photo builder
            _builderSourcePhoto = SkinImageProcessor.CreateProcedural3DBadgePreview(Procedural3DPetPreset.ClaySlime3D);
            SourcePhotoImage.Source = _builderSourcePhoto;

            RefreshAllUI();
        }

        public void ShowTab(int tabIndex)
        {
            _activeTab = Math.Clamp(tabIndex, 0, 2);
            RefreshAllUI();
            if (!IsVisible)
            {
                Show();
            }
            if (WindowState == WindowState.Minimized)
            {
                WindowState = WindowState.Normal;
            }
            Activate();
        }

        private void OnWindowClosing(object? sender, System.ComponentModel.CancelEventArgs e)
        {
            if (!AllowPermanentClose)
            {
                e.Cancel = true;
                _builderPreviewTimer.Stop();
                Hide();
            }
        }

        public void RefreshAllUI()
        {
            _suppressUiEvents = true;
            try
            {
                Title = Localization.Tr("PetPet 控制中心", "PetPet Control Center", "PetPet コントロールセンター");
                HeaderTitleText.Text = Title;

                PopulateLanguageCombo();
                RefreshHeaderStatus();
                RefreshTabButtons();

                // Gallery labels
                SkinSearchBox.ToolTip = Localization.Tr("按名称、ID 或主题搜索宠物...", "Search pets by name, ID, or theme...", "名前・ID・テーマで検索...");
                ImportSkinBtn.Content = Localization.Tr("导入皮肤包", "Import Skin", "インポート");
                ReloadSkinsBtn.Content = Localization.Tr("刷新", "Reload", "再読込");
                OpenStudioBtn.Content = Localization.Tr("打开 Studio 工坊", "Open Web Studio", "Web Studio を開く");

                // Builder labels
                BuilderStep1Label.Text = Localization.Tr(
                    "1. 上传宠物照片（点击左图可吸取背景色用于色键抠图）",
                    "1. Load Pet Photo (Click photo to sample Chroma Key background color)",
                    "1. ペット写真を読み込む（画像クリックで背景色をスポイト取得）");
                ChoosePhotoBtn.Content = Localization.Tr("选择图片...", "Choose Photo...", "写真を選択...");
                PhotoHintText.Text = Localization.Tr(
                    "支持 PNG / JPG / BMP（或直接将照片拖入此面板）",
                    "Supports PNG / JPG / BMP (or drag & drop a photo here)",
                    "PNG / JPG / BMP 対応（ドラッグ＆ドロップ可）");
                BuilderCutoutLabel.Text = Localization.Tr("2. 背景去除方式", "2. Background Removal", "2. 背景透過モード");
                ToleranceLabel.Text = Localization.Tr("容差", "Tolerance", "許容値");
                BuilderStyleLabel.Text = Localization.Tr("3. 像素化与贴纸描边", "3. Pixelation & Sticker Style", "3. ピクセル化＆ステッカー縁取り");
                PixelGridLabel.Text = Localization.Tr("像素密度", "Pixel Grid", "ピクセル密度");
                CustomNameLabel.Text = Localization.Tr("4. 命名并生成 8x11 精灵表上桌", "4. Name & Compose 8x11 Sheet to Desktop", "4. 名前を付けて 8x11 シートを適用");
                SaveCustomSkinBtn.Content = Localization.Tr("生成 8x11 并应用", "Build 8x11 & Apply", "8x11 生成＆適用");
                PreviewStageTitle.Text = Localization.Tr(
                    "OpenPets v2 (8x11 动作表) 实时预览",
                    "Live OpenPets v2 (8x11 Sprite Sheet) Preview",
                    "OpenPets v2 (8x11 スプライト) プレビュー");
                PrevIdleBtn.Content = Localization.Tr("待机", "Idle", "待機");
                PrevWorkBtn.Content = Localization.Tr("干活", "Work", "作業");
                PrevWaitBtn.Content = Localization.Tr("等待", "Wait", "確認");
                PrevDoneBtn.Content = Localization.Tr("庆祝", "Cheer", "完了");
                PrevErrBtn.Content = Localization.Tr("抖动", "Error", "エラー");

                PopulateBuilderDropdowns();

                // Settings labels
                AppearanceSectionTitle.Text = Localization.Tr("外观与窗口吸附", "Appearance & Window Snapping", "外観とウィンドウ吸着");
                PetSizeLabel.Text = Localization.Tr("宠物尺寸", "Pet Size", "ペットサイズ");
                PetOpacityLabel.Text = Localization.Tr("不透明度", "Opacity", "不透明度");
                SnapEnableCheck.Content = Localization.Tr("自动吸附跟随 Antigravity 窗口", "Snap onto Antigravity IDE Window", "Antigravity ウィンドウに自動吸着");
                MagneticSnapCheck.Content = Localization.Tr("拖拽靠近窗口四角自动磁吸", "Magnetic Corner Snap on Drag", "ドラッグ時に四隅へ磁気吸着");
                AlwaysShowDockCheck.Content = Localization.Tr("常驻显示底部快捷胶囊栏", "Always Show Capsule Dock", "下部カプセルバーを常時表示");
                ShowBubbleCheck.Content = Localization.Tr("显示状态气泡提示", "Show Status Speech Bubble", "ステータスの吹き出しを表示");
                AmbientCheck.Content = Localization.Tr("待机时随机散步与挥手", "Ambient Idle Strolling & Waves", "待機中のランダム散歩・挨拶");
                SleepCheck.Content = Localization.Tr("久置自动打盹休眠 (Zzz)", "Auto Sleep (Zzz) When Idle", "長時間待機で自動スリープ (Zzz)");
                ClickThroughCheck.Content = Localization.Tr("全局鼠标点击穿透", "Full Mouse Click-Through", "マウスクリックスルー");
                AutoFocusAgyCheck.Content = Localization.Tr("发送对话后自动切回 Antigravity", "Focus Antigravity After Sending", "送信後に Antigravity を前面表示");
                SnapCornerLabel.Text = Localization.Tr("吸附角落", "Snap Corner", "吸着位置");

                InteractionSectionTitle.Text = Localization.Tr("互动性格与动作测试", "Interaction Personality & Live Tricks", "アクション性格とテスト");
                ArchetypeLabel.Text = Localization.Tr("双击专属反应", "Signature Reaction", "ダブルクリック反応");
                ResetArchetypeBtn.Content = Localization.Tr("恢复默认", "Reset Default", "デフォルトに戻す");
                TestSignatureBtn.Content = Localization.Tr("触发专属反应", "Play Signature Action", "専用アクション再生");
                TestFlipBtn.Content = PetSpecialTrick.HappyFlip.DisplayName();
                TestCheerBtn.Content = PetSpecialTrick.IdolCheer.DisplayName();
                TestTiltBtn.Content = PetSpecialTrick.CuriousTilt.DisplayName();
                TestSleepBtn.Content = Localization.Tr("预览休眠 Zzz", "Preview Sleep Zzz", "スリープ Zzz プレビュー");

                SyncSettingsValues();
                RenderThemeChips();
                RenderSkinsGrid();
                RebuildBuilderPreview();
            }
            finally
            {
                _suppressUiEvents = false;
            }
        }

        private void RefreshHeaderStatus()
        {
            IReadOnlyList<LoadedSkin> skins = SkinsProvider?.Invoke() ?? Array.Empty<LoadedSkin>();
            LoadedSkin? active = skins.FirstOrDefault(s => string.Equals(s.Id, _stateStore.Config.ActiveSkinId, StringComparison.OrdinalIgnoreCase));
            string activeName = active?.DisplayName ?? _stateStore.Config.ActiveSkinId;
            int doneToday = _stateStore.GetTodayCompletedCount();

            HeaderSubtitleText.Text = Localization.Tr(
                $"当前陪伴：{activeName}  ·  共 {skins.Count} 款宠物  ·  今日完成 {doneToday} 次任务",
                $"Active: {activeName}  ·  {skins.Count} Pets Available  ·  {doneToday} Completed Today",
                $"現在：{activeName}  ·  全 {skins.Count} 種  ·  本日の完了タスク {doneToday} 件");

            bool connected = _agyClient.IsVerifiedLive || _agyClient.IsConfigured;
            AgyStatusText.Text = connected
                ? Localization.Tr("AGY 已连接", "AGY Connected", "AGY 接続済")
                : Localization.Tr("AGY 待连接", "AGY Standby", "AGY 待機中");
            AgyStatusText.Foreground = new SolidColorBrush(connected ? Color.FromRgb(52, 211, 153) : Color.FromRgb(203, 213, 225));
        }

        private void PopulateLanguageCombo()
        {
            string[] codes = { "system", "zh-CN", "en", "ja" };
            HeaderLanguageBox.Items.Clear();
            int selIdx = 0;
            for (int i = 0; i < codes.Length; i++)
            {
                HeaderLanguageBox.Items.Add(new ComboBoxItem
                {
                    Tag = codes[i],
                    Content = Localization.LanguageOptionLabel(codes[i])
                });
                if (string.Equals(codes[i], _stateStore.Config.Language, StringComparison.OrdinalIgnoreCase))
                {
                    selIdx = i;
                }
            }
            HeaderLanguageBox.SelectedIndex = selIdx;
        }

        private void RefreshTabButtons()
        {
            TabGalleryBtn.Content = Localization.Tr("宠物衣橱 (60+)", "60-Pet Gallery", "ペット一覧 (60+)");
            TabBuilderBtn.Content = Localization.Tr("单图定制 8x11", "1-Photo Skin Builder", "写真1枚カスタム");
            TabSettingsBtn.Content = Localization.Tr("设置与互动", "Settings & Actions", "設定とアクション");

            Button[] buttons = { TabGalleryBtn, TabBuilderBtn, TabSettingsBtn };
            for (int i = 0; i < buttons.Length; i++)
            {
                bool active = i == _activeTab;
                buttons[i].Background = new SolidColorBrush(active ? Color.FromRgb(249, 115, 22) : Colors.Transparent);
                buttons[i].Foreground = new SolidColorBrush(active ? Colors.White : Color.FromRgb(203, 213, 225));
            }

            GalleryTabPanel.Visibility = _activeTab == 0 ? Visibility.Visible : Visibility.Collapsed;
            BuilderTabPanel.Visibility = _activeTab == 1 ? Visibility.Visible : Visibility.Collapsed;
            SettingsTabPanel.Visibility = _activeTab == 2 ? Visibility.Visible : Visibility.Collapsed;

            if (_activeTab == 1)
            {
                _builderPreviewTimer.Start();
            }
            else
            {
                _builderPreviewTimer.Stop();
            }
        }

        private void OnTabGalleryClicked(object sender, RoutedEventArgs e)
        {
            _activeTab = 0;
            RefreshTabButtons();
            RenderSkinsGrid();
        }

        private void OnTabBuilderClicked(object sender, RoutedEventArgs e)
        {
            _activeTab = 1;
            RefreshTabButtons();
            RebuildBuilderPreview();
        }

        private void OnTabSettingsClicked(object sender, RoutedEventArgs e)
        {
            _activeTab = 2;
            RefreshTabButtons();
            SyncSettingsValues();
        }

        private void OnHeaderLanguageChanged(object sender, SelectionChangedEventArgs e)
        {
            if (_suppressUiEvents || HeaderLanguageBox.SelectedItem is not ComboBoxItem item || item.Tag is not string code)
            {
                return;
            }
            _stateStore.Config.Language = code;
            _stateStore.SaveConfig();
            Localization.SetLanguage(code);
            OnSettingsUpdated?.Invoke();
        }

        // --- Tab 0: 60-Pet Gallery ---

        private void RenderThemeChips()
        {
            ThemeChipsPanel.Children.Clear();
            foreach (string themeKey in ThemeOrder)
            {
                string captured = themeKey;
                bool selected = string.Equals(_selectedThemeKey, captured, StringComparison.Ordinal);
                Button chip = new Button
                {
                    Content = Localization.TranslateTheme(captured),
                    Margin = new Thickness(0, 0, 6, 0),
                    Padding = new Thickness(10, 4, 10, 4),
                    Background = new SolidColorBrush(selected ? Color.FromRgb(249, 115, 22) : Color.FromRgb(30, 41, 59)),
                    Foreground = new SolidColorBrush(selected ? Colors.White : Color.FromRgb(203, 213, 225)),
                    BorderThickness = new Thickness(0),
                    FontSize = 11.5,
                    Cursor = Cursors.Hand
                };
                chip.Click += (_, _) =>
                {
                    _selectedThemeKey = captured;
                    RenderThemeChips();
                    RenderSkinsGrid();
                };
                ThemeChipsPanel.Children.Add(chip);
            }
        }

        private void RenderSkinsGrid()
        {
            SkinsGridPanel.Children.Clear();
            IReadOnlyList<LoadedSkin> skins = SkinsProvider?.Invoke() ?? Array.Empty<LoadedSkin>();
            string query = (SkinSearchBox.Text ?? string.Empty).Trim();
            string activeId = _stateStore.Config.ActiveSkinId;

            foreach (LoadedSkin skin in skins)
            {
                if (_selectedThemeKey != "全部")
                {
                    string skinTheme = string.IsNullOrWhiteSpace(skin.Theme) ? "本地定制" : skin.Theme;
                    if (!string.Equals(skinTheme, _selectedThemeKey, StringComparison.Ordinal))
                    {
                        continue;
                    }
                }

                if (query.Length > 0)
                {
                    bool matches = skin.DisplayName.IndexOf(query, StringComparison.OrdinalIgnoreCase) >= 0 ||
                                   skin.Id.IndexOf(query, StringComparison.OrdinalIgnoreCase) >= 0 ||
                                   Localization.TranslateTheme(skin.Theme).IndexOf(query, StringComparison.OrdinalIgnoreCase) >= 0;
                    if (!matches)
                    {
                        continue;
                    }
                }

                SkinsGridPanel.Children.Add(CreateSkinCard(skin, string.Equals(skin.Id, activeId, StringComparison.OrdinalIgnoreCase)));
            }
        }

        private UIElement CreateSkinCard(LoadedSkin skin, bool isSelected)
        {
            Border card = new Border
            {
                Width = 142,
                Height = 146,
                Margin = new Thickness(0, 0, 10, 10),
                CornerRadius = new CornerRadius(12),
                BorderThickness = new Thickness(isSelected ? 2 : 1),
                BorderBrush = new SolidColorBrush(isSelected ? Color.FromRgb(249, 115, 22) : Color.FromRgb(51, 65, 85)),
                Background = new SolidColorBrush(isSelected ? Color.FromArgb(48, 249, 115, 22) : Color.FromRgb(30, 41, 59)),
                Cursor = Cursors.Hand
            };

            Grid grid = new Grid();
            grid.RowDefinitions.Add(new RowDefinition { Height = new GridLength(92) });
            grid.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            grid.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });

            Image img = new Image
            {
                Width = 70,
                Height = 70,
                Stretch = Stretch.Uniform,
                Source = skin.PreviewThumbnail,
                HorizontalAlignment = HorizontalAlignment.Center,
                VerticalAlignment = VerticalAlignment.Center,
                Margin = new Thickness(0, 10, 0, 0)
            };
            RenderOptions.SetBitmapScalingMode(
                img,
                skin.PrefersPixelCrisp ? BitmapScalingMode.NearestNeighbor : BitmapScalingMode.HighQuality);
            grid.Children.Add(img);

            string? badgeText = null;
            Color badgeColor = Color.FromRgb(71, 85, 105);
            if (isSelected)
            {
                badgeText = Localization.Tr("使用中", "Active", "使用中");
                badgeColor = Color.FromRgb(249, 115, 22);
            }
            else if (skin.Is3D)
            {
                badgeText = Localization.Tr("真3D", "True 3D", "真3D");
                badgeColor = Color.FromRgb(37, 99, 235);
            }
            else if (skin.PrefersPixelCrisp)
            {
                badgeText = Localization.Tr("像素", "Pixel", "Pixel");
                badgeColor = Color.FromRgb(71, 85, 105);
            }

            if (badgeText != null)
            {
                Border badge = new Border
                {
                    HorizontalAlignment = HorizontalAlignment.Right,
                    VerticalAlignment = VerticalAlignment.Top,
                    Margin = new Thickness(0, 6, 6, 0),
                    Padding = new Thickness(6, 1, 6, 1),
                    CornerRadius = new CornerRadius(6),
                    Background = new SolidColorBrush(badgeColor),
                    Child = new TextBlock
                    {
                        Text = badgeText,
                        FontSize = 9.5,
                        FontWeight = FontWeights.Bold,
                        Foreground = Brushes.White
                    }
                };
                grid.Children.Add(badge);
            }

            TextBlock title = new TextBlock
            {
                Text = skin.DisplayName,
                FontSize = 12,
                FontWeight = isSelected ? FontWeights.Bold : FontWeights.SemiBold,
                Foreground = Brushes.White,
                HorizontalAlignment = HorizontalAlignment.Center,
                TextTrimming = TextTrimming.CharacterEllipsis,
                MaxWidth = 128,
                Margin = new Thickness(4, 2, 4, 0)
            };
            Grid.SetRow(title, 1);
            grid.Children.Add(title);

            TextBlock sub = new TextBlock
            {
                Text = !string.IsNullOrWhiteSpace(skin.Theme)
                    ? Localization.TranslateTheme(skin.Theme)
                    : Localization.TranslateSourceLabel(skin.SourceLabel),
                FontSize = 10,
                Foreground = new SolidColorBrush(Color.FromRgb(148, 163, 184)),
                HorizontalAlignment = HorizontalAlignment.Center,
                TextTrimming = TextTrimming.CharacterEllipsis,
                MaxWidth = 128,
                Margin = new Thickness(4, 2, 4, 0)
            };
            Grid.SetRow(sub, 2);
            grid.Children.Add(sub);

            card.Child = grid;
            string capturedId = skin.Id;
            card.MouseLeftButtonUp += (_, _) =>
            {
                OnSelectSkin?.Invoke(capturedId);
                RefreshHeaderStatus();
                RenderSkinsGrid();
            };

            return card;
        }

        private void OnSkinSearchChanged(object sender, TextChangedEventArgs e)
        {
            if (!_suppressUiEvents)
            {
                RenderSkinsGrid();
            }
        }

        private void OnImportSkinClicked(object sender, RoutedEventArgs e)
        {
            OpenFileDialog dlg = new OpenFileDialog
            {
                Title = Localization.Tr("导入皮肤压缩包、图片或 3D OBJ 模型", "Import Skin ZIP, Image, or 3D OBJ", "スキンZIP・画像・3D OBJをインポート"),
                Filter = "PetPet Skins (*.zip;*.png;*.gif;*.jpg;*.jpeg;*.bmp;*.obj)|*.zip;*.png;*.gif;*.jpg;*.jpeg;*.bmp;*.obj|All Files (*.*)|*.*"
            };
            if (dlg.ShowDialog() == true)
            {
                try
                {
                    string importedId = SkinLoader.ImportSkinFileOrArchive(dlg.FileName);
                    OnReloadSkins?.Invoke(importedId);
                    RefreshAllUI();
                }
                catch (Exception ex)
                {
                    MessageBox.Show(this, ex.Message, "PetPet", MessageBoxButton.OK, MessageBoxImage.Warning);
                }
            }
        }

        private void OnReloadSkinsClicked(object sender, RoutedEventArgs e)
        {
            OnReloadSkins?.Invoke(null);
            RefreshAllUI();
        }

        private void OnOpenStudioClicked(object sender, RoutedEventArgs e)
        {
            OnOpenWebStudio?.Invoke();
        }

        // --- Tab 1: 1-Photo Custom Skin Builder ---

        private void PopulateBuilderDropdowns()
        {
            int cutIdx = Math.Max(0, CutoutModeBox.SelectedIndex);
            CutoutModeBox.Items.Clear();
            CutoutModeBox.Items.Add(Localization.Tr("四角边缘连通自动抠图 (推荐)", "Auto Corner & Edge Flood Cutout", "四隅エッジ自動背景透過"));
            CutoutModeBox.Items.Add(Localization.Tr("点击取色色键抠图 (Chroma Key)", "Chroma Key Color Cutout", "クロマキー色指定透過"));
            CutoutModeBox.Items.Add(Localization.Tr("保留原图透明通道", "Keep Original Alpha", "元画像の透過を維持"));
            CutoutModeBox.SelectedIndex = Math.Min(cutIdx, 2);

            int styleIdx = Math.Max(0, StyleFilterBox.SelectedIndex);
            StyleFilterBox.Items.Clear();
            StyleFilterBox.Items.Add(Localization.Tr("16-bit 清晰像素风", "16-bit Crisp Pixel Art", "16-bit クリアピクセル"));
            StyleFilterBox.Items.Add(Localization.Tr("潮玩白边贴纸风", "White Sticker Outline", "白フチステッカー"));
            StyleFilterBox.Items.Add(Localization.Tr("原画高清平滑", "Original Smooth HD", "オリジナル高画質"));
            StyleFilterBox.SelectedIndex = Math.Min(styleIdx, 2);
        }

        private void OnChoosePhotoClicked(object sender, RoutedEventArgs e)
        {
            OpenFileDialog dlg = new OpenFileDialog
            {
                Title = Localization.Tr("选择一张宠物照片", "Choose a Pet Photo", "ペットの写真を選択"),
                Filter = "Images (*.png;*.jpg;*.jpeg;*.bmp)|*.png;*.jpg;*.jpeg;*.bmp|All Files (*.*)|*.*"
            };
            if (dlg.ShowDialog() == true)
            {
                LoadBuilderPhoto(dlg.FileName);
            }
        }

        private void OnBuilderFileDrop(object sender, DragEventArgs e)
        {
            if (e.Data.GetDataPresent(DataFormats.FileDrop) &&
                e.Data.GetData(DataFormats.FileDrop) is string[] files &&
                files.Length > 0)
            {
                LoadBuilderPhoto(files[0]);
            }
        }

        private void LoadBuilderPhoto(string filePath)
        {
            BitmapSource? loaded = SkinLoader.LoadBitmapFrozen(filePath);
            if (loaded == null)
            {
                return;
            }
            _builderSourcePhoto = loaded;
            SourcePhotoImage.Source = loaded;
            _sampledKeyColor = SkinImageProcessor.SampleNormalizedColor(loaded, 0.02, 0.02);
            CustomPetNameBox.Text = Path.GetFileNameWithoutExtension(filePath);
            RebuildBuilderPreview();
        }

        private void OnSourcePhotoSampleColorClicked(object sender, MouseButtonEventArgs e)
        {
            if (_builderSourcePhoto == null || SourcePhotoImage.ActualWidth <= 1 || SourcePhotoImage.ActualHeight <= 1)
            {
                return;
            }
            Point pt = e.GetPosition(SourcePhotoImage);
            double nx = Math.Clamp(pt.X / SourcePhotoImage.ActualWidth, 0.0, 1.0);
            double ny = Math.Clamp(pt.Y / SourcePhotoImage.ActualHeight, 0.0, 1.0);
            _sampledKeyColor = SkinImageProcessor.SampleNormalizedColor(_builderSourcePhoto, nx, ny);
            CutoutModeBox.SelectedIndex = 1; // switch to Chroma Key mode
            RebuildBuilderPreview();
        }

        private void OnBuilderOptionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (!_suppressUiEvents)
            {
                RebuildBuilderPreview();
            }
        }

        private void OnBuilderSliderChanged(object sender, RoutedPropertyChangedEventArgs<double> e)
        {
            if (ToleranceValueText != null && ToleranceSlider != null)
            {
                ToleranceValueText.Text = ((int)ToleranceSlider.Value).ToString();
            }
            if (PixelGridValueText != null && PixelGridSlider != null)
            {
                PixelGridValueText.Text = $"{(int)PixelGridSlider.Value} px";
            }
            if (!_suppressUiEvents)
            {
                RebuildBuilderPreview();
            }
        }

        private void RebuildBuilderPreview()
        {
            if (_builderSourcePhoto == null || CutoutModeBox.Items.Count == 0 || StyleFilterBox.Items.Count == 0)
            {
                return;
            }

            CutoutAlgorithm cutout = CutoutModeBox.SelectedIndex switch
            {
                0 => CutoutAlgorithm.AutoEdgeFlood,
                1 => CutoutAlgorithm.ColorKey,
                _ => CutoutAlgorithm.None
            };
            CustomStyleFilter style = StyleFilterBox.SelectedIndex switch
            {
                0 => CustomStyleFilter.PixelArt,
                1 => CustomStyleFilter.StickerOutline,
                _ => CustomStyleFilter.OriginalSmooth
            };

            int tolerance = (int)(ToleranceSlider?.Value ?? 38);
            int pixelGrid = (int)(PixelGridSlider?.Value ?? 48);

            _builderProcessedCell = SkinImageProcessor.ProcessSinglePhoto(
                _builderSourcePhoto,
                cutout,
                _sampledKeyColor,
                tolerance,
                style,
                pixelGrid);

            BitmapSource sheet = SkinImageProcessor.ComposeOpenPetsV2Sheet(_builderProcessedCell);
            _builderPreviewRows = SkinLoader.SliceOpenPetsSheet(sheet, version: 2);
            _builderPreviewFrameIdx = 0;

            RenderOptions.SetBitmapScalingMode(
                BuilderAnimatedPreview,
                style == CustomStyleFilter.PixelArt ? BitmapScalingMode.NearestNeighbor : BitmapScalingMode.HighQuality);
            UpdateBuilderAnimatedFrame();
        }

        private void OnBuilderPreviewTick(object? sender, EventArgs e)
        {
            _builderPreviewFrameIdx++;
            UpdateBuilderAnimatedFrame();
        }

        private void UpdateBuilderAnimatedFrame()
        {
            if (_builderPreviewRows == null || _builderPreviewRows.Length == 0)
            {
                return;
            }
            int r = Math.Clamp(_builderPreviewState.RowIndex(), 0, _builderPreviewRows.Length - 1);
            BitmapSource[] row = _builderPreviewRows[r];
            if (row.Length > 0)
            {
                BuilderAnimatedPreview.Source = row[_builderPreviewFrameIdx % row.Length];
            }
        }

        private void OnPreviewStateIdleClicked(object sender, RoutedEventArgs e) => _builderPreviewState = PetVisualState.Idle;
        private void OnPreviewStateWorkClicked(object sender, RoutedEventArgs e) => _builderPreviewState = PetVisualState.Running;
        private void OnPreviewStateWaitClicked(object sender, RoutedEventArgs e) => _builderPreviewState = PetVisualState.Waiting;
        private void OnPreviewStateDoneClicked(object sender, RoutedEventArgs e) => _builderPreviewState = PetVisualState.Jumping;
        private void OnPreviewStateErrClicked(object sender, RoutedEventArgs e) => _builderPreviewState = PetVisualState.Failed;

        private void OnSaveCustomSkinClicked(object sender, RoutedEventArgs e)
        {
            if (_builderProcessedCell == null)
            {
                RebuildBuilderPreview();
            }
            if (_builderProcessedCell == null)
            {
                return;
            }

            bool isPixel = StyleFilterBox.SelectedIndex == 0;
            string slug = SkinImageProcessor.BuildAndSaveCustomSkinPack(
                CustomPetNameBox.Text,
                _builderProcessedCell,
                isPixel);

            OnReloadSkins?.Invoke(slug);
            BuilderStatusText.Text = Localization.Tr(
                $"已保存 8x11 精灵包至 ~/.petpet/local-skins/{slug} 并切换上桌。",
                $"Saved 8x11 pack to ~/.petpet/local-skins/{slug} and applied live.",
                $"8x11 スプライトを ~/.petpet/local-skins/{slug} に保存し適用しました。");
            RefreshHeaderStatus();
        }

        // --- Tab 2: Settings & Interactions ---

        private void SyncSettingsValues()
        {
            PetSizeSlider.Value = _stateStore.Config.PetSize;
            PetSizeValueText.Text = $"{(int)_stateStore.Config.PetSize} px";
            PetOpacitySlider.Value = Math.Round(_stateStore.Config.PetOpacity * 100.0);
            PetOpacityValueText.Text = $"{(int)Math.Round(_stateStore.Config.PetOpacity * 100.0)}%";

            SnapEnableCheck.IsChecked = _windowSnapper.IsSnapEnabled;
            MagneticSnapCheck.IsChecked = _windowSnapper.MagneticSnapEnabled;
            AlwaysShowDockCheck.IsChecked = _stateStore.Config.AlwaysShowDock;
            ShowBubbleCheck.IsChecked = _stateStore.Config.ShowBubble;
            AmbientCheck.IsChecked = _stateStore.Config.AmbientEnabled;
            SleepCheck.IsChecked = _stateStore.Config.SleepEnabled;
            ClickThroughCheck.IsChecked = _stateStore.Config.ClickThrough;
            AutoFocusAgyCheck.IsChecked = _stateStore.Config.AutoOpenAgyAfterSend;

            SnapCorner[] corners = { SnapCorner.BottomRight, SnapCorner.BottomLeft, SnapCorner.TopRight, SnapCorner.TopLeft };
            SnapCornerBox.Items.Clear();
            int cornerIdx = 0;
            for (int i = 0; i < corners.Length; i++)
            {
                SnapCornerBox.Items.Add(new ComboBoxItem { Tag = corners[i], Content = corners[i].DisplayName() });
                if (corners[i] == _windowSnapper.Corner)
                {
                    cornerIdx = i;
                }
            }
            SnapCornerBox.SelectedIndex = cornerIdx;

            PetInteractionArchetype[] archetypes = Enum.GetValues<PetInteractionArchetype>();
            ArchetypeBox.Items.Clear();
            int archIdx = 0;
            for (int i = 0; i < archetypes.Length; i++)
            {
                ArchetypeBox.Items.Add(new ComboBoxItem { Tag = archetypes[i], Content = archetypes[i].DisplayName() });
                if (archetypes[i] == _overlayWindow.Choreographer.Archetype)
                {
                    archIdx = i;
                }
            }
            ArchetypeBox.SelectedIndex = archIdx;
        }

        private void OnPetSizeChanged(object sender, RoutedPropertyChangedEventArgs<double> e)
        {
            if (PetSizeValueText != null)
            {
                PetSizeValueText.Text = $"{(int)e.NewValue} px";
            }
            if (_suppressUiEvents) return;
            _stateStore.Config.PetSize = e.NewValue;
            _stateStore.SaveConfig();
        }

        private void OnPetOpacityChanged(object sender, RoutedPropertyChangedEventArgs<double> e)
        {
            if (PetOpacityValueText != null)
            {
                PetOpacityValueText.Text = $"{(int)e.NewValue}%";
            }
            if (_suppressUiEvents) return;
            _stateStore.Config.PetOpacity = Math.Clamp(e.NewValue / 100.0, 0.30, 1.0);
            _stateStore.SaveConfig();
            _overlayWindow.ApplyVisualPreferences();
        }

        private void OnSettingCheckboxClicked(object sender, RoutedEventArgs e)
        {
            if (_suppressUiEvents) return;
            _windowSnapper.IsSnapEnabled = SnapEnableCheck.IsChecked == true;
            _windowSnapper.MagneticSnapEnabled = MagneticSnapCheck.IsChecked == true;
            _stateStore.Config.AlwaysShowDock = AlwaysShowDockCheck.IsChecked == true;
            _stateStore.Config.ShowBubble = ShowBubbleCheck.IsChecked == true;
            _stateStore.Config.AmbientEnabled = AmbientCheck.IsChecked == true;
            _stateStore.Config.SleepEnabled = SleepCheck.IsChecked == true;
            _stateStore.Config.AutoOpenAgyAfterSend = AutoFocusAgyCheck.IsChecked == true;

            bool clickThrough = ClickThroughCheck.IsChecked == true;
            _overlayWindow.SetClickThrough(clickThrough);
            _overlayWindow.ApplyVisualPreferences();
            if (_windowSnapper.IsSnapEnabled)
            {
                _overlayWindow.SnapNowIfEnabled(requireForeground: false);
            }
            _stateStore.SaveConfig();
            OnSettingsUpdated?.Invoke();
        }

        private void OnSnapCornerSelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (_suppressUiEvents || SnapCornerBox.SelectedItem is not ComboBoxItem item || item.Tag is not SnapCorner corner)
            {
                return;
            }
            _windowSnapper.IsSnapEnabled = true;
            _windowSnapper.Corner = corner;
            SnapEnableCheck.IsChecked = true;
            _overlayWindow.SnapNowIfEnabled(requireForeground: false);
            OnSettingsUpdated?.Invoke();
        }

        private void OnArchetypeSelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (_suppressUiEvents || ArchetypeBox.SelectedItem is not ComboBoxItem item || item.Tag is not PetInteractionArchetype arch)
            {
                return;
            }
            _stateStore.Config.ArchetypeOverrides[_stateStore.Config.ActiveSkinId] = arch.ToString();
            _stateStore.SaveConfig();
            _overlayWindow.Choreographer.Archetype = arch;
        }

        private void OnResetArchetypeClicked(object sender, RoutedEventArgs e)
        {
            _stateStore.Config.ArchetypeOverrides.Remove(_stateStore.Config.ActiveSkinId);
            _stateStore.SaveConfig();
            OnSelectSkin?.Invoke(_stateStore.Config.ActiveSkinId);
            _suppressUiEvents = true;
            SyncSettingsValues();
            _suppressUiEvents = false;
        }

        private void OnTestSignatureClicked(object sender, RoutedEventArgs e) => _overlayWindow.Choreographer.TriggerSignatureReaction();
        private void OnTestFlipClicked(object sender, RoutedEventArgs e) => _overlayWindow.Choreographer.TriggerSpecialTrick(PetSpecialTrick.HappyFlip);
        private void OnTestCheerClicked(object sender, RoutedEventArgs e) => _overlayWindow.Choreographer.TriggerSpecialTrick(PetSpecialTrick.IdolCheer);
        private void OnTestTiltClicked(object sender, RoutedEventArgs e) => _overlayWindow.Choreographer.TriggerSpecialTrick(PetSpecialTrick.CuriousTilt);
        private void OnTestSleepClicked(object sender, RoutedEventArgs e) => _stateStore.TriggerSleepPreview(durationSec: 30.0);
    }
}
