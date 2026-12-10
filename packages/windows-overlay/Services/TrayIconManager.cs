using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using Drawing = System.Drawing;
using WinForms = System.Windows.Forms;

namespace PetPetOverlay.Services
{
    public sealed class TrayIconManager : IDisposable
    {
        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool DestroyIcon(IntPtr hIcon);

        private readonly StateStore _stateStore;
        private readonly WindowSnapper _windowSnapper;
        private readonly AgyClient _agyClient;
        private readonly WinForms.NotifyIcon _notifyIcon;
        private readonly Drawing.Icon _trayIcon;

        public Func<IReadOnlyList<LoadedSkin>>? SkinsProvider { get; set; }
        public Action? OnOpenNewChat { get; set; }
        public Action<int>? OnOpenControlCenterTab { get; set; }
        public Action? OnOpenWebStudio { get; set; }
        public Action<string>? OnSelectSkin { get; set; }
        public Action? OnReloadSkins { get; set; }
        public Action<bool>? OnToggleClickThrough { get; set; }
        public Action? OnSnapSettingChanged { get; set; }
        public Action? OnQuitRequested { get; set; }

        public TrayIconManager(StateStore stateStore, WindowSnapper windowSnapper, AgyClient agyClient)
        {
            _stateStore = stateStore;
            _windowSnapper = windowSnapper;
            _agyClient = agyClient;

            _trayIcon = CreateProceduralPawIcon();
            _notifyIcon = new WinForms.NotifyIcon
            {
                Icon = _trayIcon,
                Text = "PetPet Desktop Companion",
                Visible = true,
                ContextMenuStrip = new WinForms.ContextMenuStrip()
            };

            _notifyIcon.DoubleClick += (_, _) => OnOpenControlCenterTab?.Invoke(0);
            Localization.LanguageChanged += RebuildMenu;
            RebuildMenu();
        }

