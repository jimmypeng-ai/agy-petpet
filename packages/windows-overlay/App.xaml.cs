using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows;
using System.Windows.Threading;
using PetPetOverlay.Services;
using Localization = PetPetOverlay.Services.Localization;
using PetPetOverlay.Views;

namespace PetPetOverlay
{
    public partial class App : Application
    {
        private Mutex? _singleInstanceMutex;
        private StateStore? _stateStore;
        private AgyClient? _agyClient;
        private WindowSnapper? _windowSnapper;
        private OverlayWindow? _overlayWindow;
        private ControlCenterWindow? _controlCenterWindow;
        private LocalStudioServer? _studioServer;
        private TrayIconManager? _trayManager;
        private FileSystemWatcher? _localSkinsWatcher;
        private DispatcherTimer? _agySyncTimer;
        private List<LoadedSkin> _skins = new List<LoadedSkin>();

        protected override void OnStartup(StartupEventArgs e)
        {
            Win32Interop.EnsurePerMonitorDpiAwareness();

            _singleInstanceMutex = new Mutex(initiallyOwned: true, "Local\\PetPetOverlay_SingleInstance_v1", out bool createdNew);
            if (!createdNew)
            {
                Shutdown(0);
                return;
            }

            base.OnStartup(e);

            _stateStore = new StateStore();
            _agyClient = new AgyClient(_stateStore);
            _windowSnapper = new WindowSnapper(_stateStore);
            _skins = SkinLoader.LoadAllSkins();

            _overlayWindow = new OverlayWindow(_stateStore, _agyClient, _windowSnapper);
            _controlCenterWindow = new ControlCenterWindow(_stateStore, _agyClient, _windowSnapper, _overlayWindow)
            {
                SkinsProvider = () => _skins,
                OnSelectSkin = SelectSkinById,
                OnReloadSkins = targetId => ReloadSkins(targetId),
                OnOpenWebStudio = OpenWebStudioInBrowser
            };

            _overlayWindow.OnRequestOpenControlCenter = tab => _controlCenterWindow.ShowTab(tab);
            _overlayWindow.OnRequestOpenWebStudio = OpenWebStudioInBrowser;

            _trayManager = new TrayIconManager(_stateStore, _windowSnapper, _agyClient)
            {
                SkinsProvider = () => _skins,
                OnOpenNewChat = () => Dispatcher.BeginInvoke(() => _overlayWindow.OpenNewChatComposer()),
                OnOpenControlCenterTab = tab => Dispatcher.BeginInvoke(() => _controlCenterWindow.ShowTab(tab)),
                OnOpenWebStudio = OpenWebStudioInBrowser,
                OnSelectSkin = sid => Dispatcher.BeginInvoke(() => SelectSkinById(sid)),
                OnReloadSkins = () => Dispatcher.BeginInvoke(() => ReloadSkins(null)),
                OnSnapSettingChanged = () => Dispatcher.BeginInvoke(() =>
                {
                    _overlayWindow.SnapNowIfEnabled(requireForeground: false);
                    _overlayWindow.ApplyVisualPreferences();
                    _controlCenterWindow.RefreshAllUI();
                }),
                OnQuitRequested = () => Dispatcher.BeginInvoke(ShutdownCleanly)
            };

            _controlCenterWindow.OnSettingsUpdated = () => _trayManager.RebuildMenu();
            _overlayWindow.OnStateChangedForTray = () => _trayManager.RebuildMenu();

            _studioServer = new LocalStudioServer(_stateStore, _agyClient, LocalStudioServer.DefaultPort)
            {
                SkinsProvider = () => _skins,
                ActiveSkinIdProvider = () => _stateStore.Config.ActiveSkinId,
                OnSelectSkin = sid => Dispatcher.Invoke(() => SelectSkinByIdAndConfirm(sid)),
                OnReloadSkins = targetId =>
                {
                    int count = 0;
                    Dispatcher.Invoke(() => count = ReloadSkins(targetId));
                    return count;
                },
                OnTriggerAiHatch = (fullPrompt, title) =>
                {
                    if (!_agyClient.IsConfigured && !_agyClient.IsVerifiedLive)
                    {
                        return false;
                    }
                    string pendingId = $"pending-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}";
                    _stateStore.BeginPendingConversation(pendingId, title);
                    _ = _agyClient.CreateConversationAsync(fullPrompt, title: title);
                    return true;
                }
            };
            _studioServer.Start();

            SelectSkinById(_stateStore.Config.ActiveSkinId);
            _overlayWindow.Show();

            StartLocalSkinsWatcher();
            StartAgyDiscoveryLoop();
        }

