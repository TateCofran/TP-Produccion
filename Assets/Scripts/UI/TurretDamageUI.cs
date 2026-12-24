using System.Collections.Generic;
using System.Linq;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

/// <summary>
/// How much each turret type is dealing in this zone. The belts of the machine show the active realm at a glance,
/// and the panel ranks both realms.
/// </summary>
[DisallowMultipleComponent]
public class TurretDamageUI : MonoBehaviour
{
    private const float Refresh = 0.2f;

    [Tooltip("0 = Mortal side, 1 = Shadow side.")]
    [SerializeField] private RectTransform[] belts;
    [SerializeField] private Button panelButton;
    [SerializeField] private RectTransform panel;
    [SerializeField] private TMP_Text panelTitle;
    [SerializeField] private RectTransform[] columns;
    [SerializeField] private Image[] columnBacks;

    private class Item
    {
        public TurretDataSO data;
        public Button button;
        public Image icon, mark;
        public UiCubes meter;
        public TooltipArea tip;
    }

    private readonly List<Item> items = new();
    private readonly List<Turret> placed = new();
    private TurretDupeSystem levels;
    private string rosterKey, panelKey;
    private float nextRefresh;

    private void Start()
    {
        levels = FindFirstObjectByType<TurretDupeSystem>();
        panelButton.onClick.AddListener(() =>
        {
            ShowPanel(!panel.gameObject.activeSelf);
            GameHud.Unfocus();
        });
        UiMotion.Add(panelButton, 1.1f, false);
        ShowPanel(false);
        TurretInfoPanel.OnShown += HandleTurretShown;
    }

    private void OnDestroy() => TurretInfoPanel.OnShown -= HandleTurretShown;

    // They would cover each other on small screens
    private void HandleTurretShown(Turret turret)
    {
        if (turret != null) ShowPanel(false);
        nextRefresh = 0f;
    }

    public void ShowPanel(bool open)
    {
        panel.gameObject.SetActive(open);
        UiKit.Skin(panelButton, open ? "Bone" : null, open ? "Bone" : "Block");
        panelButton.transform.GetChild(0).GetComponent<Image>().color = open ? UiKit.DarkInk : UiKit.Ink2;
        panelKey = null;
        nextRefresh = 0f;
        if (open && TurretSelector.Instance != null) TurretSelector.Instance.Deselect();
    }

    private void Update()
    {
        for (int i = 0; i < 9; i++)
            if (Input.GetKeyDown(KeyCode.Alpha1 + i)) PressNumber(i);

        if (Time.unscaledTime < nextRefresh) return;
        nextRefresh = Time.unscaledTime + Refresh;
        RunStats.SyncZone();
        RefreshRoster();
        if (panel.gameObject.activeSelf) RefreshPanel();
    }

    private void PressNumber(int i)
    {
        var modifiers = ModifierPanelSelection.Instance;
        if (modifiers != null && modifiers.IsOpen)
        {
            modifiers.Pick(i);
            return;
        }
        if (GameTime.IsPaused) return;
        var choices = GameHud.Choices;
        if (choices != null && choices.PickOption(i)) return;
        if (i < items.Count) SelectType(items[i].data);
    }

    /// <summary>With several turrets of the type, each press goes to the next one.</summary>
    private void SelectType(TurretDataSO data)
    {
        GameHud.Unfocus();
        var selector = TurretSelector.Instance;
        if (selector == null) return;
        var same = placed.Where(t => t != null && DataOf(t) == data).ToList();
        if (same.Count > 0) selector.Select(same[(same.IndexOf(selector.Selected) + 1) % same.Count]);
    }

    private static TurretDataSO DataOf(Turret turret) => turret.TryGetComponent<TurretDataHolder>(out var holder) ? holder.turretDataSO : null;

    // --- Belts ---

