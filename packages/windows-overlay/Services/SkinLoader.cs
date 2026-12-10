using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Windows;
using System.Windows.Media.Imaging;

namespace PetPetOverlay.Services
{
    public enum Procedural3DPetPreset
    {
        ClaySlime3D,
        VoxelShiba3D,
        ClayCapy3D,
        VoxelCat3D,
        ClayBunny3D,
        VoxelDragon3D
    }

    public static class Procedural3DPetPresetExtensions
    {
        public static string SkinId(this Procedural3DPetPreset preset)
        {
            return preset switch
            {
                Procedural3DPetPreset.ClaySlime3D => "clay-slime-3d",
                Procedural3DPetPreset.VoxelShiba3D => "voxel-shiba-3d",
                Procedural3DPetPreset.ClayCapy3D => "clay-capy-3d",
                Procedural3DPetPreset.VoxelCat3D => "voxel-cat-3d",
                Procedural3DPetPreset.ClayBunny3D => "clay-bunny-3d",
                Procedural3DPetPreset.VoxelDragon3D => "voxel-dragon-3d",
                _ => "clay-slime-3d"
            };
        }

        public static string DisplayName(this Procedural3DPetPreset preset)
        {
            return Localization.Translate3DPresetName(preset.SkinId());
        }

        public static IReadOnlyList<Procedural3DPetPreset> All => new[]
        {
            Procedural3DPetPreset.ClaySlime3D,
            Procedural3DPetPreset.VoxelShiba3D,
            Procedural3DPetPreset.ClayCapy3D,
            Procedural3DPetPreset.VoxelCat3D,
            Procedural3DPetPreset.ClayBunny3D,
            Procedural3DPetPreset.VoxelDragon3D
        };
    }

    public enum SkinFormatKind
    {
        Procedural3D,
        ExternalObj3D,
        OpenPetsSheet,
        SimpleMultiState,
        AnimatedGif,
        SingleImage
    }

    public sealed class LoadedSkin
    {
        public string Id { get; init; } = string.Empty;
        public string RawDisplayName { get; init; } = string.Empty;
        public string SourceLabel { get; init; } = "内置精选";
        public string? Theme { get; init; }
        public DateTime ModifiedAtUtc { get; init; } = DateTime.MinValue;
        public SkinFormatKind Kind { get; init; }
        public bool PrefersPixelCrisp { get; init; }
        public Procedural3DPetPreset Preset3D { get; init; }
        public string? ExternalModelPath { get; init; }
        public int OpenPetsVersion { get; init; } = 2;
        public BitmapSource[][]? SheetRows { get; init; }
        public Dictionary<PetVisualState, BitmapSource>? StateFrames { get; init; }
        public BitmapSource[]? GifFrames { get; init; }
        public double[]? GifDurationsSec { get; init; }
        public BitmapSource? SingleBitmap { get; init; }
        public BitmapSource? PreviewThumbnail { get; init; }
        public string? CustomFolderPath { get; init; }

        public bool Is3D => Kind == SkinFormatKind.Procedural3D || Kind == SkinFormatKind.ExternalObj3D;

        public string DisplayName =>
            Kind == SkinFormatKind.Procedural3D
                ? Preset3D.DisplayName()
                : RawDisplayName;

