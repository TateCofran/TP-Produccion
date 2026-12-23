using System.Collections;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

/// <summary>Result of the run: realm XP, what was unlocked, the numbers of the run and the buttons.</summary>
[DisallowMultipleComponent]
public class ResultProgressionUI : MonoBehaviour
{
    [Header("Layout")]
    [SerializeField] private int sortingOrder = 50;

    [Header("Animation (unscaled)")]
    [SerializeField, Min(0.1f)] private float fillDuration = 1.5f;
    [SerializeField, Min(0f)] private float flashDuration = 0.35f;

    [Header("Audio")]
    [SerializeField] private AudioClip levelUpClip;
    [SerializeField, Range(0f, 1f)] private float volume = 0.6f;

    private RectTransform root, extras;

    private class RealmBar
    {
        public RectTransform holder;
        public UiCubes fill;
        public TextMeshProUGUI level, text;
    }
    private AudioSource source;

    public int LevelUpsPlayed { get; private set; }
    public int CardsShown { get; private set; }
    public bool Finished { get; private set; }

    private void Start()
    {
        source = gameObject.AddComponent<AudioSource>();
        source.playOnAwake = false;
        if (levelUpClip == null) levelUpClip = RewardClaimFX.BuildTone(988f);

        var canvasGo = new GameObject("ProgressionResultCanvas", typeof(RectTransform));
        canvasGo.transform.SetParent(transform, false);
        var canvas = canvasGo.AddComponent<Canvas>();
        canvas.renderMode = RenderMode.ScreenSpaceOverlay;
        canvas.sortingOrder = sortingOrder;
        var scaler = canvasGo.AddComponent<CanvasScaler>();
        scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
        scaler.referenceResolution = new Vector2(1920f, 1080f);
        scaler.matchWidthOrHeight = 0.5f;
        canvasGo.AddComponent<GraphicRaycaster>();

        var back = UiKit.Fill(canvasGo.transform, "Back");
        UiKit.Image(back, new Color32(0x14, 0x13, 0x1d, 255), true);

        root = UiKit.Sized(back, "Result", new Vector2(1080f, 0f));
        UiKit.Slab(root, "Slab", true);
        var column = UiKit.Column(root, 15f, 40, 36, true);
        column.padding.bottom = 45;

        var gm = GameManager.Instance;
        bool won = gm != null && gm.PlayerHasWon;
        UiKit.Title(root, "Title", won ? "Victory" : "The core has fallen", 72f, TextAlignmentOptions.Center, won ? UiKit.Gold : new Color32(0xff, 0x7f, 0x81, 255));
        UiKit.Text(root, "Wave", $"Wave {RunStats.WaveReached} of {Mathf.Max(1, RunStats.MaxWaves)}", 24f, TextAlignmentOptions.Center, UiKit.Ink2);
        Gap(8f);

        var result = ProgressionStore.LastRun;
        RealmBar mortal = null, shadow = null;
        if (result != null)
        {
            var bars = UiKit.Fill(root, "Realms");
            UiKit.Row(bars, 27f, TextAnchor.UpperLeft);
            mortal = BuildBar(bars, true);
            shadow = BuildBar(bars, false);
        }
        extras = UiKit.Fill(root, "Extras");
        UiKit.Column(extras, 12f, 0, 9);
        Gap(4f);

        var facts = UiKit.Fill(root, "Facts");
        UiKit.Row(facts, 4.5f);
        int seconds = gm != null ? Mathf.FloorToInt(gm.timePlayed) : 0;
        BuildFact(facts, "Time", $"{seconds / 60:00}:{seconds % 60:00}");
        BuildFact(facts, "Enemies killed", (gm != null ? gm.totalEnemiesKilled : 0).ToString());
        BuildFact(facts, "Waves cleared", (gm != null ? gm.wavesCompleted : 0).ToString());
        var best = UiKit.Fill(root, "Best");
        UiKit.Row(best, 4.5f);
        BuildBest(best, "Best turret", RunStats.TurretMvp);
        BuildBest(best, "Best tile", RunStats.TileMvp);
        Gap(8f);

        var actions = UiKit.Fill(root, "Actions");
        UiKit.Row(actions, 14f);
        AddAction(actions, "Retry", true, () => GameManager.Instance?.OnPlayAgainButton());
        AddAction(actions, "Main menu", false, () => GameManager.Instance?.OnMainMenuButton());

        if (result != null) StartCoroutine(Animate(result, mortal, shadow));
        else Finished = true;
    }

