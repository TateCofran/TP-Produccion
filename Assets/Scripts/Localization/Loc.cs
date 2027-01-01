using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using TMPro;
using UnityEngine;
using UnityEngine.SceneManagement;

/// <summary>
/// The game writes its texts in English and they are translated when TextMeshPro draws them, so a change of language or of keys
/// is seen at once everywhere. Each language has its texts in Resources/Localization. "{key:SwitchRealm}" is the key the player chose.
/// </summary>
public sealed class Loc : ITextPreprocessor
{
    /// <summary>Saved as a number: the new ones go at the end.</summary>
    public enum Language { English, Spanish, German, Portuguese, French, Chinese, Russian, Korean, Japanese }

    private sealed class Info
    {
        /// <summary>Written in its own language.</summary>
        public string name;
        /// <summary>Name of its file in Resources/Localization.</summary>
        public string file;
        public SystemLanguage[] system;
        /// <summary>Windows fonts with its letters, for when there is no font of the game: Resources/Localization/Font_(file).</summary>
        public string[] windowsFonts = Array.Empty<string>();
    }

    // Same order as the enum
    private static readonly Info[] Infos =
    {
        new() { name = "English", system = new[] { SystemLanguage.English } },
        new() { name = "Español", file = "es", system = new[] { SystemLanguage.Spanish } },
        new() { name = "Deutsch", file = "de", system = new[] { SystemLanguage.German } },
        new() { name = "Português (Brasil)", file = "pt", system = new[] { SystemLanguage.Portuguese } },
        new() { name = "Français", file = "fr", system = new[] { SystemLanguage.French } },
        new() { name = "简体中文", file = "zh", system = new[] { SystemLanguage.Chinese, SystemLanguage.ChineseSimplified }, windowsFonts = new[] { "Microsoft YaHei", "SimHei" } },
        new() { name = "Русский", file = "ru", system = new[] { SystemLanguage.Russian }, windowsFonts = new[] { "Segoe UI", "Arial" } },
        new() { name = "한국어", file = "ko", system = new[] { SystemLanguage.Korean }, windowsFonts = new[] { "Malgun Gothic" } },
        new() { name = "日本語", file = "ja", system = new[] { SystemLanguage.Japanese }, windowsFonts = new[] { "Yu Gothic", "Meiryo", "MS Gothic" } },
    };

    public static readonly Language[] All = (Language[])Enum.GetValues(typeof(Language));
    public static string NameOf(Language language) => Infos[(int)language].name;
    public static string FileOf(Language language) => Infos[(int)language].file;

    public const string PrefKey = "Options_Language";
    private const int CacheLimit = 2000;
    /// <summary>A translation that doesn't fit gets smaller, down to this part of its size.</summary>
    private const float SmallestFit = 0.6f;

    /// <summary>Text with parts that change: "Wave {0}".</summary>
    private sealed class Template
    {
        public string start, result;
        public Regex regex;
        public int weight;
    }

    private static readonly Loc Instance = new();
    private static readonly Regex Tag = new("<[^<>]+>", RegexOptions.CultureInvariant);
    private static readonly Regex Slot = new(@"\{(\d)(?::([^}]*))?\}", RegexOptions.CultureInvariant);
    private static readonly Regex KeyToken = new(@"\{key:(\w+)\}", RegexOptions.CultureInvariant);

    private static readonly Dictionary<string, string> cache = new();
    private static readonly List<TMP_Text> late = new();
    private static readonly List<TMP_Text> toFit = new();
    private static readonly Dictionary<TMP_Text, float> fitted = new();
    private static readonly HashSet<TMP_Text> longInEnglish = new();
    private static Dictionary<string, string> exact;
    private static List<Template> templates;
    private static Language current, loaded;
    private static TMP_FontAsset letters;
    private static bool ownLetters, measuring;

    /// <summary>Texts without a translation that were shown. Only filled in the Editor.</summary>
    public static readonly HashSet<string> Missing = new();