        public BitmapSource? ResolveFrame(PetVisualState state, int frameIndex, int gifIndex)
        {
            switch (Kind)
            {
                case SkinFormatKind.OpenPetsSheet:
                    if (SheetRows == null || SheetRows.Length == 0)
                    {
                        return PreviewThumbnail;
                    }
                    int rowIdx = Math.Clamp(state.RowIndex(), 0, SheetRows.Length - 1);
                    BitmapSource[] row = SheetRows[rowIdx];
                    if (row.Length == 0)
                    {
                        return SheetRows[0].FirstOrDefault();
                    }
                    return row[Math.Abs(frameIndex) % row.Length];

                case SkinFormatKind.SimpleMultiState:
                    if (StateFrames != null)
                    {
                        if (StateFrames.TryGetValue(state, out BitmapSource? hit))
                        {
                            return hit;
                        }
                        if (StateFrames.TryGetValue(PetVisualState.Idle, out BitmapSource? def))
                        {
                            return def;
                        }
                    }
                    return PreviewThumbnail;

                case SkinFormatKind.AnimatedGif:
                    if (GifFrames != null && GifFrames.Length > 0)
                    {
                        return GifFrames[Math.Abs(gifIndex) % GifFrames.Length];
                    }
                    return PreviewThumbnail;

                case SkinFormatKind.SingleImage:
                    return SingleBitmap ?? PreviewThumbnail;

                default:
                    return PreviewThumbnail;
            }
        }
    }

    public static class SkinLoader
    {
        public const int CellWidth = 192;
        public const int CellHeight = 208;

        public static readonly int[] RowFrameCounts =
        {
            6, // R0 idle
            8, // R1 running-right
            8, // R2 running-left
            4, // R3 waving
            5, // R4 jumping
            8, // R5 failed
            6, // R6 waiting
            6, // R7 running
            6, // R8 review
            8, // R9 look-1 (v2)
            8  // R10 look-2 (v2)
        };

        private static readonly Dictionary<string, int> FeaturedOrder = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase)
        {
            ["clay-slime-3d"] = -6,
            ["voxel-shiba-3d"] = -5,
            ["clay-capy-3d"] = -4,
            ["voxel-cat-3d"] = -3,
            ["clay-bunny-3d"] = -2,
            ["voxel-dragon-3d"] = -1,
            ["ember-sprite"] = 0,
            ["volt-bun"] = 1,
            ["aqua-shell"] = 2,
            ["sprout-dino"] = 3,
            ["star-drake"] = 4,
            ["slime-king"] = 5,
            ["capy-zen"] = 6,
            ["shiba-coder"] = 7,
            ["red-panda"] = 8,
            ["calico-loaf"] = 9,
            ["matcha-frog"] = 10,
            ["cream-hedgehog"] = 11,
            ["astro-bear"] = 12,
            ["cloud-bunny"] = 13,
            ["mecha-duck"] = 14,
            ["dream-whale"] = 15,
            ["sakura-fox"] = 16,
            ["honey-bee-cub"] = 17,
            ["cat-terminal"] = 18,
            ["pixel-bot"] = 19,
            ["keycap-mech"] = 20,
            ["cyber-octopus"] = 21,
            ["gpu-furnace"] = 22,
            ["glitch-fox"] = 23,
            ["boba-duck"] = 24,
            ["onigiri-san"] = 25,
            ["taiyaki-fish"] = 26,
            ["coffee-spirit"] = 27,
            ["pudding-pup"] = 28,
            ["dumpling-bun"] = 29,
            ["axolotl-axl"] = 30,
            ["moon-moth"] = 31,
            ["witch-cat"] = 32,
            ["crystal-deer"] = 33,
            ["cloud-slime"] = 34,
            ["lantern-spirit"] = 35,
            ["jade-dragon"] = 36,
            ["lion-dance-cub"] = 37,
            ["bamboo-panda"] = 38,
            ["lucky-koi"] = 39,
            ["cloud-qilin"] = 40,
            ["moon-rabbit"] = 41,
            ["tamago-chick"] = 42,
            ["chest-mimic"] = 43,
            ["mushroom-kin"] = 44,
            ["alien-invader"] = 45,
            ["ghost-shell"] = 46,
            ["frost-pengu"] = 47,
            ["wool-lamb"] = 48,
            ["crochet-bear"] = 49,
            ["plush-seal"] = 50,
            ["felt-owl"] = 51,
            ["knit-corgi"] = 52,
            ["plush-frog-hat"] = 53
        };

        public static string LocalSkinsDir => Path.Combine(StateStore.PetPetHomeDir, "local-skins");

