using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;

// Everything the player reads has a text in every language, and the keys can be changed without losing any.
public class LocalizationTests
{
    private static string Es(string text) => Loc.Translate(text, Loc.Language.Spanish);

    private static readonly Loc.Language[] Languages = Loc.All.Where(l => l != Loc.Language.English).ToArray();

    private static string FileText(Loc.Language language) => Resources.Load<TextAsset>("Localization/" + Loc.FileOf(language)).text;

    private static IEnumerable<T> All<T>() where T : ScriptableObject =>
        AssetDatabase.FindAssets("t:" + typeof(T).Name).Select(g => AssetDatabase.LoadAssetAtPath<T>(AssetDatabase.GUIDToAssetPath(g))).Where(a => a != null);

    /// <summary>Texts of the list that fall back to English.</summary>
    private static string Untranslated(IEnumerable<string> texts)
    {
        var all = texts.Where(t => !string.IsNullOrEmpty(t)).ToArray();
        string found = "";
        foreach (var language in Languages)
        {
            Loc.Missing.Clear();
            foreach (string text in all) Loc.Translate(text, language);
            foreach (string text in Loc.Missing) found += language + ": " + text + "\n";
        }
        Loc.Missing.Clear();
        return found;
    }

    [Test]
    public void Content_IsTranslated()
    {
        var texts = new List<string>();
        foreach (var e in All<EnemyData>()) texts.AddRange(new[] { e.enemyName, e.abilityDescription });
        foreach (var m in All<ModifierSO>()) texts.AddRange(new[] { m.displayName, m.description, m.HeroLabel, m.HeroMore, m.HeroCost });
        foreach (var t in All<TurretDataSO>()) texts.Add(t.displayName);
        foreach (var t in All<TileLayout>()) texts.Add(t.DisplayName);
        Assert.IsEmpty(Untranslated(texts));
    }

    [Test]
    public void Tips_AreTranslated() =>
        Assert.IsEmpty(Untranslated(((FirstTimeTips.Tip[])Enum.GetValues(typeof(FirstTimeTips.Tip))).SelectMany(t => new[] { FirstTimeTips.TextOf(t).title, FirstTimeTips.TextOf(t).text })));

    [Test]
    public void Tutorial_IsTranslated()
    {
        var go = new GameObject("Tutorial");
        try
        {
            var build = typeof(TutorialManager).GetMethod("BuildSteps", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);
            var steps = (TutorialStep[])build.Invoke(go.AddComponent<TutorialManager>(), null);
            Assert.IsEmpty(Untranslated(steps.SelectMany(s => new[] { s.title, s.text, s.goal, s.button })));
        }
        finally
        {
            UnityEngine.Object.DestroyImmediate(go);
        }
    }

    [TestCase("Wave 7", "Oleada 7")]
    [TestCase("Lv 3 (1/4)", "Nv 3 (1/4)")]
    [TestCase("Straight DPS", "Recta de daño")]
    [TestCase("Damage and Slow and Stun", "Daño y Lentitud y Aturdimiento")]
    [TestCase("+15% to +30% fire rate", "+15% a +30% de cadencia")]
    [TestCase("+20% damage vs stunned", "+20% de daño a aturdidos")]
    [TestCase("First time: Goblin King defeated", "Primera vez: Rey Goblin derrotado")]
    [TestCase("Goblin x10\nNo special ability", "Goblin x10\nSin habilidad especial")]
    [TestCase("<b><color=#D19A21>Health:</color></b> <color=white>12</color>", "<b><color=#D19A21>Vida:</color></b> <color=white>12</color>")]
    [TestCase("120", "120")]
    [TestCase("Only takes damage in the Mortal Realm\nArrived while immune: 7", "Solo recibe daño en el Reino Mortal\nLlegaron siendo inmunes: 7")]
    [TestCase("Only takes damage in the Shadow Realm", "Solo recibe daño en el Reino de las Sombras")]
    [TestCase("Your last run closed before it ended.\nYou keep the essences you earned: 24 Mortal and 3 Shadow.", "Tu última partida se cerró antes de terminar.\nTe quedás con tus esencias: 24 de Mortal y 3 de Sombras.")]
    public void Parts_AreTranslated(string english, string spanish) => Assert.AreEqual(spanish, Es(english));

