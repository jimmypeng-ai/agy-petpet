using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace PetPetOverlay.Services
{
    public enum CutoutAlgorithm
    {
        None,
        AutoEdgeFlood,
        ColorKey
    }

    public enum CustomStyleFilter
    {
        OriginalSmooth,
        PixelArt,
        StickerOutline
    }

    public static class SkinImageProcessor
    {
        public static byte[]? ExtractForegroundPng(byte[] inputBytes)
        {
            BitmapSource? src = DecodeBytes(inputBytes);
            if (src == null)
            {
                return null;
            }
            BitmapSource cut = ProcessSinglePhoto(
                src,
                CutoutAlgorithm.AutoEdgeFlood,
                keyColor: Colors.White,
                tolerance: 42,
                styleFilter: CustomStyleFilter.OriginalSmooth,
                pixelGridSize: 48);
            return EncodePng(cut);
        }

        public static BitmapSource? DecodeBytes(byte[] bytes)
        {
            try
            {
                using MemoryStream ms = new MemoryStream(bytes);
                BitmapImage bmp = new BitmapImage();
                bmp.BeginInit();
                bmp.CacheOption = BitmapCacheOption.OnLoad;
                bmp.StreamSource = ms;
                bmp.EndInit();
                bmp.Freeze();
                return bmp;
            }
            catch
            {
                return null;
            }
        }

        public static byte[] EncodePng(BitmapSource source)
        {
            PngBitmapEncoder encoder = new PngBitmapEncoder();
            encoder.Frames.Add(BitmapFrame.Create(source));
            using MemoryStream ms = new MemoryStream();
            encoder.Save(ms);
            return ms.ToArray();
        }

        public static Color SampleNormalizedColor(BitmapSource source, double nx, double ny)
        {
            var (pixels, w, h) = ToBgraBytes(source, maxDim: 512);
            int px = Math.Clamp((int)Math.Round(nx * (w - 1)), 0, w - 1);
            int py = Math.Clamp((int)Math.Round(ny * (h - 1)), 0, h - 1);
            int idx = (py * w + px) * 4;
            return Color.FromArgb(pixels[idx + 3], pixels[idx + 2], pixels[idx + 1], pixels[idx]);
        }

        public static BitmapSource ProcessSinglePhoto(
            BitmapSource source,
            CutoutAlgorithm cutout,
            Color keyColor,
            int tolerance,
            CustomStyleFilter styleFilter,
            int pixelGridSize = 48)
        {
            var (pixels, w, h) = ToBgraBytes(source, maxDim: 384);

            if (cutout == CutoutAlgorithm.AutoEdgeFlood)
            {
                ApplyEdgeFloodBackgroundRemoval(pixels, w, h, Math.Clamp(tolerance, 10, 110));
            }
            else if (cutout == CutoutAlgorithm.ColorKey)
            {
                ApplyChromaKeyRemoval(pixels, w, h, keyColor, Math.Clamp(tolerance, 6, 130));
            }

            var cropped = TrimAndCenterOnCanvas(pixels, w, h, SkinLoader.CellWidth, SkinLoader.CellHeight, marginRatio: 0.12);
            byte[] stageBuf = cropped.Pixels;
            int cw = SkinLoader.CellWidth;
            int ch = SkinLoader.CellHeight;

            if (styleFilter == CustomStyleFilter.PixelArt)
            {
                stageBuf = ApplyPixelation(stageBuf, cw, ch, Math.Clamp(pixelGridSize, 24, 96));
            }
            else if (styleFilter == CustomStyleFilter.StickerOutline)
            {
                stageBuf = ApplyWhiteStickerOutline(stageBuf, cw, ch, outlineRadius: 4);
            }

            return FromBgraBytes(stageBuf, cw, ch);
        }

        public static BitmapSource ComposeOpenPetsV2Sheet(BitmapSource baseCell)
        {
            var (cellPixels, cw, ch) = ToBgraBytes(baseCell, maxDim: 256);
            if (cw != SkinLoader.CellWidth || ch != SkinLoader.CellHeight)
            {
                var fit = TrimAndCenterOnCanvas(cellPixels, cw, ch, SkinLoader.CellWidth, SkinLoader.CellHeight, 0.10);
                cellPixels = fit.Pixels;
                cw = SkinLoader.CellWidth;
                ch = SkinLoader.CellHeight;
            }

            const int cols = 8;
            const int rows = 11;
            int sheetW = cols * cw;   // 1536
            int sheetH = rows * ch;   // 2288
            byte[] sheetBuf = new byte[sheetW * sheetH * 4];

            for (int row = 0; row < rows; row++)
            {
                int frameCount = SkinLoader.RowFrameCounts[row];
                for (int col = 0; col < frameCount; col++)
                {
                    double phase = frameCount > 1 ? (double)col / frameCount * Math.PI * 2.0 : 0.0;
                    ComputeFrameTransform(row, phase, col, out double dx, out double dy, out double sx, out double sy, out bool flipX);

                    BlitTransformedCell(
                        cellPixels, cw, ch,
                        sheetBuf, sheetW, sheetH,
                        destOriginX: col * cw,
                        destOriginY: row * ch,
                        dx: dx, dy: dy, sx: sx, sy: sy, flipX: flipX);
                }
            }

            return FromBgraBytes(sheetBuf, sheetW, sheetH);
        }

        public static string BuildAndSaveCustomSkinPack(
            string displayName,
            BitmapSource processedCell,
            bool pixelRenderMode)
        {
            SkinLoader.EnsureLocalSkinsDir();
            string cleanName = string.IsNullOrWhiteSpace(displayName)
                ? Localization.Tr("定制宠物", "Custom Pet", "カスタムペット")
                : displayName.Trim();
            string slug = SkinLoader.SanitizeSkinId(cleanName, "custom");
            string packDir = Path.Combine(SkinLoader.LocalSkinsDir, slug);
            if (Directory.Exists(packDir))
            {
                Directory.Delete(packDir, recursive: true);
            }
            Directory.CreateDirectory(packDir);

            BitmapSource sheet = ComposeOpenPetsV2Sheet(processedCell);
            File.WriteAllBytes(Path.Combine(packDir, "default.png"), EncodePng(processedCell));
            File.WriteAllBytes(Path.Combine(packDir, "preview.png"), EncodePng(processedCell));
            File.WriteAllBytes(Path.Combine(packDir, "sheet.png"), EncodePng(sheet));

            var manifest = new Dictionary<string, object>
            {
                ["id"] = slug,
                ["displayName"] = cleanName,
                ["description"] = "1-photo custom OpenPets v2 8x11 desktop companion skin.",
                ["author"] = "user",
                ["license"] = "Private",
                ["theme"] = "本地定制",
                ["format"] = "openpets",
                ["spriteVersionNumber"] = 2,
                ["spritesheetPath"] = "sheet.png",
                ["previewImage"] = "preview.png",
                ["renderMode"] = pixelRenderMode ? "pixel" : "smooth",
                ["showBadges"] = true
            };
            string json = JsonSerializer.Serialize(manifest, new JsonSerializerOptions { WriteIndented = true });
            File.WriteAllText(Path.Combine(packDir, "pet.json"), json + "\n", Encoding.UTF8);
            return slug;
        }

        private static void ComputeFrameTransform(
            int row,
            double phase,
            int col,
            out double dx,
            out double dy,
            out double sx,
            out double sy,
            out bool flipX)
        {
            dx = 0;
            dy = 0;
            sx = 1.0;
            sy = 1.0;
            flipX = false;

            switch (row)
            {
                case 0: // R0 Idle breathing
                    sx = 1.0 + 0.025 * Math.Sin(phase);
                    sy = 1.0 - 0.025 * Math.Sin(phase);
                    dy = 2.0 * Math.Sin(phase);
                    break;
                case 1: // R1 Running right
                    dx = 4.0 * Math.Cos(phase);
                    dy = -Math.Abs(Math.Sin(phase)) * 10.0;
                    sx = 1.03;
                    sy = 0.97 + 0.05 * Math.Abs(Math.Sin(phase));
                    break;
                case 2: // R2 Running left
                    flipX = true;
                    dx = -4.0 * Math.Cos(phase);
                    dy = -Math.Abs(Math.Sin(phase)) * 10.0;
                    sx = 1.03;
                    sy = 0.97 + 0.05 * Math.Abs(Math.Sin(phase));
                    break;
                case 3: // R3 Waving
                    dx = 5.0 * Math.Sin(phase);
                    dy = -4.0 * Math.Abs(Math.Sin(phase));
                    break;
                case 4: // R4 Jumping celebrate
                    dy = -Math.Sin(Math.Clamp(col / 4.0, 0.0, 1.0) * Math.PI) * 18.0;
                    sx = 0.96 + 0.06 * Math.Cos(phase);
                    sy = 1.05 - 0.06 * Math.Cos(phase);
                    break;
                case 5: // R5 Failed shake
                    dx = (col % 2 == 0 ? -1 : 1) * 6.0;
                    sy = 0.95;
                    sx = 1.05;
                    break;
                case 6: // R6 Waiting curious
                    dx = 3.0 * Math.Sin(phase);
                    sy = 1.0 + 0.02 * Math.Cos(phase);
                    break;
                case 7: // R7 Running / working bounce
                    dy = -Math.Abs(Math.Sin(phase)) * 8.0;
                    sx = 1.0 + 0.04 * Math.Cos(phase * 2);
                    sy = 1.0 - 0.04 * Math.Cos(phase * 2);
                    break;
                case 8: // R8 Review / thinking
                    dy = 3.0 * Math.Sin(phase);
                    dx = 2.0 * Math.Cos(phase);
                    break;
                case 9: // R9 Look right/left
                    flipX = col >= 4;
                    dx = (flipX ? -3.0 : 3.0);
                    break;
                case 10: // R10 Stretch look
                    sy = 1.0 + 0.04 * Math.Sin(phase);
                    sx = 1.0 - 0.03 * Math.Sin(phase);
                    break;
            }
        }

        private static void BlitTransformedCell(
            byte[] src,
            int cw,
            int ch,
            byte[] dstSheet,
            int sheetW,
            int sheetH,
            int destOriginX,
            int destOriginY,
            double dx,
            double dy,
            double sx,
            double sy,
            bool flipX)
        {
            double anchorX = cw * 0.5;
            double anchorY = ch * 0.84;

            for (int y = 0; y < ch; y++)
            {
                int dySheet = destOriginY + y;
                if (dySheet < 0 || dySheet >= sheetH) continue;

                double relY = (y - dy - anchorY) / Math.Max(0.2, sy) + anchorY;
                int syIdx = (int)Math.Round(relY);
                if (syIdx < 0 || syIdx >= ch) continue;

                for (int x = 0; x < cw; x++)
                {
                    int dxSheet = destOriginX + x;
                    if (dxSheet < 0 || dxSheet >= sheetW) continue;

                    double relX = (x - dx - anchorX) / Math.Max(0.2, sx);
                    if (flipX) relX = -relX;
                    int sxIdx = (int)Math.Round(relX + anchorX);
                    if (sxIdx < 0 || sxIdx >= cw) continue;

                    int sOff = (syIdx * cw + sxIdx) * 4;
                    byte a = src[sOff + 3];
                    if (a == 0) continue;

                    int dOff = (dySheet * sheetW + dxSheet) * 4;
                    dstSheet[dOff] = src[sOff];
                    dstSheet[dOff + 1] = src[sOff + 1];
                    dstSheet[dOff + 2] = src[sOff + 2];
                    dstSheet[dOff + 3] = a;
                }
            }
        }

        private static void ApplyEdgeFloodBackgroundRemoval(byte[] pixels, int w, int h, int tolerance)
        {
            List<(byte R, byte G, byte B)> seeds = new List<(byte, byte, byte)>();
            int[,] cornerCoords = { { 0, 0 }, { w - 1, 0 }, { 0, h - 1 }, { w - 1, h - 1 }, { w / 2, 0 } };
            for (int i = 0; i < cornerCoords.GetLength(0); i++)
            {
                int cx = Math.Clamp(cornerCoords[i, 0], 0, w - 1);
                int cy = Math.Clamp(cornerCoords[i, 1], 0, h - 1);
                int off = (cy * w + cx) * 4;
                if (pixels[off + 3] < 32)
                {
                    // Image already has transparent corners; preserve existing alpha!
                    return;
                }
                seeds.Add((pixels[off + 2], pixels[off + 1], pixels[off]));
            }

            bool[] visited = new bool[w * h];
            Queue<(int X, int Y)> queue = new Queue<(int, int)>();

            for (int x = 0; x < w; x++)
            {
                EnqueueIfBackground(x, 0);
                EnqueueIfBackground(x, h - 1);
            }
            for (int y = 1; y < h - 1; y++)
            {
                EnqueueIfBackground(0, y);
                EnqueueIfBackground(w - 1, y);
            }

            int[] nx = { 1, -1, 0, 0 };
            int[] ny = { 0, 0, 1, -1 };

            while (queue.Count > 0)
            {
                var (cx, cy) = queue.Dequeue();
                int pOff = (cy * w + cx) * 4;
                pixels[pOff] = 0;
                pixels[pOff + 1] = 0;
                pixels[pOff + 2] = 0;
                pixels[pOff + 3] = 0;

                for (int d = 0; d < 4; d++)
                {
                    EnqueueIfBackground(cx + nx[d], cy + ny[d]);
                }
            }

            void EnqueueIfBackground(int px, int py)
            {
                if (px < 0 || px >= w || py < 0 || py >= h) return;
                int idx = py * w + px;
                if (visited[idx]) return;

                int off = idx * 4;
                byte b = pixels[off];
                byte g = pixels[off + 1];
                byte r = pixels[off + 2];

                int minDist = int.MaxValue;
                foreach (var s in seeds)
                {
                    int dist = Math.Max(Math.Abs(r - s.R), Math.Max(Math.Abs(g - s.G), Math.Abs(b - s.B)));
                    if (dist < minDist) minDist = dist;
                }

                if (minDist <= tolerance)
                {
                    visited[idx] = true;
                    queue.Enqueue((px, py));
                }
            }
        }

        private static void ApplyChromaKeyRemoval(byte[] pixels, int w, int h, Color key, int tolerance)
        {
            double softEdge = tolerance * 1.25;
            for (int i = 0; i < w * h; i++)
            {
                int off = i * 4;
                byte a = pixels[off + 3];
                if (a == 0) continue;

                int db = pixels[off] - key.B;
                int dg = pixels[off + 1] - key.G;
                int dr = pixels[off + 2] - key.R;
                double dist = Math.Sqrt((dr * dr + dg * dg + db * db) / 3.0);

                if (dist <= tolerance)
                {
                    pixels[off] = 0;
                    pixels[off + 1] = 0;
                    pixels[off + 2] = 0;
                    pixels[off + 3] = 0;
                }
                else if (dist < softEdge)
                {
                    double keep = (dist - tolerance) / Math.Max(1.0, softEdge - tolerance);
                    pixels[off + 3] = (byte)Math.Clamp((int)(a * keep), 0, 255);
                }
            }
        }

        private static (byte[] Pixels, int Width, int Height) TrimAndCenterOnCanvas(
            byte[] src,
            int w,
            int h,
            int targetW,
            int targetH,
            double marginRatio)
        {
            int minX = w, minY = h, maxX = -1, maxY = -1;
            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                {
                    if (src[(y * w + x) * 4 + 3] > 20)
                    {
                        if (x < minX) minX = x;
                        if (y < minY) minY = y;
                        if (x > maxX) maxX = x;
                        if (y > maxY) maxY = y;
                    }
                }
            }

            byte[] dst = new byte[targetW * targetH * 4];
            if (maxX < minX || maxY < minY)
            {
                return (dst, targetW, targetH);
            }

            int cropW = Math.Max(1, maxX - minX + 1);
            int cropH = Math.Max(1, maxY - minY + 1);
            double availW = targetW * (1.0 - marginRatio * 2.0);
            double availH = targetH * (1.0 - marginRatio * 2.0);
            double scale = Math.Min(availW / cropW, availH / cropH);

            int drawW = Math.Max(1, (int)Math.Round(cropW * scale));
            int drawH = Math.Max(1, (int)Math.Round(cropH * scale));
            int startX = (targetW - drawW) / 2;
            int startY = targetH - (int)(targetH * marginRatio * 0.85) - drawH;
            startY = Math.Clamp(startY, 2, Math.Max(2, targetH - drawH - 2));

            for (int dy = 0; dy < drawH; dy++)
            {
                int sy = Math.Clamp(minY + (int)((dy + 0.5) / scale), 0, h - 1);
                for (int dx = 0; dx < drawW; dx++)
                {
                    int sx = Math.Clamp(minX + (int)((dx + 0.5) / scale), 0, w - 1);
                    int sOff = (sy * w + sx) * 4;
                    int dOff = ((startY + dy) * targetW + (startX + dx)) * 4;
                    dst[dOff] = src[sOff];
                    dst[dOff + 1] = src[sOff + 1];
                    dst[dOff + 2] = src[sOff + 2];
                    dst[dOff + 3] = src[sOff + 3];
                }
            }

            return (dst, targetW, targetH);
        }

        private static byte[] ApplyPixelation(byte[] src, int w, int h, int gridCols)
        {
            int block = Math.Max(2, w / Math.Max(16, gridCols));
            byte[] dst = new byte[w * h * 4];

            for (int by = 0; by < h; by += block)
            {
                for (int bx = 0; bx < w; bx += block)
                {
                    int sampleX = Math.Min(w - 1, bx + block / 2);
                    int sampleY = Math.Min(h - 1, by + block / 2);
                    int sOff = (sampleY * w + sampleX) * 4;
                    byte a = src[sOff + 3];
                    if (a < 64) continue;

                    // Quantize RGB slightly for crisp 16-bit palette feel
                    byte b = (byte)(Math.Min(255, ((src[sOff] + 8) / 16) * 16));
                    byte g = (byte)(Math.Min(255, ((src[sOff + 1] + 8) / 16) * 16));
                    byte r = (byte)(Math.Min(255, ((src[sOff + 2] + 8) / 16) * 16));

                    for (int y = by; y < Math.Min(h, by + block); y++)
                    {
                        for (int x = bx; x < Math.Min(w, bx + block); x++)
                        {
                            int dOff = (y * w + x) * 4;
                            dst[dOff] = b;
                            dst[dOff + 1] = g;
                            dst[dOff + 2] = r;
                            dst[dOff + 3] = 255;
                        }
                    }
                }
            }
            return dst;
        }

        private static byte[] ApplyWhiteStickerOutline(byte[] src, int w, int h, int outlineRadius)
        {
            byte[] dst = new byte[src.Length];
            int rSq = outlineRadius * outlineRadius;

            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                {
                    int off = (y * w + x) * 4;
                    if (src[off + 3] > 140)
                    {
                        dst[off] = src[off];
                        dst[off + 1] = src[off + 1];
                        dst[off + 2] = src[off + 2];
                        dst[off + 3] = src[off + 3];
                        continue;
                    }

                    bool nearOpaque = false;
                    int yMin = Math.Max(0, y - outlineRadius);
                    int yMax = Math.Min(h - 1, y + outlineRadius);
                    int xMin = Math.Max(0, x - outlineRadius);
                    int xMax = Math.Min(w - 1, x + outlineRadius);

                    for (int sy = yMin; sy <= yMax && !nearOpaque; sy++)
                    {
                        int dy = sy - y;
                        for (int sx = xMin; sx <= xMax; sx++)
                        {
                            int dx = sx - x;
                            if (dx * dx + dy * dy <= rSq && src[(sy * w + sx) * 4 + 3] > 140)
                            {
                                nearOpaque = true;
                                break;
                            }
                        }
                    }

                    if (nearOpaque)
                    {
                        dst[off] = 255;
                        dst[off + 1] = 255;
                        dst[off + 2] = 255;
                        dst[off + 3] = 255;
                    }
                }
            }
            return dst;
        }

        private static (byte[] Pixels, int Width, int Height) ToBgraBytes(BitmapSource source, int maxDim)
        {
            BitmapSource scaled = source;
            int maxSide = Math.Max(source.PixelWidth, source.PixelHeight);
            if (maxSide > maxDim && maxSide > 0)
            {
                double factor = (double)maxDim / maxSide;
                TransformedBitmap tb = new TransformedBitmap(source, new ScaleTransform(factor, factor));
                tb.Freeze();
                scaled = tb;
            }

            FormatConvertedBitmap bgra = new FormatConvertedBitmap(scaled, PixelFormats.Bgra32, null, 0);
            bgra.Freeze();

            int w = bgra.PixelWidth;
            int h = bgra.PixelHeight;
            byte[] pixels = new byte[w * h * 4];
            bgra.CopyPixels(pixels, w * 4, 0);
            return (pixels, w, h);
        }

        private static BitmapSource FromBgraBytes(byte[] pixels, int width, int height)
        {
            WriteableBitmap wb = new WriteableBitmap(width, height, 96, 96, PixelFormats.Bgra32, null);
            wb.WritePixels(new Int32Rect(0, 0, width, height), pixels, width * 4, 0);
            wb.Freeze();
            return wb;
        }

        public static BitmapSource CreateProcedural3DBadgePreview(Procedural3DPetPreset preset)
        {
            const int size = 128;
            DrawingVisual dv = new DrawingVisual();
            using (DrawingContext dc = dv.RenderOpen())
            {
                (Color primary, Color accent, Color eye) = preset switch
                {
                    Procedural3DPetPreset.ClaySlime3D => (Color.FromRgb(61, 217, 173), Color.FromRgb(255, 210, 56), Color.FromRgb(24, 26, 38)),
                    Procedural3DPetPreset.VoxelShiba3D => (Color.FromRgb(245, 158, 51), Color.FromRgb(252, 245, 227), Color.FromRgb(28, 28, 38)),
                    Procedural3DPetPreset.ClayCapy3D => (Color.FromRgb(158, 112, 77), Color.FromRgb(250, 148, 31), Color.FromRgb(28, 23, 20)),
                    Procedural3DPetPreset.VoxelCat3D => (Color.FromRgb(33, 41, 59), Color.FromRgb(56, 189, 248), Color.FromRgb(51, 224, 158)),
                    Procedural3DPetPreset.ClayBunny3D => (Color.FromRgb(250, 242, 246), Color.FromRgb(250, 118, 36), Color.FromRgb(26, 26, 38)),
                    Procedural3DPetPreset.VoxelDragon3D => (Color.FromRgb(23, 184, 133), Color.FromRgb(250, 199, 51), Color.FromRgb(23, 28, 41)),
                    _ => (Color.FromRgb(61, 217, 173), Color.FromRgb(255, 210, 56), Colors.Black)
                };

                RadialGradientBrush bodyBrush = new RadialGradientBrush(
                    Color.FromRgb(
                        (byte)Math.Min(255, primary.R + 28),
                        (byte)Math.Min(255, primary.G + 28),
                        (byte)Math.Min(255, primary.B + 28)),
                    primary)
                {
                    GradientOrigin = new Point(0.35, 0.30)
                };

                dc.DrawEllipse(new SolidColorBrush(Color.FromArgb(45, 0, 0, 0)), null, new Point(64, 108), 34, 8);
                dc.DrawRoundedRectangle(bodyBrush, new Pen(new SolidColorBrush(Color.FromArgb(45, 255, 255, 255)), 2.0), new Rect(26, 34, 76, 68), 26, 26);
                dc.DrawEllipse(new SolidColorBrush(accent), null, new Point(64, 26), 13, 10);

                Brush eyeBrush = new SolidColorBrush(eye);
                dc.DrawEllipse(eyeBrush, null, new Point(49, 64), 5.5, 6.2);
                dc.DrawEllipse(eyeBrush, null, new Point(79, 64), 5.5, 6.2);
                dc.DrawEllipse(Brushes.White, null, new Point(47.5, 62), 2.0, 2.0);
                dc.DrawEllipse(Brushes.White, null, new Point(77.5, 62), 2.0, 2.0);

                Brush blush = new SolidColorBrush(Color.FromArgb(150, 249, 132, 158));
                dc.DrawEllipse(blush, null, new Point(39, 74), 6.5, 3.8);
                dc.DrawEllipse(blush, null, new Point(89, 74), 6.5, 3.8);
            }

            RenderTargetBitmap rtb = new RenderTargetBitmap(size, size, 96, 96, PixelFormats.Pbgra32);
            rtb.Render(dv);
            rtb.Freeze();
            return rtb;
        }
    }
}