        public static string CodexPetsDir => Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            ".codex", "pets");

        public static string StudioExportsDir => Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            ".gemini", "antigravity", "plugin_data", "petpet", "exports");

        public static void EnsureLocalSkinsDir()
        {
            Directory.CreateDirectory(LocalSkinsDir);
        }

        public static string? ResolveBuiltInSkinsDir()
        {
            string baseDir = AppContext.BaseDirectory;
            var candidates = new List<string>
            {
                Path.Combine(baseDir, "skins"),
                Path.GetFullPath(Path.Combine(baseDir, "..", "skins")),
                Path.GetFullPath(Path.Combine(baseDir, "..", "..", "skins")),
                Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "..", "skins")),
                Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "skins")),
                Path.Combine(StateStore.PetPetHomeDir, "skins")
            };

            string? envOverride = Environment.GetEnvironmentVariable("PETPET_SKINS_DIR");
            if (!string.IsNullOrWhiteSpace(envOverride))
            {
                candidates.Insert(0, envOverride);
            }

            foreach (string dir in candidates)
            {
                if (File.Exists(Path.Combine(dir, "registry.json")) || Directory.Exists(dir))
                {
                    return dir;
                }
            }
            return null;
        }

        public static string? ResolveBundledStudioHtmlPath()
        {
            string baseDir = AppContext.BaseDirectory;
            string userHome = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            var candidates = new List<string>
            {
                Path.Combine(baseDir, "studio.html"),
                Path.GetFullPath(Path.Combine(baseDir, "..", "studio.html")),
                Path.Combine(StateStore.PetPetHomeDir, "studio.html"),
                Path.Combine(StateStore.PetPetHomeDir, "plugin", "mcp-server", "dist", "studio.html"),
                Path.Combine(userHome, ".gemini", "config", "plugins", "petpet", "mcp-server", "dist", "studio.html"),
                Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "..", "plugin", "mcp-server", "dist", "studio.html")),
                Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "plugin", "mcp-server", "dist", "studio.html"))
            };

            foreach (string path in candidates)
            {
                if (File.Exists(path))
                {
                    return path;
                }
            }
            return null;
        }

        public static string SanitizeSkinId(string? raw, string fallbackPrefix = "custom")
        {
            string lower = (raw ?? string.Empty).Trim().ToLowerInvariant();
            StringBuilder sb = new StringBuilder();
            bool prevDash = false;

            foreach (char c in lower)
            {
                if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9'))
                {
                    sb.Append(c);
                    prevDash = false;
                }
                else if (!prevDash && sb.Length > 0)
                {
                    sb.Append('-');
                    prevDash = true;
                }
            }

            string outId = sb.ToString().Trim('-');
            if (outId.Length >= 2 && outId.Length <= 48)
            {
                return outId;
            }
            return $"{fallbackPrefix}-{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}";
        }

        public static List<LoadedSkin> LoadAllSkins()
        {
            EnsureLocalSkinsDir();
            List<LoadedSkin> skins = new List<LoadedSkin>();
            HashSet<string> seenIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (LoadedSkin s in ScanDirectory(LocalSkinsDir, "本地定制", autoExtractZip: true))
            {
                if (seenIds.Add(s.Id))
                {
                    skins.Add(s);
                }
            }

            if (Directory.Exists(CodexPetsDir))
            {
                foreach (LoadedSkin s in ScanDirectory(CodexPetsDir, "Codex 皮肤", autoExtractZip: false))
                {
                    if (seenIds.Add(s.Id))
                    {
                        skins.Add(s);
                    }
                }
            }

            if (Directory.Exists(StudioExportsDir))
            {
                foreach (LoadedSkin s in ScanDirectory(StudioExportsDir, "Studio 导出", autoExtractZip: false))
                {
                    if (seenIds.Add(s.Id))
                    {
                        skins.Add(s);
                    }
                }
            }

            foreach (Procedural3DPetPreset preset in Procedural3DPetPresetExtensions.All)
            {
                string pid = preset.SkinId();
                if (seenIds.Add(pid))
                {
                    skins.Add(new LoadedSkin
                    {
                        Id = pid,
                        RawDisplayName = preset.DisplayName(),
                        SourceLabel = "内置精选",
                        Theme = "原生真 3D 精选",
                        ModifiedAtUtc = DateTime.MinValue,
                        Kind = SkinFormatKind.Procedural3D,
                        Preset3D = preset,
                        PrefersPixelCrisp = false,
                        PreviewThumbnail = SkinImageProcessor.CreateProcedural3DBadgePreview(preset)
                    });
                }
            }

            string? builtInDir = ResolveBuiltInSkinsDir();
            if (!string.IsNullOrEmpty(builtInDir) && Directory.Exists(builtInDir))
            {
                foreach (LoadedSkin s in ScanDirectory(builtInDir, "内置精选", autoExtractZip: false, existingIds: seenIds))
                {
                    if (seenIds.Add(s.Id))
                    {
                        skins.Add(s);
                    }
                }
            }

            return skins
                .OrderBy(s => SourceRank(s.SourceLabel))
                .ThenBy(s => s.SourceLabel == "内置精选"
                    ? (FeaturedOrder.TryGetValue(s.Id.StartsWith("hd-", StringComparison.Ordinal) ? s.Id.Substring(3) : s.Id, out int rank) ? rank : 999)
                    : 0)
                .ThenByDescending(s => s.ModifiedAtUtc)
                .ToList();
        }

        private static int SourceRank(string sourceLabel)
        {
            return sourceLabel switch
            {
                "本地定制" => 0,
                "Codex 皮肤" => 1,
                "Studio 导出" => 2,
                "内置精选" => 3,
                _ => 9
            };
        }

        public static string ImportSkinFileOrArchive(string sourcePath)
        {
            EnsureLocalSkinsDir();
            if (Directory.Exists(sourcePath))
            {
                string manifestPath = Path.Combine(sourcePath, "pet.json");
                if (!File.Exists(manifestPath))
                {
                    throw new InvalidOperationException("Missing pet.json in skin directory.");
                }
                using JsonDocument doc = JsonDocument.Parse(File.ReadAllText(manifestPath, Encoding.UTF8));
                string safeId = SanitizeSkinId(StateStore.GetJsonString(doc.RootElement, "id"), "pack");
                string destDir = Path.Combine(LocalSkinsDir, safeId);
                if (Directory.Exists(destDir))
                {
                    Directory.Delete(destDir, recursive: true);
                }
                CopyDirectoryRecursive(sourcePath, destDir);
                return safeId;
            }

            if (!File.Exists(sourcePath))
            {
                throw new FileNotFoundException("Skin file not found.", sourcePath);
            }

            string ext = Path.GetExtension(sourcePath).ToLowerInvariant();
            if (ext == ".zip")
            {
                using ZipArchive archive = ZipFile.OpenRead(sourcePath);
                if (archive.Entries.Count == 0)
                {
                    throw new InvalidOperationException("Empty skin ZIP archive.");
                }
                foreach (ZipArchiveEntry entry in archive.Entries)
                {
                    string fullName = entry.FullName.Replace('\\', '/');
                    if (fullName.StartsWith("/", StringComparison.Ordinal) || fullName.Contains("..", StringComparison.Ordinal))
                    {
                        throw new InvalidOperationException($"Unsafe ZIP entry path: {entry.FullName}");
                    }
                }

                string tempRoot = Path.Combine(Path.GetTempPath(), $"petpet-import-{Guid.NewGuid():N}");
                Directory.CreateDirectory(tempRoot);
                try
                {
                    ZipFile.ExtractToDirectory(sourcePath, tempRoot, overwriteFiles: true);
                    string? manifestFolder = LocateManifestFolder(tempRoot);
                    if (manifestFolder == null)
                    {
                        throw new InvalidOperationException("Missing pet.json inside ZIP archive.");
                    }
                    using JsonDocument doc = JsonDocument.Parse(File.ReadAllText(Path.Combine(manifestFolder, "pet.json"), Encoding.UTF8));
                    string safeId = SanitizeSkinId(StateStore.GetJsonString(doc.RootElement, "id"), "zip");
                    string destDir = Path.Combine(LocalSkinsDir, safeId);
                    if (Directory.Exists(destDir))
                    {
                        Directory.Delete(destDir, recursive: true);
                    }
                    CopyDirectoryRecursive(manifestFolder, destDir);
                    return safeId;
                }
                finally
                {
                    try
                    {
                        Directory.Delete(tempRoot, recursive: true);
                    }
                    catch
                    {
                        // Ignore temp cleanup error.
                    }
                }
            }

            string[] supportedSingle = { ".png", ".jpg", ".jpeg", ".bmp", ".gif", ".obj" };
            if (supportedSingle.Contains(ext))
            {
                string baseId = SanitizeSkinId(Path.GetFileNameWithoutExtension(sourcePath), "img");
                string destPath = Path.Combine(LocalSkinsDir, $"{baseId}{ext}");
                if (!string.Equals(Path.GetFullPath(sourcePath), Path.GetFullPath(destPath), StringComparison.OrdinalIgnoreCase))
                {
                    File.Copy(sourcePath, destPath, overwrite: true);
                }
                if (ext == ".obj") return $"local-3d-{baseId}";
                if (ext == ".gif") return $"local-gif-{baseId}";
                return $"local-{baseId}";
            }

            throw new NotSupportedException($"Unsupported skin file extension: {ext}");
        }

        private static string? LocateManifestFolder(string root)
        {
            if (File.Exists(Path.Combine(root, "pet.json")))
            {
                return root;
            }
            foreach (string child in Directory.GetDirectories(root))
            {
                if (File.Exists(Path.Combine(child, "pet.json")))
                {
                    return child;
                }
            }
            return null;
        }

        private static void CopyDirectoryRecursive(string sourceDir, string destDir)
        {
            Directory.CreateDirectory(destDir);
            foreach (string file in Directory.GetFiles(sourceDir))
            {
                File.Copy(file, Path.Combine(destDir, Path.GetFileName(file)), overwrite: true);
            }
            foreach (string sub in Directory.GetDirectories(sourceDir))
            {
                CopyDirectoryRecursive(sub, Path.Combine(destDir, Path.GetFileName(sub)));
            }
        }

        private static List<LoadedSkin> ScanDirectory(
            string dirPath,
            string sourceLabel,
            bool autoExtractZip,
            HashSet<string>? existingIds = null)
        {
            List<LoadedSkin> list = new List<LoadedSkin>();
            if (!Directory.Exists(dirPath))
            {
                return list;
            }

            foreach (string subDir in Directory.GetDirectories(dirPath))
            {
                string folderName = Path.GetFileName(subDir);
                if (string.Equals(folderName, "schema", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }
                LoadedSkin? loaded = TryLoadFolderSkin(subDir, sourceLabel, existingIds);
                if (loaded != null)
                {
                    list.Add(loaded);
                }
            }

            foreach (string filePath in Directory.GetFiles(dirPath))
            {
                string ext = Path.GetExtension(filePath).ToLowerInvariant();
                string baseName = Path.GetFileNameWithoutExtension(filePath);
                DateTime modUtc = File.GetLastWriteTimeUtc(filePath);

                if (ext == ".zip" && autoExtractZip)
                {
                    try
                    {
                        string importedId = ImportSkinFileOrArchive(filePath);
                        File.Delete(filePath);
                        LoadedSkin? extracted = TryLoadFolderSkin(Path.Combine(dirPath, importedId), sourceLabel, existingIds);
                        if (extracted != null)
                        {
                            list.Add(extracted);
                        }
                    }
                    catch
                    {
                        // Ignore invalid drop-in ZIP.
                    }
                }
                else if (ext == ".gif")
                {
                    var gif = TryLoadGif(filePath);
                    if (gif.HasValue)
                    {
                        list.Add(new LoadedSkin
                        {
                            Id = $"local-gif-{SanitizeSkinId(baseName, "gif")}",
                            RawDisplayName = $"{baseName} (GIF)",
                            SourceLabel = sourceLabel,
                            Theme = "本地定制",
                            ModifiedAtUtc = modUtc,
                            Kind = SkinFormatKind.AnimatedGif,
                            GifFrames = gif.Value.Frames,
                            GifDurationsSec = gif.Value.Durations,
                            PreviewThumbnail = gif.Value.Frames[0],
                            CustomFolderPath = filePath
                        });
                    }
                }
                else if (ext == ".obj")
                {
                    list.Add(new LoadedSkin
                    {
                        Id = $"local-3d-{SanitizeSkinId(baseName, "obj")}",
                        RawDisplayName = $"{baseName} (3D)",
                        SourceLabel = sourceLabel,
                        Theme = "三维实验工坊",
                        ModifiedAtUtc = modUtc,
                        Kind = SkinFormatKind.ExternalObj3D,
                        ExternalModelPath = filePath,
                        PreviewThumbnail = SkinImageProcessor.CreateProcedural3DBadgePreview(Procedural3DPetPreset.VoxelCat3D),
                        CustomFolderPath = filePath
                    });
                }
                else if (ext == ".png" || ext == ".jpg" || ext == ".jpeg" || ext == ".bmp")
                {
                    BitmapSource? bmp = LoadBitmapFrozen(filePath);
                    if (bmp != null)
                    {
                        list.Add(new LoadedSkin
                        {
                            Id = $"local-{SanitizeSkinId(baseName, "img")}",
                            RawDisplayName = baseName,
                            SourceLabel = sourceLabel,
                            Theme = "本地定制",
                            ModifiedAtUtc = modUtc,
                            Kind = SkinFormatKind.SingleImage,
                            SingleBitmap = bmp,
                            PreviewThumbnail = bmp,
                            CustomFolderPath = filePath
                        });
                    }
                }
            }

            return list;
        }

        private static LoadedSkin? TryLoadFolderSkin(string folderPath, string sourceLabel, HashSet<string>? existingIds)
        {
            string manifestPath = Path.Combine(folderPath, "pet.json");
            if (!File.Exists(manifestPath))
            {
                return null;
            }
            try
            {
                using JsonDocument doc = JsonDocument.Parse(File.ReadAllText(manifestPath, Encoding.UTF8));
                JsonElement root = doc.RootElement;
                string id = StateStore.GetJsonString(root, "id");
                if (string.IsNullOrWhiteSpace(id))
                {
                    return null;
                }
                string displayName = StateStore.GetJsonString(root, "displayName");
                if (string.IsNullOrWhiteSpace(displayName))
                {
                    displayName = id;
                }
                if (existingIds != null && existingIds.Contains(id))
                {
                    id = $"hd-{id}";
                    displayName = $"{displayName} HD";
                }

                string? theme = StateStore.GetJsonString(root, "theme");
                if (string.IsNullOrWhiteSpace(theme))
                {
                    theme = sourceLabel == "本地定制" ? "本地定制" : null;
                }
                bool prefersPixel = string.Equals(StateStore.GetJsonString(root, "renderMode"), "pixel", StringComparison.OrdinalIgnoreCase);
                DateTime modUtc = File.GetLastWriteTimeUtc(manifestPath);

                string modelRel = StateStore.GetJsonString(root, "model");
                if (!string.IsNullOrWhiteSpace(modelRel))
                {
                    string modelPath = Path.Combine(folderPath, modelRel);
                    if (File.Exists(modelPath) && Path.GetExtension(modelPath).Equals(".obj", StringComparison.OrdinalIgnoreCase))
                    {
                        string prevRel = StateStore.GetJsonString(root, "previewImage");
                        BitmapSource? prev = !string.IsNullOrEmpty(prevRel)
                            ? LoadBitmapFrozen(Path.Combine(folderPath, prevRel))
                            : SkinImageProcessor.CreateProcedural3DBadgePreview(Procedural3DPetPreset.VoxelDragon3D);
                        return new LoadedSkin
                        {
                            Id = id,
                            RawDisplayName = displayName,
                            SourceLabel = sourceLabel,
                            Theme = theme ?? "三维实验工坊",
                            ModifiedAtUtc = modUtc,
                            Kind = SkinFormatKind.ExternalObj3D,
                            ExternalModelPath = modelPath,
                            PreviewThumbnail = prev,
                            CustomFolderPath = sourceLabel == "本地定制" ? folderPath : null
                        };
                    }
                }

                string sheetRel = StateStore.GetJsonString(root, "spritesheetPath");
                if (!string.IsNullOrWhiteSpace(sheetRel))
                {
                    string sheetPath = Path.Combine(folderPath, sheetRel);
                    BitmapSource? sheetBmp = LoadBitmapFrozen(sheetPath);
                    if (sheetBmp != null)
                    {
                        int declaredVer = 2;
                        if (root.TryGetProperty("spriteVersionNumber", out JsonElement vEl) && vEl.ValueKind == JsonValueKind.Number)
                        {
                            declaredVer = vEl.GetInt32();
                        }
                        int version = declaredVer >= 2 && sheetBmp.PixelHeight >= 11 * 32 ? 2 : 1;
                        BitmapSource[][] rows = SliceOpenPetsSheet(sheetBmp, version);
                        if (rows.Length > 0 && rows[0].Length > 0)
                        {
                            BitmapSource? preview = LoadBitmapFrozen(Path.Combine(folderPath, "preview.png"))
                                                    ?? LoadBitmapFrozen(Path.Combine(folderPath, "default.png"))
                                                    ?? rows[0][0];
                            return new LoadedSkin
                            {
                                Id = id,
                                RawDisplayName = displayName,
                                SourceLabel = sourceLabel,
                                Theme = theme,
                                ModifiedAtUtc = File.GetLastWriteTimeUtc(sheetPath),
                                Kind = SkinFormatKind.OpenPetsSheet,
                                OpenPetsVersion = version,
                                SheetRows = rows,
                                PrefersPixelCrisp = prefersPixel,
                                PreviewThumbnail = preview,
                                CustomFolderPath = sourceLabel == "本地定制" ? folderPath : null
                            };
                        }
                    }
                }

                if (root.TryGetProperty("states", out JsonElement statesObj) && statesObj.ValueKind == JsonValueKind.Object)
                {
                    string defRel = StateStore.GetJsonString(statesObj, "default");
                    if (!string.IsNullOrWhiteSpace(defRel))
                    {
                        BitmapSource? defImg = LoadBitmapFrozen(Path.Combine(folderPath, defRel));
                        if (defImg != null)
                        {
                            BitmapSource runImg = LoadOptionalSlot(folderPath, statesObj, "running") ?? defImg;
                            BitmapSource waitImg = LoadOptionalSlot(folderPath, statesObj, "waiting") ?? defImg;
                            BitmapSource doneImg = LoadOptionalSlot(folderPath, statesObj, "done") ?? defImg;
                            BitmapSource failImg = LoadOptionalSlot(folderPath, statesObj, "failed") ?? defImg;

                            var map = new Dictionary<PetVisualState, BitmapSource>
                            {
                                [PetVisualState.Idle] = defImg,
                                [PetVisualState.Waving] = doneImg,
                                [PetVisualState.Jumping] = doneImg,
                                [PetVisualState.Running] = runImg,
                                [PetVisualState.RunningRight] = runImg,
                                [PetVisualState.RunningLeft] = runImg,
                                [PetVisualState.Review] = runImg,
                                [PetVisualState.Waiting] = waitImg,
                                [PetVisualState.Failed] = failImg
                            };

                            BitmapSource? preview = LoadBitmapFrozen(Path.Combine(folderPath, "preview.png")) ?? defImg;
                            return new LoadedSkin
                            {
                                Id = id,
                                RawDisplayName = displayName,
                                SourceLabel = sourceLabel,
                                Theme = theme,
                                ModifiedAtUtc = modUtc,
                                Kind = SkinFormatKind.SimpleMultiState,
                                StateFrames = map,
                                PrefersPixelCrisp = prefersPixel,
                                PreviewThumbnail = preview,
                                CustomFolderPath = sourceLabel == "本地定制" ? folderPath : null
                            };
                        }
                    }
                }
            }
            catch
            {
                // Ignore corrupt skin manifest.
            }
            return null;
        }

        private static BitmapSource? LoadOptionalSlot(string folderPath, JsonElement statesObj, string slot)
        {
            string rel = StateStore.GetJsonString(statesObj, slot);
            return string.IsNullOrWhiteSpace(rel) ? null : LoadBitmapFrozen(Path.Combine(folderPath, rel));
        }

        public static BitmapSource[][] SliceOpenPetsSheet(BitmapSource sheet, int version)
        {
            int totalRows = version >= 2 ? 11 : 9;
            int cellW = sheet.PixelWidth >= 8 * CellWidth ? CellWidth : Math.Max(1, sheet.PixelWidth / 8);
            int cellH = sheet.PixelHeight >= totalRows * CellHeight ? CellHeight : Math.Max(1, sheet.PixelHeight / totalRows);

            List<BitmapSource[]> rows = new List<BitmapSource[]>(totalRows);
            for (int r = 0; r < totalRows; r++)
            {
                int frameCount = r < RowFrameCounts.Length ? RowFrameCounts[r] : 6;
                List<BitmapSource> rowCells = new List<BitmapSource>(frameCount);
                int y = r * cellH;
                if (y + cellH > sheet.PixelHeight)
                {
                    break;
                }
                for (int c = 0; c < frameCount; c++)
                {
                    int x = c * cellW;
                    if (x + cellW > sheet.PixelWidth)
                    {
                        break;
                    }
                    CroppedBitmap cropped = new CroppedBitmap(sheet, new Int32Rect(x, y, cellW, cellH));
                    cropped.Freeze();
                    rowCells.Add(cropped);
                }
                if (rowCells.Count > 0)
                {
                    rows.Add(rowCells.ToArray());
                }
            }
            return rows.ToArray();
        }

        public static BitmapSource? LoadBitmapFrozen(string path)
        {
            if (!File.Exists(path))
            {
                return null;
            }
            try
            {
                byte[] bytes = File.ReadAllBytes(path);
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

        private static (BitmapSource[] Frames, double[] Durations)? TryLoadGif(string path)
        {
            try
            {
                byte[] bytes = File.ReadAllBytes(path);
                using MemoryStream ms = new MemoryStream(bytes);
                GifBitmapDecoder decoder = new GifBitmapDecoder(ms, BitmapCreateOptions.PreservePixelFormat, BitmapCacheOption.OnLoad);
                if (decoder.Frames.Count == 0)
                {
                    return null;
                }
                BitmapSource[] frames = new BitmapSource[decoder.Frames.Count];
                double[] durations = new double[decoder.Frames.Count];
                for (int i = 0; i < decoder.Frames.Count; i++)
                {
                    BitmapFrame frame = decoder.Frames[i];
                    WriteableBitmap wb = new WriteableBitmap(frame);
                    wb.Freeze();
                    frames[i] = wb;
                    durations[i] = 0.1;
                    if (frame.Metadata is BitmapMetadata meta && meta.ContainsQuery("/grctlext/Delay"))
                    {
                        if (meta.GetQuery("/grctlext/Delay") is ushort delayCs && delayCs > 1)
                        {
                            durations[i] = Math.Clamp(delayCs / 100.0, 0.03, 1.5);
                        }
                    }
                }
                return (frames, durations);
            }
            catch
            {
                return null;
            }
        }
    }
}
