using System;
using System.Collections;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

/// <summary>Rune hanging from two chains: a big number, what it improves, what it costs and which pieces of the player get it.</summary>
public class ModifierCardUI : MonoBehaviour, IPointerEnterHandler, IPointerExitHandler
{
    /// <summary>Enough to leave the screen by the top.</summary>
    public const float Away = 1161f;
    private const float EntryDelay = 0.05f, EntryDuration = 0.44f, LeaveDuration = 0.2f;
    // It can be picked before it stops moving
    private const float ReadyAt = 0.55f;
    private const int MaxTargets = 4;

    [Tooltip("Everything that moves. The root keeps the place in the row.")]
    [SerializeField] private RectTransform body;
    [SerializeField] private Button button;
    [SerializeField] private TMP_Text kindText;
    [SerializeField] private Image runeStone;
    [SerializeField] private Image iconImage;
    [SerializeField] private TMP_Text nameText;
    [SerializeField] private TMP_Text numberText;
    [SerializeField] private TMP_Text labelText;
    [SerializeField] private TMP_Text moreText;
    [SerializeField] private GameObject costChip;
    [SerializeField] private TMP_Text costText;
    [SerializeField] private TMP_Text totalText;
    [SerializeField] private RectTransform targets;
    [SerializeField] private GameObject noTargets;
    [SerializeField] private Image keyPlate;
    [SerializeField] private TMP_Text keyText;
    [SerializeField] private GameObject sparkles;
    [Tooltip("Light over the chosen card.")]
    [SerializeField] private GameObject chosenLight;

    private Color tone;
    private bool interactive, hovered, picked;
    private float height = Away, hover, pop;

    public RectTransform Rune => runeStone.rectTransform;

    public void Bind(ModifierSO mod, Action onClick, int index)
    {
        tone = GameHud.ColorOf(mod.Category);
        bool legendary = GameModifiersManager.IsLegendary(mod.Category);

        kindText.text = ModifierInfo.Kind(mod);
        kindText.color = iconImage.color = keyPlate.color = tone;
        iconImage.sprite = mod.icon;
        iconImage.enabled = mod.icon != null;
        nameText.text = mod.displayName;
        keyText.text = (index + 1).ToString();
        sparkles.SetActive(legendary);
        UiKit.Skin(button, legendary ? "SlabGold" : mod.Category == ModifierCategory.OtherWorld ? "SlabShadow" : "SlabMortal", "SlabGold");

        bool hasNumber = !string.IsNullOrEmpty(mod.HeroNumber);
        Show(numberText, mod.HeroNumber);
        Show(labelText, mod.HeroLabel);
        UiKit.SetTitle(labelText, hasNumber ? 36f : 40f);
        labelText.color = hasNumber ? UiKit.Ink : UiKit.Gold;
        Show(moreText, mod.HeroMore);
        costText.text = mod.HeroCost;
        costChip.SetActive(!string.IsNullOrEmpty(mod.HeroCost));

        string total = ModifierInfo.Total(mod);
        Show(totalText, total == null ? ModifierInfo.Odds(mod) : $"With your runes: <b><color=#{ColorUtility.ToHtmlStringRGB(UiKit.Good)}>{total}</color></b>");
        ShowTargets(ModifierInfo.Targets(mod));

        button.onClick.RemoveAllListeners();
        button.onClick.AddListener(() => { if (interactive) onClick?.Invoke(); });
        Place();
        StartCoroutine(Enter(index * EntryDelay));
    }

    private static void Show(TMP_Text text, string value)
    {
        text.text = value;
        text.gameObject.SetActive(!string.IsNullOrEmpty(value));
    }

    private void ShowTargets(System.Collections.Generic.List<UnityEngine.Object> found)
    {
        targets.gameObject.SetActive(found != null && found.Count > 0);
        noTargets.SetActive(found != null && found.Count == 0);
        if (found == null) return;
        for (int i = 0; i < found.Count && i < MaxTargets; i++)
        {
            var box = UiKit.Fill(targets, "Target");
            UiKit.Size(box, 58.5f, 58.5f);
            UiKit.Box(box, UiKit.Well);
            var icon = UiKit.Icon(UiKit.Rect(box, "Inner", Vector2.zero, Vector2.one, new Vector2(4.5f, 4.5f), new Vector2(-4.5f, -4.5f)), "Icon", found[i] as TileLayout, found[i] as TurretDataSO, false);
            icon.raycastTarget = false;
        }
        if (found.Count > MaxTargets) UiKit.Text(targets, "More", $"+{found.Count - MaxTargets}", 22f, TextAlignmentOptions.Center, UiKit.Ink2, true);
    }

    private void Update()
    {
        float dt = Mathf.Min(Time.unscaledDeltaTime, 0.05f);
        hover = Mathf.Lerp(hover, interactive && hovered || picked ? 1f : 0f, 1f - Mathf.Exp(-16f * dt));
        pop = Mathf.MoveTowards(pop, 0f, dt * 4f);
        Place();
    }

    private void Place()
    {
        body.anchoredPosition = new Vector2(0f, height - 14f * hover);
        body.localScale = Vector3.one * (1f + 0.035f * hover + 0.07f * Mathf.Sin(pop * Mathf.PI));
        runeStone.color = Color.Lerp(UiKit.Well, tone, 0.26f + 0.3f * hover);
    }

    /// <summary>Drops in one go, passes its place a bit and settles.</summary>
    private IEnumerator Enter(float delay)
    {
        for (float t = -delay; t < EntryDuration; t += Time.unscaledDeltaTime)
        {
            float k = Mathf.Clamp01(t / EntryDuration), left = k - 1f;
            height = -Away * (1.6f * left * left * left + 0.6f * left * left);
            if (k > ReadyAt) interactive = true;
            yield return null;
        }
        height = 0f;
        interactive = true;
    }

    public void OnPointerEnter(PointerEventData eventData) => hovered = true;
    public void OnPointerExit(PointerEventData eventData) => hovered = false;

    /// <summary>The chosen one stays with more light. The others go up with the crane.</summary>
    public void Confirm(bool chosen)
    {
        interactive = false;
        chosenLight.SetActive(chosen);
        button.transition = Selectable.Transition.None;
        StopAllCoroutines();
        picked = chosen;
        if (chosen)
        {
            height = 0f;
            pop = 1f;
            UiKit.Slab((Image)button.targetGraphic, "SlabGold");
        }
        else StartCoroutine(Leave());
    }

    private IEnumerator Leave()
    {
        float from = height;
        for (float t = 0f; t < LeaveDuration; t += Time.unscaledDeltaTime)
        {
            float k = t / LeaveDuration;
            height = Mathf.Lerp(from, Away, k * k);
            yield return null;
        }
        height = Away;
    }
}