    public static Language Current
    {
        get => current;
        set
        {
            PlayerPrefs.SetInt(PrefKey, (int)value);
            PlayerPrefs.Save();
            if (current == value) return;
            current = value;
            UseLetters();
            Refresh();
        }
    }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void Init()
    {
        int saved = PlayerPrefs.GetInt(PrefKey, Mathf.Max(0, Array.FindIndex(Infos, i => i.system.Contains(Application.systemLanguage))));
        current = saved >= 0 && saved < Infos.Length ? (Language)saved : Language.English;
        cache.Clear();
        late.Clear();
        ForgetFits();
        Missing.Clear();
        exact = null;
        UseLetters();
        SceneManager.sceneLoaded -= HandleScene;
        SceneManager.sceneLoaded += HandleScene;
        TMPro_EventManager.TEXT_CHANGED_EVENT.Remove(HandleDrawn);
        TMPro_EventManager.TEXT_CHANGED_EVENT.Add(HandleDrawn);
        Canvas.preWillRenderCanvases -= RedrawLate;
        Canvas.preWillRenderCanvases += RedrawLate;
#if UNITY_EDITOR
        // Without a domain reload the static state would reach the Edit Mode
        Application.quitting -= Restore;
        Application.quitting += Restore;
#endif
    }

#if UNITY_EDITOR
    private static void Restore()
    {
        current = Language.English;
        UseLetters();
        ForgetFits();
        cache.Clear();
        SceneManager.sceneLoaded -= HandleScene;
        TMPro_EventManager.TEXT_CHANGED_EVENT.Remove(HandleDrawn);
        Canvas.preWillRenderCanvases -= RedrawLate;
    }
#endif

    /// <summary>The fonts of the interface only have Latin letters: the others come from a font that is added while that language is used.</summary>
    private static void UseLetters()
    {
        if (letters != null)
        {
            TMP_Settings.fallbackFontAssets?.Remove(letters);
            // TextMeshPro remembers in each font the letters it borrowed, and the same sign is drawn differently in Chinese and in Japanese
            foreach (var font in Resources.FindObjectsOfTypeAll<TMP_FontAsset>())
                if (font != letters && font.atlasPopulationMode == AtlasPopulationMode.Static) font.ReadFontAssetDefinition();
            if (ownLetters) UnityEngine.Object.Destroy(letters);
            letters = null;
        }
        letters = LettersOf(current, out ownLetters);
        if (letters == null) return;
        TMP_Settings.fallbackFontAssets ??= new List<TMP_FontAsset>();
        TMP_Settings.fallbackFontAssets.Insert(0, letters);
    }

    /// <summary>Font with the letters the interface lacks. Null if that language doesn't need it.</summary>
    public static TMP_FontAsset LettersOf(Language language, out bool created)
    {
        created = false;
        var info = Infos[(int)language];
        if (info.windowsFonts.Length == 0) return null;
        var font = Resources.Load<TMP_FontAsset>("Localization/Font_" + info.file);
        if (font != null) return font;
        foreach (string name in info.windowsFonts)
        {
            font = TMP_FontAsset.CreateFontAsset(name, "Regular", 60);
            if (font == null) continue;
            font.name = "Letters " + name;
            font.hideFlags = HideFlags.DontSave;
            font.isMultiAtlasTexturesEnabled = true;
            created = true;
            return font;
        }
        Debug.LogWarning("[Loc] No font has the letters of " + info.name);
        return null;
    }

    private static void HandleScene(Scene scene, LoadSceneMode mode)
    {
        foreach (var root in scene.GetRootGameObjects()) Attach(root);
    }

    /// <summary>For texts that come in a prefab. The ones of the scene and of UiKit are already attached.</summary>
    public static void Attach(GameObject root)
    {
        foreach (var text in root.GetComponentsInChildren<TMP_Text>(true)) Attach(text);
    }

    public static void Attach(TMP_Text text) => text.textPreprocessor = Instance;

    // Safety net for a text nobody attached: it is drawn again in the next frame
    private static void HandleDrawn(UnityEngine.Object drawn)
    {
        if (measuring || drawn is not TMP_Text text) return;
        if (text.textPreprocessor != null)
        {
            if (current != Language.English && text is TextMeshProUGUI && !text.enableAutoSizing && !longInEnglish.Contains(text) && Overflows(text)) toFit.Add(text);
            return;
        }
        Attach(text);
        if (Get(text.text) != text.text) late.Add(text);
    }

