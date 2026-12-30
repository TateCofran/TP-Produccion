using System.Collections;
using System.Collections.Generic;
using System.Linq;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

/// <summary>
/// Result of the run, in one fixed screen: how far it got, the run on the left, what it gave on the right and the buttons.
/// Icons carry the meaning and the names show on hover.
/// </summary>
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

    private const float Width = 1620f, Height = 960f, RewardsWidth = 900f;

    private RectTransform root, notes, unlocks;

    private class RealmBar
    {
        public RectTransform holder;
        public UiCubes fill;
        public TextMeshProUGUI level, gained, text;
        public RectTransform next;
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

        root = UiKit.Sized(back, "Result", new Vector2(Width, Height));
        UiKit.Slab(root, "Slab", true);
        UiKit.Column(root, 18f, 42, 30).padding.bottom = 42;

        var gm = GameManager.Instance;
        bool won = gm != null && gm.PlayerHasWon;
        UiKit.Title(root, "Title", won ? "Victory" : "The core has fallen", 72f, TextAlignmentOptions.Center, won ? UiKit.Gold : new Color32(0xff, 0x7f, 0x81, 255));
        BuildRoad(won);

        var body = UiKit.Fill(root, "Body");
        UiKit.Row(body, 30f, TextAnchor.UpperLeft).childForceExpandHeight = true;
        UiKit.Size(body, -1f, -1f).flexibleHeight = 1f;
        var run = UiKit.Fill(body, "Run");
        UiKit.Column(run, 9f);
        UiKit.Size(run, 0f, -1f, 1f);
        Heading(run, "Your run");
        BuildRun(run, gm, won);

        var result = ProgressionStore.LastRun;
        RealmBar mortal = null, shadow = null;
        if (result != null)
        {
            var rewards = UiKit.Fill(body, "Rewards");
            UiKit.Column(rewards, 9f);
            UiKit.Size(rewards, RewardsWidth, -1f, 0f); // without the 0 it takes the share of its children
            Heading(rewards, "Rewards");
            var bars = UiKit.Fill(rewards, "Realms");
            UiKit.Row(bars, 9f, TextAnchor.UpperLeft);
            mortal = BuildBar(bars, true);
            shadow = BuildBar(bars, false);
            notes = UiKit.Fill(rewards, "Notes");
            UiKit.Row(notes, 6f).childAlignment = TextAnchor.MiddleLeft;
            UiKit.Size(notes, -1f, 42f);
            unlocks = UiKit.Fill(rewards, "Unlocks");
            UiKit.Column(unlocks, 9f);
            UiKit.Size(unlocks, -1f, -1f).flexibleHeight = 1f;
        }

        var actions = UiKit.Fill(root, "Actions");
        UiKit.Row(actions, 14f);
        AddAction(actions, "Retry", true, () => GameManager.Instance?.OnPlayAgainButton());
        AddAction(actions, "Main menu", false, () => GameManager.Instance?.OnMainMenuButton());

        Canvas.ForceUpdateCanvases(); // the bars take their size from the layout
        if (result != null) StartCoroutine(Animate(result, mortal, shadow));
        else Finished = true;
    }

    private static void Heading(RectTransform into, string text) => UiKit.Title(into, "Heading", text, 34f, TextAlignmentOptions.Left, UiKit.Ink2);

    /// <summary>The waves as a road: it fills up to where the run ended, with a skull on each boss that lights up when it was cleared.</summary>
    private void BuildRoad(bool won)
    {
        int max = Mathf.Max(1, RunStats.MaxWaves), reached = Mathf.Clamp(RunStats.WaveReached, 0, max);
        int cleared = won ? max : reached - 1;
        var road = UiKit.Fill(root, "Road");
        UiKit.Row(road, 21f);
        UiKit.Size(road, -1f, 72f);
        var count = UiKit.Title(road, "Wave", $"Wave {reached}<size=65%><color=#{ColorUtility.ToHtmlStringRGB(UiKit.Ink2)}> / {max}", 46f, TextAlignmentOptions.Left, UiKit.Ink);
        count.textWrappingMode = TextWrappingModes.NoWrap;
        UiKit.Size(count, 210f, -1f);

        var area = UiKit.Fill(road, "Area");
        UiKit.Size(area, 0f, 72f, 1f);
        var line = UiKit.Rect(area, "Line", Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, 24f));
        UiKit.Bar(line, won ? "CubeGold" : "CubeThreat").Set((float)(won ? max : reached) / max);
        for (int wave = WaveManager.WavesPerZone; wave < max + WaveManager.WavesPerZone; wave += WaveManager.WavesPerZone)
        {
            bool last = wave >= max;
            int at = Mathf.Min(wave, max);
            bool done = at <= cleared;
            var spot = UiKit.Rect(area, "Boss" + at, new Vector2((float)at / max, 1f), new Vector2((float)at / max, 1f), Vector2.zero, Vector2.zero);
            spot.sizeDelta = new Vector2(39f, 39f);
            // The last two are one wave apart
            spot.anchoredPosition = new Vector2(last ? -18f : max - at < 3 ? -66f : 0f, -19.5f);
            var glyph = UiKit.Image(spot, done ? UiKit.Gold : new Color32(0x4a, 0x47, 0x60, 255), true);
            glyph.sprite = UiKit.Sprite(last ? "Crown" : "Skull");
            glyph.preserveAspect = true;
            var tip = spot.gameObject.AddComponent<TooltipArea>();
            tip.head = last ? "Final battle" : $"Boss, wave {at}";
            tip.text = done ? "Defeated" : "Not defeated";
        }
    }

    private static void BuildRun(RectTransform into, GameManager gm, bool won)
    {
        int seconds = gm != null ? Mathf.FloorToInt(gm.timePlayed) : 0;
        var facts = UiKit.Fill(into, "Facts");
        UiKit.Row(facts, 9f);
        BuildFact(facts, "Clock", "Time", $"{seconds / 60:00}:{seconds % 60:00}");
        BuildFact(facts, "Skull", "Enemies killed", (gm != null ? gm.totalEnemiesKilled : 0).ToString());
        if (!won) BuildThreat(into, RunStats.WorstThreat);
        BuildBest(into, "Best turret", RunStats.TurretMvp);
        BuildBest(into, "Best tile", RunStats.TileMvp);
    }

    /// <summary>Why the core fell: who damaged it the most and, if it is immune in one realm, how many arrived that way.</summary>
    private static void BuildThreat(RectTransform into, RunStats.CoreThreat threat)
    {
        if (threat == null) return;
        var red = new Color32(0xff, 0x7f, 0x81, 255);
        var cell = UiKit.Fill(into, "Threat");
        UiKit.Box(cell, UiKit.Well);
        UiKit.Row(cell, 18f, TextAnchor.MiddleLeft, 18, 8);
        UiKit.Size(cell, -1f, 120f);
        bool hasIcon = threat.enemy.icon != null;
        var face = UiKit.Glyph(cell, "Skull", hasIcon ? Color.white : red, 84f);
        if (hasIcon) face.sprite = threat.enemy.icon;

        var text = UiKit.Fill(cell, "Text");
        UiKit.Column(text, 2f);
        UiKit.Size(text, 0f, -1f, 1f);
        UiKit.Text(text, "Label", "Most damage to the core", 19f, TextAlignmentOptions.Left, red, true);
        var line = UiKit.Fill(text, "Line");
        UiKit.Row(line, 8f);
        UiKit.Title(line, "Name", threat.enemy.enemyName, 32f, TextAlignmentOptions.Left, UiKit.Ink).textWrappingMode = TextWrappingModes.NoWrap;
        PieceFacts.Chip(line, "Core", UiKit.Ink2, $"-{threat.damage}");
        PieceFacts.Chip(line, "Skull", UiKit.Ink2, $"x{threat.arrived}");
        if (threat.enemy.vulnerableIn == WorldAffinity.Neutral) return;
        string realm = $"Only takes damage in the {WorldNames.For(threat.enemy.vulnerableIn)}";
        UiKit.Text(text, "Realm", threat.immune > 0 ? $"{realm}\nArrived while immune: {threat.immune}" : realm, 18f, TextAlignmentOptions.Left, UiKit.Ink2);
    }

    private static void BuildFact(RectTransform row, string glyph, string label, string value)
    {
        var cell = UiKit.Fill(row, label);
        UiKit.Box(cell, UiKit.Well, true);
        UiKit.Row(cell, 15f, TextAnchor.MiddleCenter, 15, 12);
        UiKit.Size(cell, 0f, 84f, 1f);
        UiKit.Glyph(cell, glyph, UiKit.Ink2, 42f);
        UiKit.Title(cell, "Value", value, 46f, TextAlignmentOptions.Left, UiKit.Ink).textWrappingMode = TextWrappingModes.NoWrap;
        cell.gameObject.AddComponent<TooltipArea>().text = label;
    }

    private static void BuildBest(RectTransform into, string label, RunStats.Entry entry)
    {
        var cell = UiKit.Fill(into, label);
        UiKit.Box(cell, UiKit.Well);
        UiKit.Row(cell, 18f, TextAnchor.MiddleLeft, 18, 12);
        UiKit.Size(cell, -1f, 159f);
        var art = UiKit.Fill(cell, "Art");
        UiKit.Size(art, 132f, 126f);
        if (entry != null) UiKit.Icon(art, "Icon", entry.tile, entry.turret, false);

        var text = UiKit.Fill(cell, "Text");
        UiKit.Column(text, 3f);
        UiKit.Size(text, 0f, -1f, 1f);
        var head = UiKit.Fill(text, "Head");
        UiKit.Row(head, 7f);
        UiKit.Glyph(head, "Crown", UiKit.Gold, 22f);
        UiKit.Text(head, "Label", label, 19f, TextAlignmentOptions.Left, UiKit.Gold, true);
        UiKit.Title(text, "Name", entry != null ? entry.displayName : "No damage dealt", 38f, TextAlignmentOptions.Left, entry != null ? UiKit.Ink : UiKit.Ink2);
        if (entry == null) return;
        var stats = UiKit.Fill(text, "Stats");
        UiKit.Row(stats, 6f);
        PieceFacts.Chip(stats, "Sword", UiKit.Ink2, Short(entry.damage));
        PieceFacts.Chip(stats, "Skull", UiKit.Ink2, entry.kills.ToString());
        PieceFacts.Chip(stats, null, UiKit.Ink2, $"Lv {entry.maxLevel}");
    }

    /// <summary>12345 reads 12.3k.</summary>
    public static string Short(float number)
    {
        var plain = System.Globalization.CultureInfo.InvariantCulture;
        return number >= 999950f ? (number / 1000000f).ToString("0.#", plain) + "M" : number >= 10000f ? (number / 1000f).ToString("0.#", plain) + "k" : number.ToString("0", plain);
    }

    private static void AddAction(RectTransform row, string label, bool primary, System.Action onClick)
    {
        var button = UiKit.Button(row, label, label, new Vector2(400f, 72f), onClick, primary);
        UiKit.Size(button, 0f, 72f, 1f);
    }

    private static RealmBar BuildBar(RectTransform row, bool normal)
    {
        var tone = normal ? UiKit.NormalColor : UiKit.OtherColor;
        var bar = new RealmBar { holder = UiKit.Fill(row, normal ? "Mortal" : "Shadow") };
        UiKit.Box(bar.holder, UiKit.Well);
        UiKit.Column(bar.holder, 6f, 15, 12);
        UiKit.Size(bar.holder, 0f, -1f, 1f);
        var head = UiKit.Fill(bar.holder, "Head");
        UiKit.Row(head, 12f);
        UiKit.Essence(head, normal, 36f);
        bar.level = UiKit.Title(head, "Level", "Lv 1", 42f, TextAlignmentOptions.Left, UiKit.Ink);
        UiKit.Size(bar.level, -1f, -1f, 1f);
        bar.gained = UiKit.Title(head, "Gained", string.Empty, 34f, TextAlignmentOptions.Right, tone);
        bar.gained.textWrappingMode = TextWrappingModes.NoWrap;
        var area = UiKit.Fill(bar.holder, "Bar");
        UiKit.Size(area, -1f, 27f);
        bar.fill = UiKit.Bar(area, normal ? "CubeMortal" : "CubeShadow");
        bar.next = UiKit.Fill(bar.holder, "Next");
        UiKit.Row(bar.next, 6f);
        UiKit.Size(bar.next, -1f, 48f);
        bar.text = UiKit.Text(bar.next, "Xp", string.Empty, 20f, TextAlignmentOptions.Left, UiKit.Ink2);
        UiKit.Size(bar.text, -1f, -1f, 1f);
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

        BuildNext(mortal, true, lastNormalLevel);
        BuildNext(shadow, false, lastOtherLevel);
        BuildNotes(result);
        BuildUnlocks(result);
        Finished = true;
    }

    /// <summary>Beside the XP that is left, what the next level opens.</summary>
    private static void BuildNext(RealmBar bar, bool normal, int level)
    {
        var table = ProgressionStore.Table;
        if (table == null) return;
        var items = new List<UnlockedItem>();
        ProgressionStore.AppendUnlocks(items, table.GetLevel(normal, level + 1), normal);
        if (items.Count == 0) return;
        UiKit.Glyph(bar.next, "Lock", UiKit.Ink2, 22f);
        for (int i = 0; i < items.Count && i < 4; i++) BuildPiece(bar.next, items[i], 48f);
    }

    /// <summary>First victories over a boss and the Collapse, as gold plates.</summary>
    private void BuildNotes(RunProgressResult result)
    {
        // With more than three there is only room for the numbers
        bool names = result.milestones.Count <= 2;
        foreach (var m in result.milestones)
        {
            if (m == null) continue;
            string who = m.label.Replace("First time: ", string.Empty).Replace(" defeated", string.Empty);
            Note(who == "Victory" ? "Crown" : "Skull", names ? $"{who}  +{m.xp}" : $"+{m.xp}", m.label, $"+{m.xp} XP in both realms");
        }
        if (result.collapseUnlocked > 0) Note("Fire", names ? $"Collapse {result.collapseUnlocked}" : result.collapseUnlocked.ToString(), $"Collapse {result.collapseUnlocked} unlocked", "A harder run, in the Collection");
        else if (result.collapseLevel > 0) Note("Fire", $"Collapse {result.collapseLevel}", null, "Difficulty of this run");
        if (notes.childCount == 0) notes.gameObject.SetActive(false);
    }

    private void Note(string glyph, string text, string head, string tip)
    {
        var chip = PieceFacts.Chip(notes, glyph, UiKit.Gold, text);
        chip.GetComponent<Image>().raycastTarget = true;
        chip.GetComponentInChildren<TMP_Text>().color = UiKit.Gold;
        var area = chip.gameObject.AddComponent<TooltipArea>();
        area.head = head;
        area.text = tip;
    }

    private int Step(int before, int after, float eased, int gained, RealmBar bar, int lastLevel)
    {
        int xp = Mathf.RoundToInt(Mathf.Lerp(before, after, eased));
        int level = ProgressionStore.LevelForXp(xp, out int into, out int needed);
        bar.fill.Set(needed > 0 ? (float)into / needed : 1f);
        bar.level.text = $"Lv {level}";
        // The milestones give XP too
        bar.gained.text = $"+{(after > before ? after - before : gained)} XP";
        bar.text.text = needed > into ? $"{needed - into} XP to Lv {level + 1}" : "Max level";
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

    /// <summary>Everything new, as icons in the same order: tiles, turrets and runes. They get smaller so all of them fit.</summary>
    private void BuildUnlocks(RunProgressResult result)
    {
        var items = result.unlocked.OrderBy(i => i.kind).ToList();
        var head = UiKit.Fill(unlocks, "Head");
        UiKit.Row(head, 9f);
        if (items.Count == 0)
        {
            UiKit.Text(head, "None", "No unlocks this time", 22f, TextAlignmentOptions.Left, UiKit.Ink2);
            return;
        }
        var title = UiKit.Title(head, "Title", $"{items.Count} new", 34f, TextAlignmentOptions.Left, UiKit.Gold);
        title.textWrappingMode = TextWrappingModes.NoWrap;
        UiKit.Size(UiKit.Fill(head, "Space"), 0f, 1f, 1f);
        foreach (var (kind, glyph) in new[] { (UnlockedItem.Kind.Tile, "Tile"), (UnlockedItem.Kind.Turret, "Turret"), (UnlockedItem.Kind.Modifier, "Core") })
        {
            int count = items.Count(i => i.kind == kind);
            if (count == 0) continue;
            UiKit.Glyph(head, glyph, UiKit.Ink2, 27f);
            UiKit.Title(head, "Count", count.ToString(), 30f, TextAlignmentOptions.Left, UiKit.Ink).margin = new Vector4(0f, 0f, 12f, 0f);
        }

        var area = UiKit.Fill(unlocks, "Grid");
        UiKit.Size(area, -1f, -1f).flexibleHeight = 1f;
        Canvas.ForceUpdateCanvases();
        const float gap = 6f;
        float size = CellSize(items.Count, area.rect.size, gap);
        var grid = area.gameObject.AddComponent<GridLayoutGroup>();
        grid.spacing = new Vector2(gap, gap);
        grid.cellSize = new Vector2(size, size);
        foreach (var item in items)
        {
            BuildPiece(area, item, size);
            CardsShown++;
        }
    }

    /// <summary>Biggest square, up to 105, with which count of them fit in the area.</summary>
    public static float CellSize(int count, Vector2 area, float gap)
    {
        for (float size = 105f; size > 36f; size -= 3f)
            if (Mathf.Floor((area.x + gap) / (size + gap)) * Mathf.Floor((area.y + gap) / (size + gap)) >= count) return size;
        return 36f;
    }

    /// <summary>Icon of a tile, a turret or a rune. The mouse over it says what it does.</summary>
    private static void BuildPiece(RectTransform into, UnlockedItem item, float size)
    {
        var card = UiKit.Fill(into, item.DisplayName);
        UiKit.Size(card, size, size);
        UiKit.Slab(card, item.IsLegendary ? "BlockGold" : "Block", true);
        var inner = UiKit.Rect(card, "IconArea", new Vector2(0.1f, 0.16f), new Vector2(0.9f, 0.92f), Vector2.zero, Vector2.zero);
        if (item.kind == UnlockedItem.Kind.Modifier)
        {
            var glyph = UiKit.Glyph(inner, "Core", GameHud.ColorOf(item.modifier.category), size * 0.55f);
            if (item.modifier.icon != null) glyph.sprite = item.modifier.icon;
        }
        else UiKit.Icon(inner, "Icon", item.tile, item.turret, false);
        UiMotion.Add(card);

        if (item.kind == UnlockedItem.Kind.Modifier)
        {
            var tip = card.gameObject.AddComponent<TooltipArea>();
            tip.head = item.DisplayName;
            tip.text = item.modifier.description;
            return;
        }
        var hover = card.gameObject.AddComponent<HoverArea>();
        hover.onEnter = () => OptionTooltip.Show(rows =>
        {
            if (item.tile != null) PieceFacts.Build(rows, item.tile, null);
            else PieceFacts.Build(rows, item.turret, null);
        }, card, item.DisplayName);
        hover.onExit = OptionTooltip.HideTooltip;
    }
}