    [TestCase(1, "1 враг")]
    [TestCase(3, "3 врага")]
    [TestCase(5, "5 врагов")]
    [TestCase(12, "12 врагов")]
    [TestCase(21, "21 враг")]
    [TestCase(112, "112 врагов")]
    public void Russian_PicksTheWordForTheNumber(int count, string russian) =>
        Assert.AreEqual(russian, Loc.Translate($"{count} enemies", Loc.Language.Russian));

    /// <summary>English texts of a file, with their translation.</summary>
    private static Dictionary<string, string> Lines(Loc.Language language)
    {
        var lines = new Dictionary<string, string>();
        foreach (string raw in FileText(language).Split('\n'))
        {
            string line = raw.TrimEnd('\r');
            int cut = line.IndexOf(" => ", StringComparison.Ordinal);
            if (cut > 0 && line[0] != '#') lines[line.Substring(0, cut)] = line.Substring(cut + 4);
        }
        return lines;
    }

    [TestCaseSource(nameof(Languages))]
    public void File_HasTheSameTextsAsSpanish(Loc.Language language) =>
        CollectionAssert.AreEquivalent(Lines(Loc.Language.Spanish).Keys, Lines(language).Keys);

    [TestCaseSource(nameof(Languages))]
    public void File_KeepsTheChangingPartsAndTheKeys(Loc.Language language)
    {
        var part = new Regex(@"\{(key:)?\w+\}|<[^<>]+>");
        string[] Parts(string s) => part.Matches(s).Cast<Match>().Select(m => m.Value).OrderBy(v => v).ToArray();
        foreach (var line in Lines(language)) CollectionAssert.AreEqual(Parts(line.Key), Parts(line.Value), line.Key);
    }

    [TestCaseSource(nameof(Languages))]
    public void Fonts_HaveTheLetters(Loc.Language language)
    {
        var used = (string.Concat(Lines(language).Values) + Loc.NameOf(language)).Where(c => c > 127 && c != '→' && c != '\u00a0').Distinct().ToArray();
        var extra = Loc.LettersOf(language, out bool created);
        try
        {
            Assert.IsFalse(created, "No Font_" + Loc.FileOf(language) + " in the game: Tools > Shadow Realms > Rebuild letter fonts");
            foreach (var font in new[] { UiKit.Font, UiKit.TitleFont })
            {
                string lacks = new(used.Where(c => !font.HasCharacter(c)).ToArray());
                if (extra != null && lacks.Length > 0)
                {
                    extra.TryAddCharacters(lacks);
                    lacks = new string(lacks.Where(c => !extra.HasCharacter(c)).ToArray());
                }
                Assert.IsTrue(string.IsNullOrEmpty(lacks), font.name + ": " + lacks);
            }
        }
        finally
        {
            if (created) UnityEngine.Object.DestroyImmediate(extra);
        }
    }

    [Test]
    public void Keys_AreSwappedAndRestored()
    {
        var before = GameKeys.All.ToDictionary(k => k, GameKeys.CodeOf);
        var saved = GameKeys.All.Where(k => PlayerPrefs.HasKey("Key_" + k)).ToArray();
        try
        {
            GameKeys.Reset();
            Assert.AreEqual(GameKeys.Result.Reserved, GameKeys.Set(GameKey.SwitchRealm, KeyCode.Escape));
            Assert.AreEqual(GameKeys.Result.Changed, GameKeys.Set(GameKey.SwitchRealm, KeyCode.Space));
            Assert.AreEqual(GameKeys.Result.Swapped, GameKeys.Set(GameKey.SwitchRealm, KeyCode.V));
            Assert.AreEqual(KeyCode.Space, GameKeys.CodeOf(GameKey.SeeBoard));
            Assert.AreEqual(GameKeys.All.Count, GameKeys.All.Select(GameKeys.CodeOf).Distinct().Count());
            Assert.AreEqual("Press V", Loc.Get("Press {key:SwitchRealm}"));
            GameKeys.Reset();
            Assert.AreEqual(KeyCode.J, GameKeys.CodeOf(GameKey.SwitchRealm));
        }
        finally
        {
            foreach (var key in saved) PlayerPrefs.SetInt("Key_" + key, (int)before[key]);
            PlayerPrefs.Save();
            typeof(GameKeys).GetMethod("Forget", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static).Invoke(null, null);
        }
    }

    [Test]
    public void EveryQuality_ExistsInTheProject()
    {
        foreach (string name in DisplayOptions.Qualities) CollectionAssert.Contains(QualitySettings.names, name);
    }
}
