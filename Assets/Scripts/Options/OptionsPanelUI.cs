using System;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.UI;

/// <summary>Options of the menu and of the pause: one box with four tabs. It builds itself the first time it opens.</summary>
[DisallowMultipleComponent]
public class OptionsPanelUI : MonoBehaviour
{
    [Tooltip("Shown again when Options closes: the pause panel. Empty in the menu.")]
    [SerializeField] private GameObject returnTo;

    private static readonly string[] TabNames = { "General", "Sound", "Screen", "Controls" };
    private static readonly Vector2 BoxSize = new Vector2(1080f, 702f);
    private const float RowHeight = 63f;

    private static OptionsPanelUI open;
    private static int closedAt = -1;

    /// <summary>True while it is open and in the frame it closes, so the same Esc does not close something else.</summary>
    public static bool HasEscape => open != null || closedAt == Time.frameCount;

    private readonly List<Button> tabs = new();
    private readonly List<GameObject> pages = new();
    private readonly List<Action> refresh = new();
    private readonly Dictionary<GameKey, (Button button, TMP_Text label)> keyButtons = new();
    private TMP_Text keyNote;
    private Button apply;
    private GameObject question;
    private GameKey? waiting;
    private List<Vector2Int> sizes;
    private int mode, size;

    private void OnEnable()
    {
        open = this;
        if (pages.Count == 0) Build();
        sizes = DisplayOptions.Sizes();
        mode = DisplayOptions.Mode;
        size = Mathf.Max(0, sizes.IndexOf(DisplayOptions.Size));
        if (!sizes.Contains(DisplayOptions.Size)) size = sizes.Count - 1;
        ShowTab(0);
    }

    private void OnDisable()
    {
        StopWaiting();
        CloseQuestion();
        if (open != this) return;
        open = null;
        closedAt = Time.frameCount;
    }

    public void Close()
    {
        gameObject.SetActive(false);
        if (returnTo != null) returnTo.SetActive(true);
    }

    private void Update()
    {
        if (waiting.HasValue)
        {
            ListenKey();
            return;
        }
        if (Input.GetKeyDown(KeyCode.Escape) && !CloseQuestion()) Close();
    }

    // --- Build ---

    private void Build()
    {
        var root = (RectTransform)transform;
        var box = UiKit.Sized(root, "Box", BoxSize);
        UiKit.Slab(box, "Slab", true);
        UiKit.Title(box, "Title", "Options", 57f, TextAlignmentOptions.Top, UiKit.Ink).margin = new Vector4(0f, 24f, 0f, 0f);

        var close = UiKit.Button(box, "Close", "", new Vector2(60f, 60f), Close);
        Pin((RectTransform)close.transform, Vector2.one, new Vector2(-24f, -24f));
        UiKit.Glyph(close.transform, "Close", UiKit.Ink, 27f).rectTransform.anchoredPosition = new Vector2(0f, 4f);

        var row = UiKit.Rect(box, "Tabs", new Vector2(0f, 1f), Vector2.one, new Vector2(45f, -171f), new Vector2(-45f, -105f));
        UiKit.Row(row, 12f, TextAnchor.MiddleCenter);
        for (int i = 0; i < TabNames.Length; i++)
        {
            int tab = i;
            var button = UiKit.Button(row, TabNames[i], TabNames[i], new Vector2(228f, 66f), () => ShowTab(tab));
            UiKit.Size(button, 228f, 66f);
            tabs.Add(button);

            var page = UiKit.Rect(box, TabNames[i] + "Page", Vector2.zero, Vector2.one, new Vector2(60f, 36f), new Vector2(-60f, -198f));
            pages.Add(page.gameObject);
            if (i < 3) UiKit.Column(page, 9f);
            switch (i)
            {
                case 0: BuildGeneral(page); break;
                case 1: BuildSound(page); break;
                case 2: BuildScreen(page); break;
                default: BuildControls(page); break;
            }
        }
    }

    private void BuildGeneral(RectTransform page)
    {
        // The name of a language is always written in that language
        Stepper(page, "Language", () => Loc.Current == Loc.Language.Spanish ? "Español" : "English",
            step => Loc.Current = Loc.Current == Loc.Language.Spanish ? Loc.Language.English : Loc.Language.Spanish);
        Check(page, "Reduce flashes", () => FeedbackSettings.ReduceFlashesOption, on => FeedbackSettings.ReduceFlashesOption = on);

        // Only in the menu: a run in progress would save its own essences afterwards
        if (returnTo != null) return;
        var reset = UiKit.Button(Row(page, "Progress", 264f), "ResetProgress", "Reset progress", new Vector2(264f, 54f), AskToReset);
        reset.GetComponentInChildren<TMP_Text>().color = UiKit.Error;
    }

