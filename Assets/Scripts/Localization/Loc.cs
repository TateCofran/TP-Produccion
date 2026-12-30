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
/// is seen at once everywhere. The Spanish texts are in Resources/Localization/es.txt. "{key:SwitchRealm}" is the key the player chose.
/// </summary>
public sealed class Loc : ITextPreprocessor
{
    public enum Language { English, Spanish }

    public const string PrefKey = "Options_Language";
    private const int CacheLimit = 2000;

    /// <summary>Text with parts that change: "Wave {0}".</summary>
    private sealed class Template
    {
        public string start, result;
        public Regex regex;
        public int weight;
    }

    private static readonly Loc Instance = new();
    private static readonly Regex Tag = new("<[^<>]+>", RegexOptions.CultureInvariant);
    private static readonly Regex Slot = new(@"\{(\d)\}", RegexOptions.CultureInvariant);
    private static readonly Regex KeyToken = new(@"\{key:(\w+)\}", RegexOptions.CultureInvariant);

    private static readonly Dictionary<string, string> cache = new();
    private static readonly List<TMP_Text> late = new();
    private static Dictionary<string, string> exact;
    private static List<Template> templates;
    private static Language current;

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
            Refresh();
        }
    }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void Init()
    {
        bool spanish = Application.systemLanguage == SystemLanguage.Spanish;
        current = (Language)PlayerPrefs.GetInt(PrefKey, (int)(spanish ? Language.Spanish : Language.English));
        cache.Clear();
        late.Clear();
        Missing.Clear();
        exact = null;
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
        cache.Clear();
        SceneManager.sceneLoaded -= HandleScene;
        TMPro_EventManager.TEXT_CHANGED_EVENT.Remove(HandleDrawn);
        Canvas.preWillRenderCanvases -= RedrawLate;
    }
#endif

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
        if (drawn is not TMP_Text text || text.textPreprocessor != null) return;
        Attach(text);
        if (Get(text.text) != text.text) late.Add(text);
    }

    private static void RedrawLate()
    {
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
        if (exact == null) Load();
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
            if (match.Success) return Slot.Replace(t.result, m => Translate(match.Groups["p" + m.Groups[1].Value].Value, depth + 1));
        }

        if (Tag.IsMatch(text)) return BetweenTags(text, depth + 1);
#if UNITY_EDITOR
        Missing.Add(text);
#endif
        return text;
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

    private static void Load()
    {
        exact = new Dictionary<string, string>();
        templates = new List<Template>();
        var file = Resources.Load<TextAsset>("Localization/es");
        if (file == null)
        {
            Debug.LogWarning("[Loc] Resources/Localization/es.txt is missing: the game stays in English");
            return;
        }
        foreach (string raw in file.text.Split('\n'))
        {
            string line = raw.TrimEnd('\r').Replace("\\n", "\n");
            int cut = line.IndexOf(" => ", StringComparison.Ordinal);
            if (cut < 0 || line[0] == '#') continue;
            string english = line.Substring(0, cut), spanish = line.Substring(cut + 4);
            if (Slot.IsMatch(english)) templates.Add(Parse(english, spanish));
            else exact[english] = spanish;
        }
        // "+{0} damage vs stunned" goes before "{0} x{1}". With the same weight, the order of the file decides (List.Sort would mix them)
        templates = templates.OrderByDescending(t => t.weight).ToList();
    }

    private static Template Parse(string english, string spanish)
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
            result = spanish,
            regex = new Regex(pattern.ToString(), RegexOptions.CultureInvariant),
            weight = Slot.Replace(english, string.Empty).Length
        };
    }
}
