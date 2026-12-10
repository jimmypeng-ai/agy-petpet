using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Windows;

namespace PetPetOverlay.Services
{
    public enum SnapCorner
    {
        BottomRight,
        BottomLeft,
        TopRight,
        TopLeft
    }

    public static class SnapCornerExtensions
    {
        public static string DisplayName(this SnapCorner corner)
        {
            return corner switch
            {
                SnapCorner.BottomRight => Localization.Tr("右下角", "Bottom Right", "右下"),
                SnapCorner.BottomLeft => Localization.Tr("左下角", "Bottom Left", "左下"),
                SnapCorner.TopRight => Localization.Tr("右上角", "Top Right", "右上"),
                SnapCorner.TopLeft => Localization.Tr("左上角", "Top Left", "左上"),
                _ => Localization.Tr("右下角", "Bottom Right", "右下")
            };
        }

        public static SnapCorner ParseOrDefault(string? raw)
        {
            if (!string.IsNullOrWhiteSpace(raw) &&
                Enum.TryParse<SnapCorner>(raw.Trim(), ignoreCase: true, out SnapCorner parsed))
            {
                return parsed;
            }
            return SnapCorner.BottomRight;
        }
    }

    public sealed class WindowSnapper
    {
        private readonly StateStore _stateStore;
        private IntPtr _pinnedHwnd = IntPtr.Zero;
        private DateTime _pauseTrackingUntilUtc = DateTime.MinValue;
        private Vector? _customDipOffset;

        public WindowSnapper(StateStore stateStore)
        {
            _stateStore = stateStore;
        }

        public bool IsSnapEnabled
        {
            get => _stateStore.Config.SnapEnabled;
            set
            {
                _stateStore.Config.SnapEnabled = value;
                if (!value)
                {
                    _customDipOffset = null;
                    _pinnedHwnd = IntPtr.Zero;
                }
                _stateStore.SaveConfig();
            }
        }

        public SnapCorner Corner
        {
            get => SnapCornerExtensions.ParseOrDefault(_stateStore.Config.SnapCorner);
            set
            {
                _stateStore.Config.SnapCorner = value.ToString();
                _customDipOffset = null;
                _stateStore.SaveConfig();
            }
        }

        public bool MagneticSnapEnabled
        {
            get => _stateStore.Config.MagneticSnap;
            set
            {
                _stateStore.Config.MagneticSnap = value;
                _stateStore.SaveConfig();
            }
        }

        public void ClearCustomOffset()
        {
            _customDipOffset = null;
        }

        public void PauseTracking(double seconds = 0.6)
        {
            _pauseTrackingUntilUtc = DateTime.UtcNow.AddSeconds(seconds);
        }

        public static bool IsAntigravityProcessOrTitle(uint pid, string title)
        {
            if (!string.IsNullOrWhiteSpace(title) &&
                title.IndexOf("Antigravity", StringComparison.OrdinalIgnoreCase) >= 0)
            {
                return true;
            }

            try
            {
                using Process proc = Process.GetProcessById((int)pid);
                string procName = proc.ProcessName ?? string.Empty;
                return procName.IndexOf("Antigravity", StringComparison.OrdinalIgnoreCase) >= 0;
            }
            catch
            {
                return false;
            }
        }

        public bool IsAntigravityForeground()
        {
            IntPtr fg = Win32Interop.GetForegroundWindow();
            if (fg == IntPtr.Zero)
            {
                return false;
            }
            Win32Interop.GetWindowThreadProcessId(fg, out uint pid);
            string title = Win32Interop.ReadWindowTitle(fg);
            return IsAntigravityProcessOrTitle(pid, title);
        }

        public bool FocusAntigravityWindow()
        {
            if (!TryFindAntigravityWindow(out IntPtr hwnd, out _))
            {
                return false;
            }
            if (Win32Interop.IsIconic(hwnd))
            {
                Win32Interop.ShowWindow(hwnd, Win32Interop.SW_RESTORE);
            }
            return Win32Interop.SetForegroundWindow(hwnd);
        }

        public bool TryFindAntigravityWindow(out IntPtr bestHwnd, out Win32Interop.RECT bestRect)
        {
            IntPtr foundPinned = IntPtr.Zero;
            Win32Interop.RECT pinnedRect = default;
            IntPtr largestHwnd = IntPtr.Zero;
            Win32Interop.RECT largestRect = default;
            long largestArea = 0;

            IntPtr currentPinned = _pinnedHwnd;

            Win32Interop.EnumWindows((hWnd, _) =>
            {
                if (!Win32Interop.IsWindowVisible(hWnd) || Win32Interop.IsIconic(hWnd))
                {
                    return true;
                }
                if (!Win32Interop.GetWindowRect(hWnd, out Win32Interop.RECT rect))
                {
                    return true;
                }
                if (rect.Width < 420 || rect.Height < 280)
                {
                    return true;
                }

                string title = Win32Interop.ReadWindowTitle(hWnd);
                if (string.IsNullOrWhiteSpace(title))
                {
                    return true;
                }

                Win32Interop.GetWindowThreadProcessId(hWnd, out uint pid);
                if (!IsAntigravityProcessOrTitle(pid, title))
                {
                    return true;
                }

                if (currentPinned != IntPtr.Zero && hWnd == currentPinned)
                {
                    foundPinned = hWnd;
                    pinnedRect = rect;
                }

                long area = (long)rect.Width * rect.Height;
                if (area > largestArea)
                {
                    largestArea = area;
                    largestHwnd = hWnd;
                    largestRect = rect;
                }
                return true;
            }, IntPtr.Zero);

            if (foundPinned != IntPtr.Zero)
            {
                bestHwnd = foundPinned;
                bestRect = pinnedRect;
                return true;
            }

            if (largestHwnd != IntPtr.Zero)
            {
                _pinnedHwnd = largestHwnd;
                bestHwnd = largestHwnd;
                bestRect = largestRect;
                return true;
            }

            _pinnedHwnd = IntPtr.Zero;
            bestHwnd = IntPtr.Zero;
            bestRect = default;
            return false;
        }