        public void RebuildMenu()
        {
            WinForms.ContextMenuStrip menu = new WinForms.ContextMenuStrip();

            ActiveOverlaySnapshot snap = _stateStore.GetSnapshot();
            string agyTag = (_agyClient.IsVerifiedLive || _agyClient.IsConfigured)
                ? Localization.Tr("AGY 已连接", "AGY Connected", "AGY 接続済")
                : Localization.Tr("AGY 待连接", "AGY Standby", "AGY 待機中");
            var headerItem = new WinForms.ToolStripMenuItem($"PetPet · {snap.StatusDisplayLabel} ({agyTag})")
            {
                Enabled = false
            };
            menu.Items.Add(headerItem);
            menu.Items.Add(new WinForms.ToolStripSeparator());

            var newChatItem = new WinForms.ToolStripMenuItem(
                Localization.Tr("新建 Antigravity 对话...", "New Antigravity Chat...", "新規 Antigravity チャット..."));
            newChatItem.Click += (_, _) => OnOpenNewChat?.Invoke();
            menu.Items.Add(newChatItem);

            var galleryItem = new WinForms.ToolStripMenuItem(
                Localization.Tr("打开控制中心 (60 款宠物)", "Open Control Center (60 Pets)", "コントロールセンター (60種)"));
            galleryItem.Click += (_, _) => OnOpenControlCenterTab?.Invoke(0);
            menu.Items.Add(galleryItem);

            var customizerItem = new WinForms.ToolStripMenuItem(
                Localization.Tr("单图定制 8x11 宠物皮肤...", "1-Photo Custom Skin Builder...", "写真1枚からカスタム作成..."));
            customizerItem.Click += (_, _) => OnOpenControlCenterTab?.Invoke(1);
            menu.Items.Add(customizerItem);

            var studioItem = new WinForms.ToolStripMenuItem(
                Localization.Tr("打开 PetPet Studio 网页工坊", "Open PetPet Studio (Web)", "PetPet Studio を開く"));
            studioItem.Click += (_, _) => OnOpenWebStudio?.Invoke();
            menu.Items.Add(studioItem);

            // Quick switch skin submenu
            var skinMenu = new WinForms.ToolStripMenuItem(
                Localization.Tr("快速切换宠物", "Switch Pet Skin", "ペットを切り替え"));
            IReadOnlyList<LoadedSkin> skins = SkinsProvider?.Invoke() ?? Array.Empty<LoadedSkin>();
            string activeId = _stateStore.Config.ActiveSkinId;
            foreach (LoadedSkin skin in skins.Take(20))
            {
                string sid = skin.Id;
                var item = new WinForms.ToolStripMenuItem(skin.DisplayName)
                {
                    Checked = string.Equals(sid, activeId, StringComparison.OrdinalIgnoreCase)
                };
                item.Click += (_, _) => OnSelectSkin?.Invoke(sid);
                skinMenu.DropDownItems.Add(item);
            }
            if (skins.Count > 20)
            {
                skinMenu.DropDownItems.Add(new WinForms.ToolStripSeparator());
                var moreItem = new WinForms.ToolStripMenuItem(
                    Localization.Tr($"查看全部 {skins.Count} 款...", $"Browse all {skins.Count} skins...", $"全 {skins.Count} 種を表示..."));
                moreItem.Click += (_, _) => OnOpenControlCenterTab?.Invoke(0);
                skinMenu.DropDownItems.Add(moreItem);
            }
            menu.Items.Add(skinMenu);
            menu.Items.Add(new WinForms.ToolStripSeparator());

            // Window snapping submenu
            var snapMenu = new WinForms.ToolStripMenuItem(
                Localization.Tr("吸附 Antigravity 窗口", "Snap to Antigravity Window", "Antigravity ウィンドウに吸着"));
            var snapEnableItem = new WinForms.ToolStripMenuItem(
                Localization.Tr("启用自动跟随吸附", "Enable Window Snapping", "ウィンドウ吸着を有効化"))
            {
                Checked = _windowSnapper.IsSnapEnabled
            };
            snapEnableItem.Click += (_, _) =>
            {
                _windowSnapper.IsSnapEnabled = !_windowSnapper.IsSnapEnabled;
                OnSnapSettingChanged?.Invoke();
                RebuildMenu();
            };
            snapMenu.DropDownItems.Add(snapEnableItem);
            snapMenu.DropDownItems.Add(new WinForms.ToolStripSeparator());

            foreach (SnapCorner corner in new[] { SnapCorner.BottomRight, SnapCorner.BottomLeft, SnapCorner.TopRight, SnapCorner.TopLeft })
            {
                SnapCorner captured = corner;
                var cItem = new WinForms.ToolStripMenuItem(captured.DisplayName())
                {
                    Checked = _windowSnapper.Corner == captured
                };
                cItem.Click += (_, _) =>
                {
                    _windowSnapper.IsSnapEnabled = true;
                    _windowSnapper.Corner = captured;
                    OnSnapSettingChanged?.Invoke();
                    RebuildMenu();
                };
                snapMenu.DropDownItems.Add(cItem);
            }
            menu.Items.Add(snapMenu);

            // Click-through toggle
            var clickThroughItem = new WinForms.ToolStripMenuItem(
                Localization.Tr("鼠标穿透模式", "Click-Through Mode", "クリックスルーモード"))
            {
                Checked = _stateStore.Config.ClickThrough
            };
            clickThroughItem.Click += (_, _) =>
            {
                bool next = !_stateStore.Config.ClickThrough;
                OnToggleClickThrough?.Invoke(next);
                RebuildMenu();
            };
            menu.Items.Add(clickThroughItem);

            // Language / 语言 submenu
            var langMenu = new WinForms.ToolStripMenuItem(
                Localization.Tr("语言 / Language", "Language / 语言", "言語 / Language"));
            foreach (string code in new[] { "system", "zh-CN", "en", "ja" })
            {
                string capturedCode = code;
                var lItem = new WinForms.ToolStripMenuItem(Localization.LanguageOptionLabel(capturedCode))
                {
                    Checked = string.Equals(_stateStore.Config.Language, capturedCode, StringComparison.OrdinalIgnoreCase)
                };
                lItem.Click += (_, _) =>
                {
                    _stateStore.Config.Language = capturedCode;
                    _stateStore.SaveConfig();
                    Localization.SetLanguage(capturedCode);
                };
                langMenu.DropDownItems.Add(lItem);
            }
            menu.Items.Add(langMenu);

            var reloadItem = new WinForms.ToolStripMenuItem(
                Localization.Tr("重新扫描本地皮肤", "Reload Local Skins", "ローカルスキンを再読み込み"));
            reloadItem.Click += (_, _) => OnReloadSkins?.Invoke();
            menu.Items.Add(reloadItem);

            menu.Items.Add(new WinForms.ToolStripSeparator());
            var quitItem = new WinForms.ToolStripMenuItem(
                Localization.Tr("退出 PetPet", "Quit PetPet", "PetPet を終了"));
            quitItem.Click += (_, _) => OnQuitRequested?.Invoke();
            menu.Items.Add(quitItem);

            var oldMenu = _notifyIcon.ContextMenuStrip;
            _notifyIcon.ContextMenuStrip = menu;
            oldMenu?.Dispose();

            string tooltip = $"PetPet · {snap.StatusDisplayLabel}";
            _notifyIcon.Text = tooltip.Length > 60 ? tooltip.Substring(0, 60) : tooltip;
        }

        private static Drawing.Icon CreateProceduralPawIcon()
        {
            using Drawing.Bitmap bmp = new Drawing.Bitmap(32, 32, Drawing.Imaging.PixelFormat.Format32bppArgb);
            using (Drawing.Graphics g = Drawing.Graphics.FromImage(bmp))
            {
                g.SmoothingMode = Drawing.Drawing2D.SmoothingMode.AntiAlias;
                g.Clear(Drawing.Color.Transparent);

                using Drawing.Brush bg = new Drawing.SolidBrush(Drawing.Color.FromArgb(245, 249, 115, 22));
                g.FillEllipse(bg, 2, 2, 28, 28);

                using Drawing.Brush white = new Drawing.SolidBrush(Drawing.Color.White);
                // Main paw pad
                g.FillEllipse(white, 9, 15, 14, 10);
                // Four toe beans
                g.FillEllipse(white, 6, 9, 5, 6);
                g.FillEllipse(white, 11, 6, 5, 6);
                g.FillEllipse(white, 16, 6, 5, 6);
                g.FillEllipse(white, 21, 9, 5, 6);
            }

            IntPtr hIcon = bmp.GetHicon();
            try
            {
                using Drawing.Icon temp = Drawing.Icon.FromHandle(hIcon);
                return (Drawing.Icon)temp.Clone();
            }
            finally
            {
                DestroyIcon(hIcon);
            }
        }

        public void Dispose()
        {
            Localization.LanguageChanged -= RebuildMenu;
            _notifyIcon.Visible = false;
            _notifyIcon.ContextMenuStrip?.Dispose();
            _notifyIcon.Dispose();
            _trayIcon.Dispose();
        }
    }
}