    private void Gap(float height) => UiKit.Size(UiKit.Fill(root, "Gap"), -1f, height);

    private static void BuildFact(RectTransform row, string label, string value)
    {
        var cell = UiKit.Fill(row, label);
        UiKit.Box(cell, UiKit.Well);
        UiKit.Column(cell, 0f, 21, 15);
        UiKit.Size(cell, 0f, -1f, 1f);
        UiKit.Text(cell, "Label", label, 20f, TextAlignmentOptions.Left, UiKit.Ink2);
        UiKit.Title(cell, "Value", value, 46f, TextAlignmentOptions.Left, UiKit.Ink);
    }

    private static void BuildBest(RectTransform row, string label, RunStats.Entry entry)
    {
        var cell = UiKit.Fill(row, label);
        UiKit.Box(cell, UiKit.Well);
        UiKit.Row(cell, 15f, TextAnchor.MiddleLeft, 21, 10);
        UiKit.Size(cell, 0f, 96f, 1f);
        var art = UiKit.Fill(cell, "Art");
        UiKit.Size(art, 84f, 76f);
        if (entry != null) UiKit.Icon(art, "Icon", entry.tile, entry.turret, false);
        string text = entry == null
            ? $"{label}\n<color=#{ColorUtility.ToHtmlStringRGB(UiKit.Ink)}>No damage dealt</color>"
            : $"{label}\n<b><size=125%><color=#{ColorUtility.ToHtmlStringRGB(UiKit.Ink)}>{entry.displayName}</color></size></b>\n{entry.damage:0} damage, {entry.kills} kills, Lv {entry.maxLevel}";
        UiKit.Size(UiKit.Text(cell, "Text", text, 19f, TextAlignmentOptions.Left, UiKit.Ink2), 0f, -1f, 1f);
    }

    private static void AddAction(RectTransform row, string label, bool primary, System.Action onClick)
    {
        var button = UiKit.Button(row, label, label, new Vector2(400f, 72f), onClick, primary);
        UiKit.Size(button, 0f, 72f, 1f);
    }

    private static RealmBar BuildBar(RectTransform row, bool normal)
    {
        var bar = new RealmBar { holder = UiKit.Fill(row, normal ? "Mortal" : "Shadow") };
        UiKit.Column(bar.holder, 9f);
        UiKit.Size(bar.holder, 0f, -1f, 1f);
        var head = UiKit.Fill(bar.holder, "Head");
        UiKit.Row(head, 12f);
        UiKit.Essence(head, normal, 27f);
        UiKit.Size(UiKit.Text(head, "Realm", normal ? WorldNames.Mortal : WorldNames.Shadow, 23f, TextAlignmentOptions.Left, normal ? UiKit.NormalColor : UiKit.OtherColor, true), -1f, -1f, 1f);
        bar.level = UiKit.Text(head, "Level", "Lv 1", 23f, TextAlignmentOptions.Right, UiKit.Ink, true);
        var area = UiKit.Fill(bar.holder, "Bar");
        UiKit.Size(area, -1f, 27f);
        bar.fill = UiKit.Bar(area, normal ? "CubeMortal" : "CubeShadow");
        bar.text = UiKit.Text(bar.holder, "Xp", string.Empty, 20f, TextAlignmentOptions.Left, UiKit.Ink2);
        return bar;
    }

    private IEnumerator Animate(RunProgressResult result, RealmBar mortal, RealmBar shadow)
    {
        int lastNormalLevel = ProgressionStore.LevelForXp(result.normalXpBefore, out _, out _);
        int lastOtherLevel = ProgressionStore.LevelForXp(result.otherXpBefore, out _, out _);

        float t = 0f;
        while (true)
        {
            t += Time.unscaledDeltaTime;
            float k = Mathf.Clamp01(t / fillDuration);
            float eased = 1f - (1f - k) * (1f - k);

            lastNormalLevel = Step(result.normalXpBefore, result.normalXpAfter, eased, result.blueGained, mortal, lastNormalLevel);
            lastOtherLevel = Step(result.otherXpBefore, result.otherXpAfter, eased, result.redGained, shadow, lastOtherLevel);

            if (k >= 1f) break;
            yield return null;
        }

        BuildRunNotes(result);
        BuildUnlockCards(result);
        Finished = true;
    }