        public Point? ComputeTargetDipOrigin(Size overlayDipSize, double dpiScaleX, double dpiScaleY, bool requireForeground)
        {
            if (!IsSnapEnabled)
            {
                return null;
            }
            if (requireForeground && (DateTime.UtcNow < _pauseTrackingUntilUtc || !IsAntigravityForeground()))
            {
                return null;
            }
            if (!TryFindAntigravityWindow(out _, out Win32Interop.RECT agyPx))
            {
                return null;
            }

            double sx = dpiScaleX > 0.01 ? dpiScaleX : 1.0;
            double sy = dpiScaleY > 0.01 ? dpiScaleY : 1.0;

            Rect agyDip = new Rect(
                agyPx.Left / sx,
                agyPx.Top / sy,
                agyPx.Width / sx,
                agyPx.Height / sy);

            Rect workDip = ResolveMonitorWorkAreaDip(agyPx, sx, sy);
            Point preset = ComputeCornerOriginDip(agyDip, workDip, overlayDipSize, Corner);

            if (_customDipOffset.HasValue)
            {
                Point shifted = new Point(preset.X + _customDipOffset.Value.X, preset.Y + _customDipOffset.Value.Y);
                double clampedX = Math.Max(workDip.Left + 4, Math.Min(workDip.Right - overlayDipSize.Width - 4, shifted.X));
                double clampedY = Math.Max(workDip.Top + 4, Math.Min(workDip.Bottom - overlayDipSize.Height - 4, shifted.Y));
                return new Point(clampedX, clampedY);
            }

            return preset;
        }

        public Point? RecordUserDragEndAndSnap(Point currentDipOrigin, Size overlayDipSize, double dpiScaleX, double dpiScaleY)
        {
            if (!TryFindAntigravityWindow(out _, out Win32Interop.RECT agyPx))
            {
                return null;
            }

            double sx = dpiScaleX > 0.01 ? dpiScaleX : 1.0;
            double sy = dpiScaleY > 0.01 ? dpiScaleY : 1.0;
            Rect agyDip = new Rect(agyPx.Left / sx, agyPx.Top / sy, agyPx.Width / sx, agyPx.Height / sy);
            Rect workDip = ResolveMonitorWorkAreaDip(agyPx, sx, sy);

            if (MagneticSnapEnabled)
            {
                SnapCorner bestCorner = Corner;
                double bestDist = double.MaxValue;
                Point bestPoint = currentDipOrigin;

                foreach (SnapCorner candidate in new List<SnapCorner>
                {
                    SnapCorner.BottomRight,
                    SnapCorner.BottomLeft,
                    SnapCorner.TopRight,
                    SnapCorner.TopLeft
                })
                {
                    Point pt = ComputeCornerOriginDip(agyDip, workDip, overlayDipSize, candidate);
                    double dist = (pt - currentDipOrigin).Length;
                    if (dist < bestDist)
                    {
                        bestDist = dist;
                        bestCorner = candidate;
                        bestPoint = pt;
                    }
                }

                if (bestDist <= 96.0)
                {
                    IsSnapEnabled = true;
                    Corner = bestCorner;
                    _customDipOffset = null;
                    return bestPoint;
                }
            }

            if (IsSnapEnabled)
            {
                Point preset = ComputeCornerOriginDip(agyDip, workDip, overlayDipSize, Corner);
                _customDipOffset = currentDipOrigin - preset;
            }

            return null;
        }

        private static Rect ResolveMonitorWorkAreaDip(Win32Interop.RECT agyPx, double sx, double sy)
        {
            Win32Interop.RECT copy = agyPx;
            IntPtr hMon = Win32Interop.MonitorFromRect(ref copy, Win32Interop.MONITOR_DEFAULTTONEAREST);
            if (hMon != IntPtr.Zero)
            {
                Win32Interop.MONITORINFO mi = new Win32Interop.MONITORINFO
                {
                    cbSize = System.Runtime.InteropServices.Marshal.SizeOf<Win32Interop.MONITORINFO>()
                };
                if (Win32Interop.GetMonitorInfo(hMon, ref mi))
                {
                    return new Rect(
                        mi.rcWork.Left / sx,
                        mi.rcWork.Top / sy,
                        mi.rcWork.Width / sx,
                        mi.rcWork.Height / sy);
                }
            }
            return SystemParameters.WorkArea;
        }

        public static Point ComputeCornerOriginDip(Rect agyDip, Rect workDip, Size panelSize, SnapCorner corner)
        {
            double leftX = Math.Max(workDip.Left + 8, agyDip.Left + 8);
            double rightX = Math.Max(leftX, Math.Min(workDip.Right - panelSize.Width - 8, agyDip.Right - panelSize.Width - 8));
            double topY = Math.Max(workDip.Top + 12, agyDip.Top + 12);
            double bottomY = Math.Max(topY, Math.Min(workDip.Bottom - panelSize.Height - 16, agyDip.Bottom - panelSize.Height - 16));

            return corner switch
            {
                SnapCorner.BottomRight => new Point(rightX, bottomY),
                SnapCorner.BottomLeft => new Point(leftX, bottomY),
                SnapCorner.TopRight => new Point(rightX, topY),
                SnapCorner.TopLeft => new Point(leftX, topY),
                _ => new Point(rightX, bottomY)
            };
        }
    }
}