        private void SelectSkinById(string skinId)
        {
            if (_stateStore == null || _overlayWindow == null || _skins.Count == 0)
            {
                return;
            }
            LoadedSkin chosen = _skins.FirstOrDefault(s => string.Equals(s.Id, skinId, StringComparison.OrdinalIgnoreCase))
                                ?? _skins[0];
            _stateStore.Config.ActiveSkinId = chosen.Id;
            _stateStore.SaveConfig();
            _overlayWindow.SetActiveSkin(chosen);
            _trayManager?.RebuildMenu();
        }

        private bool SelectSkinByIdAndConfirm(string skinId)
        {
            if (_stateStore == null || _overlayWindow == null)
            {
                return false;
            }
            LoadedSkin? chosen = _skins.FirstOrDefault(s => string.Equals(s.Id, skinId, StringComparison.OrdinalIgnoreCase));
            if (chosen == null)
            {
                return false;
            }

            SelectSkinById(chosen.Id);
            return string.Equals(_stateStore.Config.ActiveSkinId, chosen.Id, StringComparison.OrdinalIgnoreCase);
        }

        private int ReloadSkins(string? selectSkinId)
        {
            _skins = SkinLoader.LoadAllSkins();
            string target = !string.IsNullOrWhiteSpace(selectSkinId)
                ? selectSkinId
                : (_stateStore?.Config.ActiveSkinId ?? "clay-slime-3d");
            SelectSkinById(target);
            _controlCenterWindow?.RefreshAllUI();
            return _skins.Count;
        }

        private static void OpenWebStudioInBrowser()
        {
            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = Localization.StudioUrl(LocalStudioServer.DefaultPort),
                    UseShellExecute = true
                });
            }
            catch
            {
                // Ignore browser launch error.
            }
        }

        private void StartLocalSkinsWatcher()
        {
            try
            {
                SkinLoader.EnsureLocalSkinsDir();
                _localSkinsWatcher = new FileSystemWatcher(SkinLoader.LocalSkinsDir)
                {
                    IncludeSubdirectories = true,
                    NotifyFilter = NotifyFilters.FileName | NotifyFilters.DirectoryName | NotifyFilters.LastWrite,
                    EnableRaisingEvents = true
                };
                FileSystemEventHandler handler = (_, _) =>
                {
                    Dispatcher.BeginInvoke(DispatcherPriority.Background, new Action(() => ReloadSkins(null)));
                };
                _localSkinsWatcher.Created += handler;
                _localSkinsWatcher.Deleted += handler;
                _localSkinsWatcher.Changed += handler;
            }
            catch
            {
                // Ignore watcher failure if profile directory is locked.
            }
        }

        private void StartAgyDiscoveryLoop()
        {
            if (_agyClient == null)
            {
                return;
            }
            _ = _agyClient.ProbeAndSyncAsync(allowAutoDiscovery: true);

            _agySyncTimer = new DispatcherTimer
            {
                Interval = TimeSpan.FromSeconds(18.0)
            };
            _agySyncTimer.Tick += async (_, _) =>
            {
                if (_agyClient != null)
                {
                    await _agyClient.ProbeAndSyncAsync(allowAutoDiscovery: true);
                    _trayManager?.RebuildMenu();
                }
            };
            _agySyncTimer.Start();
        }

        private void ShutdownCleanly()
        {
            _agySyncTimer?.Stop();
            _localSkinsWatcher?.Dispose();
            _studioServer?.Dispose();
            _trayManager?.Dispose();

            if (_controlCenterWindow != null)
            {
                _controlCenterWindow.AllowPermanentClose = true;
                _controlCenterWindow.Close();
            }
            _overlayWindow?.Close();

            try
            {
                _singleInstanceMutex?.ReleaseMutex();
                _singleInstanceMutex?.Dispose();
            }
            catch
            {
                // Ignore mutex release error on exit.
            }
            Shutdown(0);
        }
    }
}