    /// <summary>It is bigger than its place, or a word was cut to go on in the next line.</summary>
    private static bool Overflows(TMP_Text text)
    {
        var place = text.rectTransform.rect;
        var margin = text.margin;
        float width = place.width - margin.x - margin.z, height = place.height - margin.y - margin.w;
        var info = text.textInfo;
        if (width < 4f || height < 4f || info == null || info.characterCount == 0) return false;
        if (text.overflowMode == TextOverflowModes.Ellipsis && info.characterInfo[info.characterCount - 1].character == '\u2026') return true;
        float tall = 0f;
        for (int i = 0; i < info.lineCount; i++)
        {
            var line = info.lineInfo[i];
            tall += line.lineHeight;
            if (line.lineExtents.max.x - line.lineExtents.min.x > width + 2f) return true;
            if (i == 0 || line.firstCharacterIndex < 1) continue;
            char before = info.characterInfo[line.firstCharacterIndex - 1].character, after = info.characterInfo[line.firstCharacterIndex].character;
            if (char.IsLetter(before) && char.IsLetter(after) && before < '\u1100') return true;
        }
        return tall > height * 1.06f + 2f;
    }

    private static void FitLate()
    {
        if (toFit.Count == 0) return;
        foreach (var text in toFit)
        {
            if (text == null || text.enableAutoSizing) continue;
            // A place that is also small for the English text was made to be passed
            measuring = true;
            text.textPreprocessor = null;
            text.ForceMeshUpdate();
            measuring = false;
            bool always = Overflows(text);
            text.textPreprocessor = Instance;
            if (always) longInEnglish.Add(text);
            else
            {
                fitted[text] = text.fontSize;
                text.fontSizeMax = text.fontSize;
                text.fontSizeMin = text.fontSize * SmallestFit;
                text.enableAutoSizing = true;
            }
            Redraw(text);
        }
        toFit.Clear();
    }

    private static void ForgetFits()
    {
        foreach (var (text, size) in fitted)
        {
            if (text == null) continue;
            text.enableAutoSizing = false;
            text.fontSize = size;
        }
        fitted.Clear();
        toFit.Clear();
        longInEnglish.Clear();
    }

    private static void RedrawLate()
    {
        FitLate();
        if (late.Count == 0) return;
        foreach (var text in late)
            if (text != null) Redraw(text);
        late.Clear();
    }

    private static void Redraw(TMP_Text text)
    {
        text.havePropertiesChanged = true;
        text.SetAllDirty();
    }

    /// <summary>Draws every text again. The hidden ones do it when they are shown.</summary>
    public static void Refresh()
    {
        cache.Clear();
        ForgetFits();
        foreach (var text in UnityEngine.Object.FindObjectsByType<TMP_Text>(FindObjectsInactive.Include, FindObjectsSortMode.None)) Redraw(text);
    }

    public string PreprocessText(string text) => Get(text);

    /// <summary>What the player reads for a text of the game.</summary>
    public static string Get(string text)
    {
        if (string.IsNullOrEmpty(text) || !HasWords(text)) return text;
        if (current == Language.English && text.IndexOf("{key:", StringComparison.Ordinal) < 0) return text;
        if (cache.TryGetValue(text, out var ready)) return ready;

        string result = Translate(text, current);
        result = KeyToken.Replace(result, m => Enum.TryParse<GameKey>(m.Groups[1].Value, out var key) ? Translate(GameKeys.Label(key), current) : m.Value);
        // Timers and counters never stop making new texts
        if (cache.Count >= CacheLimit) cache.Clear();
        cache[text] = result;
        return result;
    }

    public static string Translate(string text, Language language)
    {
        if (language == Language.English) return text;
        if (exact == null || loaded != language) Load(language);
        return Translate(text, 0);
    }