    private void AskToReset()
    {
        CloseQuestion();
        question = UiKit.Ask(transform, "Reset progress?",
            "You go back to level 1 in both realms and lose everything you unlocked.\nYour options stay as they are. This cannot be undone.",
            "Cancel", () => CloseQuestion(), "Erase everything", ResetProgress);
    }

    private bool CloseQuestion()
    {
        if (question == null) return false;
        Destroy(question);
        question = null;
        return true;
    }

    private static void ResetProgress()
    {
        ProgressionStore.ResetAll();
        // Everything in the menu that shows the progress is built again
        SceneManager.LoadScene(SceneManager.GetActiveScene().name);
    }

    private void BuildSound(RectTransform page)
    {
        Volume(page, "Music", () => SoundManager.instance.GetMusic(), v => SoundManager.instance.SetMusic(v));
        Volume(page, "Effects", () => SoundManager.instance.GetSFX(), v => SoundManager.instance.SetSFX(v));
    }

    private void BuildScreen(RectTransform page)
    {
        Stepper(page, "Window mode", () => DisplayOptions.Modes[mode].name, step => mode = Wrap(mode + step, DisplayOptions.Modes.Length));
        Stepper(page, "Resolution", () => $"{sizes[size].x} × {sizes[size].y}", step => size = Mathf.Clamp(size + step, 0, sizes.Count - 1));
        Stepper(page, "Quality", () => DisplayOptions.Qualities[DisplayOptions.Quality],
            step => DisplayOptions.SetQuality(Mathf.Clamp(DisplayOptions.Quality + step, 0, DisplayOptions.Qualities.Length - 1)));

        // A wrong resolution must not be applied on the way to the right one
        var holder = UiKit.Fill(page, "ApplyRow");
        UiKit.Size(holder, -1f, 90f);
        apply = UiKit.Button(holder, "Apply", "Apply", new Vector2(264f, 69f), () =>
        {
            DisplayOptions.Apply(mode, sizes[size]);
            Refresh();
        }, true);
        refresh.Add(() => apply.gameObject.SetActive(mode != DisplayOptions.Mode || sizes[size] != DisplayOptions.Size));
    }