    private void RefreshRoster()
    {
        placed.Clear();
        if (TurretManager.Existing != null)
            foreach (var t in TurretManager.Existing.GetAllTurrets())
                if (t != null && t.IsPlaced && DataOf(t) != null) placed.Add(t);

        var types = RunLoadout.Turrets.Where(t => t != null).Concat(placed.Select(DataOf)).Distinct().ToList();
        string key = string.Join(",", types.Select(t => t.name));
        if (key != rosterKey)
        {
            rosterKey = key;
            BuildRoster(types);
        }

        int realm = WorldState.IsOther ? 1 : 0;
        float best = items.Count > 0 ? items.Max(i => RunStats.ZoneDamage(i.data, realm)) : 0f;
        Color tone = EffectPaletteSO.Current.Realm(WorldState.Current);
        var selected = TurretSelector.Instance != null ? TurretSelector.Instance.Selected : null;
        var chosen = selected != null ? DataOf(selected) : null;
        foreach (var item in items)
        {
            float damage = RunStats.ZoneDamage(item.data, realm);
            bool first = damage > 0f && damage >= best;
            bool onBoard = placed.Exists(t => DataOf(t) == item.data);
            item.icon.color = onBoard ? Color.white : new Color(0.3f, 0.3f, 0.36f);
            item.mark.enabled = chosen == item.data;
            item.meter.Set(best > 0f ? damage / best : 0f);
            item.meter.Color = first ? UiKit.Gold : tone;
            int level = levels != null ? levels.GetTurretLevelData(item.data).currentLevel : 1;
            item.tip.text = $"<b>{TurretOptionButton.GetDisplayName(item.data)}, Lv {level}</b>\n" + (onBoard ? $"{damage:0} damage in the {WorldNames.For(WorldState.Current)}" : "Not on the board");
        }
    }

    /// <summary>Each type goes on the side of the realm where it is stronger. Neutral ones go to the emptier side.</summary>
    private void BuildRoster(List<TurretDataSO> types)
    {
        foreach (var belt in belts)
            for (int i = belt.childCount - 1; i >= 0; i--) Destroy(belt.GetChild(i).gameObject);
        items.Clear();
        var sides = new[] { types.Where(t => t.affinity == WorldAffinity.Normal).ToList(), types.Where(t => t.affinity == WorldAffinity.Other).ToList() };
        foreach (var t in types.Where(t => t.affinity == WorldAffinity.Neutral)) (sides[0].Count <= sides[1].Count ? sides[0] : sides[1]).Add(t);
        for (int side = 0; side < 2; side++)
            foreach (var data in sides[side]) items.Add(BuildItem(belts[side], data, items.Count + 1));
    }

    private Item BuildItem(RectTransform belt, TurretDataSO data, int number)
    {
        var cell = UiKit.Sized(belt, data.name, new Vector2(99f, 106f));
        var item = new Item { data = data, button = cell.gameObject.AddComponent<Button>(), tip = cell.gameObject.AddComponent<TooltipArea>() };
        item.button.targetGraphic = UiKit.Image(cell, Color.clear, true);
        item.button.transition = Selectable.Transition.None;
        item.button.onClick.AddListener(() => SelectType(data));

        UiMotion.Add(item.button, 1.1f, false);
        item.mark = UiKit.Box(Place(cell, "Mark", 4f, 22f, 68f, 13.5f), UiKit.Gold);
        item.icon = UiKit.Image(Place(cell, "Icon", 0f, 27f, 76.5f, 76.5f), Color.white);
        item.icon.sprite = data.icon;
        item.icon.preserveAspect = true;

        // One solid tone: at this size the shades of the cubes would only add noise
        var meter = Place(cell, "Meter", 76.5f, 36f, 18f, 63f);
        UiKit.Image(meter, Color.black);
        item.meter = UiCubes.Create(meter, "Segment", 4.5f, 4.5f, UiCubes.From.Bottom);

        if (number <= 9)
        {
            var key = Place(cell, "Key", 26f, 3f, 25f, 21f);
            UiKit.Image(key, UiKit.Well);
            UiKit.Text(key, "Text", number.ToString(), 17f, TextAlignmentOptions.Center, UiKit.Ink);
        }
        return item;
    }