    private static string Translate(string text, int depth)
    {
        if (!HasWords(text) || depth > 6) return text;
        if (exact.TryGetValue(text, out var found)) return found;

        if (text.IndexOf('\n') >= 0)
        {
            var lines = text.Split('\n');
            for (int i = 0; i < lines.Length; i++) lines[i] = Translate(lines[i], depth + 1);
            return string.Join("\n", lines);
        }

        string core = text.Trim();
        if (core.Length != text.Length)
        {
            int start = text.IndexOf(core, StringComparison.Ordinal);
            return text.Substring(0, start) + Translate(core, depth + 1) + text.Substring(start + core.Length);
        }

        foreach (var t in templates)
        {
            if (!text.StartsWith(t.start, StringComparison.Ordinal)) continue;
            var match = t.regex.Match(text);
            if (match.Success) return Slot.Replace(t.result, m => Fill(m, match.Groups["p" + m.Groups[1].Value].Value, depth + 1));
        }

        if (Tag.IsMatch(text)) return BetweenTags(text, depth + 1);
#if UNITY_EDITOR
        Missing.Add(text);
#endif
        return text;
    }

    private static string Fill(Match slot, string value, int depth) =>
        slot.Groups[2].Success ? WordFor(value, slot.Groups[2].Value.Split('|')) : Translate(value, depth);

    /// <summary>The word that goes with a number. Two forms: one and the rest. Three, as in Russian: 1 враг, 2 врага, 5 врагов.</summary>
    private static string WordFor(string number, string[] forms)
    {
        if (!int.TryParse(Tag.Replace(number, string.Empty), out int n)) return forms[^1];
        n = Math.Abs(n);
        if (forms.Length < 3) return forms[n == 1 ? 0 : forms.Length - 1];
        if (n % 10 == 1 && n % 100 != 11) return forms[0];
        return n % 10 is >= 2 and <= 4 && (n % 100 < 12 || n % 100 > 14) ? forms[1] : forms[2];
    }

    private static string BetweenTags(string text, int depth)
    {
        var sb = new StringBuilder();
        int from = 0;
        foreach (Match tag in Tag.Matches(text))
        {
            sb.Append(Translate(text.Substring(from, tag.Index - from), depth)).Append(tag.Value);
            from = tag.Index + tag.Length;
        }
        return sb.Append(Translate(text.Substring(from), depth)).ToString();
    }

    private static bool HasWords(string text)
    {
        foreach (char c in text)
            if (char.IsLetter(c)) return true;
        return false;
    }

    private static void Load(Language language)
    {
        loaded = language;
        exact = new Dictionary<string, string>();
        templates = new List<Template>();
        var file = Resources.Load<TextAsset>("Localization/" + FileOf(language));
        if (file == null)
        {
            Debug.LogWarning("[Loc] Resources/Localization/" + FileOf(language) + ".txt is missing: the game stays in English");
            return;
        }
        foreach (string raw in file.text.Split('\n'))
        {
            string line = raw.TrimEnd('\r').Replace("\\n", "\n");
            int cut = line.IndexOf(" => ", StringComparison.Ordinal);
            if (cut < 0 || line[0] == '#') continue;
            string english = line.Substring(0, cut), translated = line.Substring(cut + 4);
            if (Slot.IsMatch(english)) templates.Add(Parse(english, translated));
            else exact[english] = translated;
        }
        // "+{0} damage vs stunned" goes before "{0} x{1}". With the same weight, the order of the file decides (List.Sort would mix them)
        templates = templates.OrderByDescending(t => t.weight).ToList();
    }

    private static Template Parse(string english, string translated)
    {
        var pattern = new StringBuilder("^");
        int from = 0;
        foreach (Match slot in Slot.Matches(english))
        {
            pattern.Append(Regex.Escape(english.Substring(from, slot.Index - from))).Append("(?<p").Append(slot.Groups[1].Value).Append(">.+?)");
            from = slot.Index + slot.Length;
        }
        pattern.Append(Regex.Escape(english.Substring(from))).Append('$');
        return new Template
        {
            start = english.Substring(0, Slot.Match(english).Index),
            result = translated,
            regex = new Regex(pattern.ToString(), RegexOptions.CultureInvariant),
            weight = Slot.Replace(english, string.Empty).Length
        };
    }
}
