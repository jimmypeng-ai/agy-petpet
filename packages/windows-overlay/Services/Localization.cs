using System;
using System.Collections.Generic;
using System.Globalization;

namespace PetPetOverlay.Services
{
    public enum PetLocale
    {
        ZhCn,
        En,
        Ja
    }

    public static class Localization
    {
        private static string _languageSetting = "system";
        private static PetLocale _activeLocale = ResolveLocale("system");

        public static event Action? LanguageChanged;

        public static string LanguageSetting => _languageSetting;

        public static PetLocale ActiveLocale => _activeLocale;

        public static string ActiveLocaleCode => _activeLocale switch
        {
            PetLocale.ZhCn => "zh-CN",
            PetLocale.Ja => "ja",
            _ => "en"
        };

        public static string NormalizeLanguageSetting(string? raw)
        {
            if (string.IsNullOrWhiteSpace(raw))
            {
                return "system";
            }
            string trimmed = raw.Trim();
            if (string.Equals(trimmed, "system", StringComparison.OrdinalIgnoreCase))
            {
                return "system";
            }
            if (trimmed.StartsWith("zh", StringComparison.OrdinalIgnoreCase))
            {
                return "zh-CN";
            }
            if (trimmed.StartsWith("ja", StringComparison.OrdinalIgnoreCase))
            {
                return "ja";
            }
            if (trimmed.StartsWith("en", StringComparison.OrdinalIgnoreCase))
            {
                return "en";
            }
            return "system";
        }

        public static PetLocale ResolveLocale(string? settingOrCulture)
        {
            string candidate = string.IsNullOrWhiteSpace(settingOrCulture) ||
                               string.Equals(settingOrCulture.Trim(), "system", StringComparison.OrdinalIgnoreCase)
                ? CultureInfo.CurrentUICulture.Name
                : settingOrCulture.Trim();

            if (candidate.StartsWith("zh", StringComparison.OrdinalIgnoreCase))
            {
                return PetLocale.ZhCn;
            }
            if (candidate.StartsWith("ja", StringComparison.OrdinalIgnoreCase))
            {
                return PetLocale.Ja;
            }
            return PetLocale.En;
        }

        public static void SetLanguage(string? setting)
        {
            string normalized = NormalizeLanguageSetting(setting);
            PetLocale nextLocale = ResolveLocale(normalized);
            bool changed = !string.Equals(_languageSetting, normalized, StringComparison.Ordinal) ||
                           _activeLocale != nextLocale;
            _languageSetting = normalized;
            _activeLocale = nextLocale;
            if (changed)
            {
                LanguageChanged?.Invoke();
            }
        }

        public static string Tr(string zhCn, string en, string ja)
        {
            return _activeLocale switch
            {
                PetLocale.ZhCn => zhCn,
                PetLocale.Ja => ja,
                _ => en
            };
        }

        public static string TranslateTheme(string? rawTheme)
        {
            if (string.IsNullOrWhiteSpace(rawTheme))
            {
                return Tr("本地定制", "Custom", "カスタム");
            }
            return rawTheme switch
            {
                "全部" => Tr("全部", "All", "すべて"),
                "原生真 3D 精选" => Tr("原生真 3D 精选", "Native True 3D", "ネイティブ真3D"),
                "元素像素幻兽" => Tr("元素像素幻兽", "Elemental Pixel", "属性ピクセル幻獣"),
                "治愈绘本插画" => Tr("治愈绘本插画", "Storybook Gouache", "絵本イラスト"),
                "潮玩盲盒 3D" => Tr("潮玩盲盒 3D", "Designer Vinyl 2.5D", "デザイナートイ"),
                "赛博极客搭子" => Tr("赛博极客搭子", "Cyber Geek Buddies", "サイバーギーク"),
                "元气甜品拟人" => Tr("元气甜品拟人", "Sweet Cafe Mascots", "スイーツマスコット"),
                "二次元奇幻宠" => Tr("二次元奇幻宠", "Anime Familiars", "ファンタジー使い魔"),
                "国潮东方瑞兽" => Tr("国潮东方瑞兽", "Eastern Mythic", "オリエンタル瑞獣"),
                "复古街机像素" => Tr("复古街机像素", "Retro Arcade Pixel", "レトロアーケード"),
                "毛毡针织治愈" => Tr("毛毡针织治愈", "Felt & Amigurumi", "羊毛フェルト＆編みぐるみ"),
                "三维实验工坊" => Tr("三维实验工坊", "3D Model Workshop", "3Dモデル工房"),
                "本地定制" => Tr("本地定制", "Local Custom", "ローカルカスタム"),
                _ => rawTheme
            };
        }

        public static string TranslateSourceLabel(string? rawSource)
        {
            return rawSource switch
            {
                "本地定制" => Tr("本地定制", "Local Custom", "ローカルカスタム"),
                "Codex 皮肤" => Tr("Codex 皮肤", "Codex Skin", "Codexスキン"),
                "Studio 导出" => Tr("Studio 导出", "Studio Export", "Studio書き出し"),
                "内置精选" => Tr("内置精选", "Built-in", "内蔵コレクション"),
                _ => rawSource ?? string.Empty
            };
        }

        public static string Translate3DPresetName(string id)
        {
            return id switch
            {
                "clay-slime-3d" => Tr("3D 软陶云朵史莱姆", "3D Clay Cloud Slime", "3D クレイ雲スライム"),
                "voxel-shiba-3d" => Tr("3D 体素极客柴犬", "3D Voxel Geek Shiba", "3D ボクセル柴犬"),
                "clay-capy-3d" => Tr("3D 软陶佛系水豚", "3D Clay Yuzu Capybara", "3D クレイゆずカピバラ"),
                "voxel-cat-3d" => Tr("3D 体素终端黑猫", "3D Voxel Terminal Cat", "3D ボクセル黒猫"),
                "clay-bunny-3d" => Tr("3D 软陶糯米团兔", "3D Clay Mochi Bunny", "3D クレイもちうさぎ"),
                "voxel-dragon-3d" => Tr("3D 体素翡翠幼龙", "3D Voxel Jade Dragon", "3D ボクセル翡翠ドラゴン"),
                _ => id
            };
        }

        public static string LanguageOptionLabel(string setting)
        {
            return setting switch
            {
                "system" => Tr("跟随系统 (System)", "System Default", "システム設定に従う"),
                "zh-CN" => "简体中文",
                "en" => "English",
                "ja" => "日本語",
                _ => setting
            };
        }

        public static IReadOnlyList<(string Command, string Description)> GetSlashCommands()
        {
            return new List<(string, string)>
            {
                ("/plan", Tr("先规划再执行", "Plan step-by-step before execution", "実行前に段階的な計画を作成")),
                ("/boost", Tr("深度推理分析", "Deep reasoning and analysis", "深い推論と分析")),
                ("/browser", Tr("浏览器操作与核验", "Browser automation and verification", "ブラウザ操作と検証")),
                ("/goal", Tr("持久目标自动推进", "Autonomous execution until goal completes", "目標達成まで自律実行")),
                ("/grill-me", Tr("先追问对齐方案", "Interactive alignment interview", "対話形式で要件をすり合わせ")),
                ("/schedule", Tr("定时或延迟任务", "Schedule recurring or delayed tasks", "定期・遅延タスクの予約")),
                ("/teamwork", Tr("多代理并行协作", "Multi-agent parallel collaboration", "マルチエージェント並列作業"))
            };
        }

        public static string StudioUrl(int port = 19823)
        {
            return $"http://127.0.0.1:{port}/studio?lang={Uri.EscapeDataString(ActiveLocaleCode)}";
        }
    }
}