    private void BuildControls(RectTransform page)
    {
        const float height = 60f, gap = 9f;
        int half = (GameKeys.All.Count + 1) / 2;
        foreach (var key in GameKeys.All)
        {
            int i = (int)key, column = i / half;
            float top = -(i % half) * (height + gap);
            var row = UiKit.Rect(page, key.ToString(), new Vector2(column * 0.5f, 1f), new Vector2(column * 0.5f + 0.5f, 1f),
                new Vector2(column * 9f, top - height), new Vector2(column * 9f - 9f, top));
            UiKit.Box(row, UiKit.CardColor);
            UiKit.Text(row, "Name", GameKeys.NameOf(key), 22f, TextAlignmentOptions.Left, UiKit.Ink).margin = new Vector4(18f, 0f, 190f, 0f);
            var button = UiKit.Button(row, "Key", "", new Vector2(180f, 51f), () => Wait(key));
            Pin((RectTransform)button.transform, new Vector2(1f, 0.5f), new Vector2(-6f, 0f));
            var label = button.GetComponentInChildren<TMP_Text>();
            label.enableAutoSizing = true;
            label.fontSizeMin = 14f;
            label.fontSizeMax = 22f;
            keyButtons[key] = (button, label);
        }
        refresh.Add(ShowKeys);

        var foot = UiKit.Rect(page, "Foot", Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, 66f));
        keyNote = UiKit.Text(foot, "Note", "", 20f, TextAlignmentOptions.Left, UiKit.Ink2);
        keyNote.margin = new Vector4(6f, 0f, 300f, 0f);
        var reset = UiKit.Button(foot, "Reset", "Restore keys", new Vector2(276f, 63f), () =>
        {
            StopWaiting();
            GameKeys.Reset();
            Refresh();
        });
        Pin((RectTransform)reset.transform, new Vector2(1f, 0.5f), Vector2.zero);
    }

    // --- Rows ---

    private static RectTransform Row(RectTransform page, string label, float controlWidth)
    {
        var row = UiKit.Fill(page, label);
        UiKit.Size(row, -1f, RowHeight);
        UiKit.Box(row, UiKit.CardColor);
        UiKit.Text(row, "Name", label, 25f, TextAlignmentOptions.Left, UiKit.Ink).margin = new Vector4(24f, 0f, controlWidth + 24f, 0f);
        var control = UiKit.Sized(row, "Control", new Vector2(controlWidth, RowHeight - 9f));
        Pin(control, new Vector2(1f, 0.5f), new Vector2(-9f, 0f));
        return control;
    }

    private void Stepper(RectTransform page, string label, Func<string> value, Action<int> move)
    {
        var control = Row(page, label, 432f);
        for (int side = -1; side <= 1; side += 2)
        {
            int step = side;
            var arrow = UiKit.Button(control, side < 0 ? "Prev" : "Next", side < 0 ? "<" : ">", new Vector2(54f, 54f), () =>
            {
                move(step);
                Refresh();
            });
            Pin((RectTransform)arrow.transform, new Vector2(side < 0 ? 0f : 1f, 0.5f), Vector2.zero);
        }
        var text = UiKit.Text(control, "Value", "", 25f, TextAlignmentOptions.Center, UiKit.Gold, true);
        refresh.Add(() => text.text = value());
    }

    private void Check(RectTransform page, string label, Func<bool> value, Action<bool> set)
    {
        var control = Row(page, label, 54f);
        UiKit.Box(control, UiKit.Well, true);
        var tick = UiKit.Glyph(control, "Check", UiKit.Gold, 33f);
        var button = control.gameObject.AddComponent<Button>();
        button.targetGraphic = control.GetComponent<Image>();
        button.navigation = new Navigation { mode = Navigation.Mode.None };
        button.onClick.AddListener(() =>
        {
            set(!value());
            Refresh();
        });
        refresh.Add(() => tick.enabled = value());
    }

    private void Volume(RectTransform page, string label, Func<float> value, Action<float> set)
    {
        var control = Row(page, label, 432f);
        var number = UiKit.Text(control, "Number", "", 23f, TextAlignmentOptions.Right, UiKit.Gold, true);
        number.margin = new Vector4(0f, 0f, 12f, 0f);
        // As wide as ten whole cubes, one for each step
        const float half = 18f, ends = VoxelArt.Block * 2f, width = UiSlider.Steps * (half * 2f - ends) + ends;
        var bar = UiKit.Rect(control, "Bar", new Vector2(0f, 0.5f), new Vector2(0f, 0.5f), new Vector2(342f - width, -half), new Vector2(342f, half));
        void Write(float v) => number.text = $"{Mathf.RoundToInt(v * 100f)}%";
        var slider = UiSlider.Create(bar, v =>
        {
            // It is created in the menu: there is none when GameScene is played directly
            if (SoundManager.instance != null) set(v);
            Write(v);
        });
        refresh.Add(() =>
        {
            float v = SoundManager.instance != null ? value() : 1f;
            slider.Show(v);
            Write(v);
        });
    }

    private static void Pin(RectTransform rt, Vector2 corner, Vector2 position)
    {
        rt.anchorMin = rt.anchorMax = rt.pivot = corner;
        rt.anchoredPosition = position;
    }

    private static int Wrap(int i, int count) => (i % count + count) % count;

    // --- Tabs and keys ---

    private void ShowTab(int tab)
    {
        StopWaiting();
        for (int i = 0; i < tabs.Count; i++)
        {
            bool on = i == tab;
            pages[i].SetActive(on);
            UiKit.Skin(tabs[i], on ? "Bone" : "Block", on ? "Bone" : "BlockHover");
            tabs[i].GetComponentInChildren<TMP_Text>().color = on ? UiKit.DarkInk : UiKit.Ink;
        }
        keyNote.text = "Click a key to change it. Esc cancels.";
        Refresh();
    }

    private void Refresh()
    {
        foreach (var action in refresh) action();
    }

    private void ShowKeys()
    {
        foreach (var (key, (button, label)) in keyButtons)
        {
            bool now = waiting == key;
            UiKit.Skin(button, now ? "Gold" : "Block", now ? "GoldHover" : "BlockHover");
            label.text = now ? "Press a key..." : $"{{key:{key}}}";
            label.color = now ? UiKit.DarkInk : UiKit.Ink;
        }
    }

    private void Wait(GameKey key)
    {
        waiting = key;
        GameKeys.Listening = true;
        ShowKeys();
    }

    private void StopWaiting()
    {
        waiting = null;
        GameKeys.Listening = false;
    }

    private void ListenKey()
    {
        if (!Input.anyKeyDown) return;
        if (Input.GetKeyDown(KeyCode.Escape))
        {
            StopWaiting();
            ShowKeys();
            return;
        }
        foreach (KeyCode code in Enum.GetValues(typeof(KeyCode)))
        {
            if (code == KeyCode.None || code >= KeyCode.Mouse0 || !Input.GetKeyDown(code)) continue;
            Choose(code);
            return;
        }
    }

    private void Choose(KeyCode code)
    {
        var result = GameKeys.Set(waiting.Value, code);
        keyNote.text = result == GameKeys.Result.Reserved ? "That key is taken by the game."
            : result == GameKeys.Result.Swapped ? "It was in use: the two keys traded places." : "Click a key to change it. Esc cancels.";
        if (result != GameKeys.Result.Reserved) StopWaiting();
        ShowKeys();
    }
}
