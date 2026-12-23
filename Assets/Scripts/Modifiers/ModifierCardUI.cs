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
    private const float EntryDelay = 0.09f, EntryDuration = 0.66f, LeaveDuration = 0.36f;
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
    private bool interactive, hovered;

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
        ShowHover(false);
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

    private void SetHeight(float y) => body.anchoredPosition = new Vector2(0f, Mathf.Round(y / VoxelArt.Block) * VoxelArt.Block);

    /// <summary>Goes down with the crane, passes its place and settles.</summary>
    private IEnumerator Enter(float delay)
    {
        SetHeight(Away);
        for (float t = -delay; t < EntryDuration; t += Time.unscaledDeltaTime)
        {
            float k = Mathf.Clamp01(t / EntryDuration);
            SetHeight(k < 0.6f ? Mathf.Lerp(Away, -22.5f, Mathf.Floor(k / 0.6f * 11f) / 11f) : k < 0.75f ? Mathf.Lerp(-22.5f, 9f, (k - 0.6f) / 0.15f) : k < 0.88f ? Mathf.Lerp(9f, -4.5f, (k - 0.75f) / 0.13f) : Mathf.Lerp(-4.5f, 0f, (k - 0.88f) / 0.12f));
            yield return null;
        }
        interactive = true;
        ShowHover(hovered);
    }

    public void OnPointerEnter(PointerEventData eventData)
    {
        hovered = true;
        if (interactive) ShowHover(true);
    }

    public void OnPointerExit(PointerEventData eventData)
    {
        hovered = false;
        if (interactive) ShowHover(false);
    }

    private void ShowHover(bool on)
    {
        runeStone.color = Color.Lerp(UiKit.Well, tone, on ? 0.48f : 0.26f);
        if (interactive) SetHeight(on ? -9f : 0f);
    }

    /// <summary>The chosen one stays with more light. The others go up with the crane.</summary>
    public void Confirm(bool chosen)
    {
        interactive = false;
        chosenLight.SetActive(chosen);
        button.transition = Selectable.Transition.None;
        if (chosen) UiKit.Slab((Image)button.targetGraphic, "SlabGold");
        else StartCoroutine(Leave());
    }

    private IEnumerator Leave()
    {
        for (float t = 0f; t < LeaveDuration; t += Time.unscaledDeltaTime)
        {
            SetHeight(Away * Mathf.Ceil(t / LeaveDuration * 9f) / 9f);
            yield return null;
        }
        SetHeight(Away);
    }
}
