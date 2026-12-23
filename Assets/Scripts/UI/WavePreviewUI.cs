using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

[DisallowMultipleComponent]
public class WavePreviewUI : MonoBehaviour
{
    [Header("HUD (built by the installer)")]
    [Tooltip("When empty, the preview is built at the top of the HUD canvas.")]
    [SerializeField] private RectTransform hudRoot;
    [SerializeField] private RectTransform hudRow;
    [SerializeField] private TextMeshProUGUI hudTitle;

    [Header("Layout")]
    [SerializeField] private Vector2 anchor = new Vector2(0.5f, 1f);
    [SerializeField] private Vector2 offset = new Vector2(0f, -120f);
    [SerializeField, Min(16f)] private float iconSize = 52f;

    [Header("Colors")]
    [SerializeField] private Color miniBossBack = new Color32(0x7a, 0x4a, 0x1c, 0xff);
    [SerializeField] private Color bossBack = new Color32(0x7c, 0x20, 0x28, 0xff);


    private readonly Dictionary<EnemyType, int> counts = new();
    private readonly List<EnemyType> order = new();
    private RectTransform root;
    private RectTransform row;
    private TextMeshProUGUI title;
    private WaveManager waves;
    private SpawnManager spawns;
    private int shownWave = -1;

    public int ShownWave => shownWave;
    public bool IsVisible => root != null && root.gameObject.activeSelf;
    public IReadOnlyDictionary<EnemyType, int> Counts => counts;
    public int VulnerableMarks { get; private set; }

    private void Start()
    {
        waves = WaveManager.Instance;
        spawns = FindFirstObjectByType<SpawnManager>();
        if (waves != null)
        {
            waves.OnWaveStarted += HandleWaveStarted;
            waves.OnWaveEnded += Refresh;
            waves.OnWaveNumberChanged += HandleWaveNumber;
        }
        if (spawns != null) spawns.OnCursedPackChanged += Refresh;
        Build();
        Refresh();
    }

    private void OnDestroy()
    {
        if (waves != null)
        {
            waves.OnWaveStarted -= HandleWaveStarted;
            waves.OnWaveEnded -= Refresh;
            waves.OnWaveNumberChanged -= HandleWaveNumber;
        }
        if (spawns != null) spawns.OnCursedPackChanged -= Refresh;
    }

    private void HandleWaveStarted(int wave, int enemies) => Refresh();
    private void HandleWaveNumber(int wave) => Refresh();

    private void Build()
    {
        if (hudRoot != null)
        {
            root = hudRoot;
            row = hudRow;
            title = hudTitle;
            root.gameObject.SetActive(false);
            return;
        }

        var controller = GetComponent<UIController>();
        var canvas = controller != null ? controller.HudCanvas : null;
        if (canvas == null) canvas = FindFirstObjectByType<Canvas>();
        if (canvas == null) return;

        root = UiKit.Rect(canvas.transform, "WavePreview", anchor, anchor, Vector2.zero, Vector2.zero);
        root.sizeDelta = new Vector2(700f, iconSize + 34f);
        root.anchoredPosition = offset;
        root.pivot = new Vector2(0.5f, 1f);

        title = UiKit.Text(root, "Title", string.Empty, 18f, TextAlignmentOptions.Top, new Color(1f, 1f, 1f, 0.85f));

        row = UiKit.Rect(root, "Row", new Vector2(0f, 0f), new Vector2(1f, 1f), Vector2.zero, new Vector2(0f, -26f));
        var layout = row.gameObject.AddComponent<HorizontalLayoutGroup>();
        layout.spacing = 8f;
        layout.childAlignment = TextAnchor.MiddleCenter;
        layout.childControlWidth = false;
        layout.childControlHeight = false;
        layout.childForceExpandWidth = false;
        layout.childForceExpandHeight = false;
        root.gameObject.SetActive(false);
    }