    private static RectTransform Place(RectTransform parent, string name, float x, float y, float width, float height) =>
        UiKit.Rect(parent, name, Vector2.zero, Vector2.zero, new Vector2(x, y), new Vector2(x + width, y + height));

    // --- Panel ---

    private void RefreshPanel()
    {
        var rows = new List<TurretDataSO>[2];
        for (int r = 0; r < 2; r++)
        {
            int realm = r;
            rows[r] = items.Select(i => i.data).Where(d => RunStats.ZoneDamage(d, realm) > 0f).OrderByDescending(d => RunStats.ZoneDamage(d, realm)).ToList();
        }
        int now = WorldState.IsOther ? 1 : 0;
        string key = now + string.Join("|", rows.Select((list, r) => string.Join(",", list.Select(d => $"{d.name}{RunStats.ZoneDamage(d, r):0}"))));
        if (key == panelKey) return;
        panelKey = key;

        int zone = WaveManager.Instance != null ? WaveManager.GetZone(WaveManager.Instance.GetCurrentWave()) : 1;
        panelTitle.text = $"Damage in Zone {zone}";
        float max = Mathf.Max(1f, rows.SelectMany((list, r) => list.Select(d => RunStats.ZoneDamage(d, r))).DefaultIfEmpty(1f).Max());
        for (int r = 0; r < 2; r++)
        {
            Color tone = r == 0 ? UiKit.NormalColor : UiKit.OtherColor;
            columnBacks[r].color = r == now ? Color.Lerp(UiKit.Well, tone, 0.24f) : UiKit.Well;
            if (empty[r] == null) empty[r] = UiKit.Text(columns[r], "Empty", "No damage yet", 19f, TextAlignmentOptions.Left, UiKit.Ink2).gameObject;
            empty[r].SetActive(rows[r].Count == 0);
            // The rows stay and only change what they say: building them again every time made the bars blink
            while (lines[r].Count < rows[r].Count) lines[r].Add(new Row(columns[r], lines[r].Count, r == 0 ? "CubeMortal" : "CubeShadow"));
            for (int i = 0; i < lines[r].Count; i++)
            {
                bool used = i < rows[r].Count;
                lines[r][i].Show(used);
                if (used) lines[r][i].Set(rows[r][i], RunStats.ZoneDamage(rows[r][i], r), max);
            }
        }
    }

    private readonly GameObject[] empty = new GameObject[2];
    private readonly List<Row>[] lines = { new(), new() };

    private class Row
    {
        private readonly GameObject line, holder;
        private readonly TMP_Text name, damage;
        private readonly UiCubes bar;

        public Row(RectTransform column, int place, string cubes)
        {
            var rt = UiKit.Fill(column, "Row");
            line = rt.gameObject;
            UiKit.Row(rt, 8f);
            if (place == 0) UiKit.Glyph(rt, "Crown", UiKit.Gold, 22f);
            else UiKit.Size(UiKit.Text(rt, "Place", (place + 1).ToString(), 19f, TextAlignmentOptions.Center, UiKit.Ink2), 22f, -1f);
            name = UiKit.Text(rt, "Name", "", 19f, TextAlignmentOptions.Left, UiKit.Ink);
            name.textWrappingMode = TextWrappingModes.NoWrap;
            name.overflowMode = TextOverflowModes.Ellipsis;
            UiKit.Size(name, 0f, -1f, 1f);
            damage = UiKit.Text(rt, "Damage", "", 19f, TextAlignmentOptions.Right, UiKit.Ink, true);
            damage.textWrappingMode = TextWrappingModes.NoWrap;
            var back = UiKit.Fill(column, "Bar");
            holder = back.gameObject;
            UiKit.Size(back, -1f, 18f);
            bar = UiKit.Bar(back, cubes);
        }

        public void Show(bool on)
        {
            line.SetActive(on);
            holder.SetActive(on);
        }

        public void Set(TurretDataSO data, float dealt, float max)
        {
            name.text = TurretOptionButton.GetDisplayName(data);
            damage.text = dealt.ToString("0");
            bar.Set(dealt / max);
        }
    }
}