    public string NotesText { get; private set; }

    private void BuildRunNotes(RunProgressResult result)
    {
        var lines = new System.Collections.Generic.List<string>();
        foreach (var m in result.milestones)
            if (m != null) lines.Add($"{m.label}  +{m.xp} XP");
        if (result.collapseLevel > 0) lines.Add($"Collapse {result.collapseLevel}");
        if (result.collapseUnlocked > 0) lines.Add($"Collapse {result.collapseUnlocked} unlocked");
        if (lines.Count == 0) return;

        NotesText = string.Join("\n", lines);
        UiKit.Text(extras, "RunNotes", NotesText, 20f, TextAlignmentOptions.Center, UiKit.Gold, true);
    }

    private int Step(int before, int after, float eased, int gained, RealmBar bar, int lastLevel)
    {
        int xp = Mathf.RoundToInt(Mathf.Lerp(before, after, eased));
        int level = ProgressionStore.LevelForXp(xp, out int into, out int needed);
        bar.fill.Set(needed > 0 ? (float)into / needed : 1f);
        bar.level.text = $"Lv {level}";
        bar.text.text = needed > 0 ? $"+{gained} XP, {into} / {needed}" : $"+{gained} XP, max level";
        if (level > lastLevel)
        {
            LevelUpsPlayed += level - lastLevel;
            StartCoroutine(Flash(bar.holder));
            if (source != null && levelUpClip != null) source.PlayOneShot(levelUpClip, volume);
        }
        return level;
    }

    private IEnumerator Flash(RectTransform holder)
    {
        float alpha = 0.8f * FeedbackSettings.Current.FlashMultiplier;
        var flash = UiKit.Fill(holder, "Flash");
        flash.gameObject.AddComponent<LayoutElement>().ignoreLayout = true;
        var img = UiKit.Image(flash, new Color(1f, 1f, 1f, alpha));
        float t = 0f;
        while (t < flashDuration)
        {
            t += Time.unscaledDeltaTime;
            img.color = new Color(1f, 1f, 1f, alpha * (1f - t / flashDuration));
            yield return null;
        }
        Destroy(flash.gameObject);
    }

    private void BuildUnlockCards(RunProgressResult result)
    {
        if (result.unlocked.Count == 0) return;
        var area = UiKit.Fill(extras, "Unlocks");
        // The first victory unlocks a lot at once
        int count = result.unlocked.Count;
        int columns = count > 16 ? 10 : count > 6 ? 8 : 6;
        var grid = area.gameObject.AddComponent<GridLayoutGroup>();
        grid.spacing = new Vector2(6f, 6f);
        grid.childAlignment = TextAnchor.MiddleCenter;
        grid.constraint = GridLayoutGroup.Constraint.FixedColumnCount;
        grid.constraintCount = columns;
        grid.cellSize = new Vector2(994f / columns - 6f, count > 6 ? 124f : 172f);
        foreach (var item in result.unlocked)
        {
            var card = UiKit.Fill(area, "Unlock");
            UiKit.Slab(card, item.IsLegendary ? "BlockGold" : "Block");
            var iconArea = UiKit.Rect(card, "IconArea", new Vector2(0.12f, 0.5f), new Vector2(0.88f, 0.92f), Vector2.zero, Vector2.zero);
            if (item.kind == UnlockedItem.Kind.Modifier)
            {
                var glyph = UiKit.Glyph(iconArea, "Core", GameHud.ColorOf(item.modifier.category), count > 6 ? 42f : 60f);
                if (item.modifier.icon != null) glyph.sprite = item.modifier.icon;
            }
            else UiKit.Icon(iconArea, "Icon", item.tile, item.turret, false);
            var name = UiKit.Text(card, "Name", $"{item.DisplayName}\n<size=80%><color=#{ColorUtility.ToHtmlStringRGB(UiKit.Ink2)}>{item.Caption}", 18f, TextAlignmentOptions.Center, item.IsLegendary ? UiKit.Gold : UiKit.Ink, true);
            name.rectTransform.anchorMax = new Vector2(1f, 0.5f);
            name.margin = new Vector4(6f, 0f, 6f, 12f);
            name.enableAutoSizing = true;
            name.fontSizeMin = 12f;
            name.fontSizeMax = 18f;
            CardsShown++;
        }
    }
}