    public void Refresh()
    {
        if (root == null || waves == null) return;
        int next = waves.GetCurrentWave() + 1;
        var list = waves.RecipeList;
        if (next <= 0 || next > waves.MaxWaves || list == null)
        {
            root.gameObject.SetActive(false);
            shownWave = -1;
            return;
        }

        var recipe = list.waveRecipes.Find(r => r.waveNumber == next);
        if (recipe == null)
        {
            root.gameObject.SetActive(false);
            shownWave = -1;
            return;
        }

        counts.Clear();
        order.Clear();
        foreach (var step in recipe.steps)
        {
            if (step == null || step.count <= 0) continue;
            int amount = WaveManager.StepCount(step.count, waves.EnemyCountMultiplier);
            if (!counts.ContainsKey(step.enemyType)) order.Add(step.enemyType);
            counts.TryGetValue(step.enemyType, out int c);
            counts[step.enemyType] = c + amount;
        }

        for (int i = row.childCount - 1; i >= 0; i--) Destroy(row.GetChild(i).gameObject);
        VulnerableMarks = 0;
        foreach (var type in order) BuildIcon(type, counts[type]);
        if (spawns != null && spawns.PendingCursedPackSize > 0)
            BuildIcon(spawns.PendingCursedPackType, spawns.PendingCursedPackSize, true);

        title.text = "Next wave";
        shownWave = next;
        root.gameObject.SetActive(true);
    }

    private Color BackOf(EnemyType type, bool cursed)
    {
        string n = type.ToString();
        return cursed || n.StartsWith("Boss") ? bossBack : n.StartsWith("MiniBoss") ? miniBossBack : UiKit.CardColor;
    }

    private void BuildIcon(EnemyType type, int count)
    {
        BuildIcon(type, count, false);
    }

    private void BuildIcon(EnemyType type, int count, bool cursed)
    {
        var data = spawns != null ? spawns.GetData(type) : null;
        var cell = UiKit.Sized(row, "Enemy_" + type, new Vector2(iconSize, iconSize));
        var bg = UiKit.Box(cell, BackOf(type, cursed), true);
        UiKit.Size(cell, iconSize, iconSize);

        string n = type.ToString();

        var iconRect = UiKit.Rect(cell, "Icon", new Vector2(0.08f, 0.08f), new Vector2(0.92f, 0.92f), Vector2.zero, Vector2.zero);
        if (data != null && data.icon != null)
        {
            var img = UiKit.Image(iconRect, Color.white);
            img.sprite = data.icon;
            img.preserveAspect = true;
        }
        else
        {
            string label = data != null && !string.IsNullOrEmpty(data.enemyName) ? data.enemyName.Substring(0, 1) : n.Substring(0, 1);
            UiKit.Text(iconRect, "Letter", label, iconSize * 0.45f, TextAlignmentOptions.Center, Color.white);
        }

        string vulnerableLine = string.Empty;
        if (data != null && data.vulnerableIn != WorldAffinity.Neutral)
        {
            var dot = UiKit.Rect(cell, "VulnerableDot", new Vector2(1f, 1f), new Vector2(1f, 1f), Vector2.zero, Vector2.zero);
            dot.sizeDelta = new Vector2(iconSize * 0.26f, iconSize * 0.26f);
            dot.pivot = new Vector2(1f, 1f);
            dot.anchoredPosition = new Vector2(-2f, -2f);
            UiKit.Image(dot, EffectPaletteSO.Current.Realm(data.vulnerableIn));
            vulnerableLine = $"\nVulnerable in: {WorldNames.For(data.vulnerableIn)}";
            VulnerableMarks++;
        }

        var badge = UiKit.Rect(cell, "Count", new Vector2(1f, 0f), new Vector2(1f, 0f), new Vector2(count > 9 ? -33f : -24f, 2f), new Vector2(-2f, 24f));
        UiKit.Image(badge, UiKit.Well);
        UiKit.Text(badge, "Text", count.ToString(), 18f, TextAlignmentOptions.Center, UiKit.Ink, true);

        var tip = cell.gameObject.AddComponent<TooltipArea>();
        string name = data != null && !string.IsNullOrEmpty(data.enemyName) ? data.enemyName : n;
        string ability = data != null && !string.IsNullOrEmpty(data.abilityDescription) ? data.abilityDescription : "No special ability";
        tip.text = (cursed ? $"Cursed elite pack: {name} x{count}\n{ability}" : $"{name} x{count}\n{ability}") + vulnerableLine;
        bg.raycastTarget = true;
    }
}
