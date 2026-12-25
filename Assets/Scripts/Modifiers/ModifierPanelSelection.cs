using System;
using System.Collections.Generic;
using UnityEngine;

public class ModifierPanelSelection : MonoBehaviour
{
    public GameObject panel;
    public Transform cardContainer;
    [SerializeField] private TMPro.TMP_Text titleText;

    public GameObject cardNormalWorldPrefab;
    public GameObject cardOtherWorldPrefab;
    public GameObject cardShiftWorldPrefab;

    [Header("Extra Pick")]
    [SerializeField, Min(1)] private int extraPickOptions = 3;

    [Header("See the board")]
    [SerializeField] private UnityEngine.UI.Image dim;
    [SerializeField] private GameObject header;
    [SerializeField] private UnityEngine.UI.Button peekButton;
    [SerializeField] private TMPro.TMP_Text peekLabel;

    private const float PeekDuration = 0.24f, FadeDuration = 0.18f, ConfirmDuration = 0.3f;
    // Up to the place of the header: lower it covers the core
    private const float PeekButtonRise = 831f;

    private readonly List<ModifierCardUI> spawnedCardUIs = new List<ModifierCardUI>();
    private bool confirming;
    private bool peeking;
    private float dimAlpha, cardsY, buttonY;
    private Coroutine peekRoutine;

    private Action onModifierChosen;
    private readonly List<GameObject> spawnedCards = new List<GameObject>();
    private readonly List<ModifierSO> currentOptions = new List<ModifierSO>();
    private bool extraPickPaused;

    public static ModifierPanelSelection Instance { get; private set; }
    public bool IsOpen => panel != null && panel.activeSelf;
    /// <summary>The cards are out of the way and the player is looking at the board.</summary>
    public static bool IsPeeking => Instance != null && Instance.peeking;

    private void Awake()
    {
        Instance = this;
        dimAlpha = dim.color.a;
        cardsY = ((RectTransform)cardContainer).anchoredPosition.y;
        buttonY = ((RectTransform)peekButton.transform).anchoredPosition.y;
        peekButton.onClick.AddListener(() => SetPeek(!peeking));
        var key = peekButton.transform.Find("Key/Text");
        if (key != null) key.GetComponent<TMPro.TMP_Text>().text = "{key:SeeBoard}";
        if (panel) panel.SetActive(false);
    }

    private void OnEnable() => EscapeRouter.Register(HandleEscape, EscapeRouter.PriorityPopup);
    private void OnDisable() => EscapeRouter.Unregister(HandleEscape);

    private void Update()
    {
        if (IsOpen && GameKeys.Down(GameKey.SeeBoard)) SetPeek(!peeking);
    }

    private bool HandleEscape()
    {
        if (!peeking) return false;
        SetPeek(false);
        return true;
    }

    /// <summary>Lifts the cards to look at the board. The game stays paused and the HUD can't be clicked.</summary>
    public void SetPeek(bool on)
    {
        if (!IsOpen || confirming || peeking == on) return;
        ShowPeek(on);
        GameHud.Unfocus();
        if (peekRoutine != null) StopCoroutine(peekRoutine);
        peekRoutine = StartCoroutine(PeekRoutine(on));
    }

    private void ShowPeek(bool on)
    {
        peeking = on;
        header.SetActive(!on);
        peekLabel.text = on ? "Back to the runes" : "See the board";
        var color = dim.color;
        color.a = on ? 0f : dimAlpha;
        dim.color = color;
        SetY(peekButton.transform, on ? buttonY + PeekButtonRise : buttonY);
    }

    private System.Collections.IEnumerator PeekRoutine(bool on)
    {
        float from = ((RectTransform)cardContainer).anchoredPosition.y, to = on ? cardsY + ModifierCardUI.Away : cardsY;
        for (float t = 0f; t < PeekDuration; t += Time.unscaledDeltaTime)
        {
            SetY(cardContainer, Mathf.Lerp(from, to, Mathf.SmoothStep(0f, 1f, t / PeekDuration)));
            yield return null;
        }
        SetY(cardContainer, to);
        peekRoutine = null;
    }

    private System.Collections.IEnumerator FadeDim(float from, float to)
    {
        var color = dim.color;
        for (float t = 0f; t < FadeDuration; t += Time.unscaledDeltaTime)
        {
            if (peeking) yield break;
            color.a = Mathf.Lerp(from, to, t / FadeDuration);
            dim.color = color;
            yield return null;
        }
        color.a = to;
        dim.color = color;
    }

    private static void SetY(Transform t, float y)
    {
        var rt = (RectTransform)t;
        rt.anchoredPosition = new Vector2(rt.anchoredPosition.x, y);
    }

    private void Start()
    {
        if (GameModifiersManager.Instance != null)
            GameModifiersManager.Instance.InjectModifierPanelSelection(this);
    }

    private void OnDestroy()
    {
        if (Instance == this) Instance = null;
        if (extraPickPaused)
        {
            extraPickPaused = false;
            GameTime.ReleasePause();
        }
    }

    public void OpenPanel(List<ModifierSO> options, Action onChosen)
    {
        if (options == null || options.Count == 0)
        {
            Debug.LogWarning("[ModifierPanelSelection] No modifier options to show");
            onChosen?.Invoke();
            return;
        }

        if (panel) panel.SetActive(true);
        ShowPeek(false);
        SetY(cardContainer, cardsY);
        StartCoroutine(FadeDim(0f, dimAlpha));
        onModifierChosen = onChosen;
        if (titleText) titleText.text = GameModifiersManager.IsLegendary(options[0].Category) ? "Choose a legendary modifier" : "Choose a modifier";

        ClearCards();
        currentOptions.Clear();
        currentOptions.AddRange(options);

        for (int i = 0; i < currentOptions.Count; i++)
        {
            var modifier = currentOptions[i];
            GameObject prefabToUse = GetPrefabFor(modifier.Category);
            if (prefabToUse == null)
            {
                Debug.LogWarning("[ModifierPanelSelection] No card prefab assigned for " + modifier.Category);
                continue;
            }

            GameObject go = Instantiate(prefabToUse, cardContainer);
            Loc.Attach(go);
            spawnedCards.Add(go);

            int optionIndex = i;
            var card = go.GetComponent<ModifierCardUI>();
            card.Bind(modifier, () => OnModifierSelected(optionIndex), spawnedCardUIs.Count);
            spawnedCardUIs.Add(card);
        }
    }

    public void OpenExtraPick(Action onChosen = null)
    {
        if (GameModifiersManager.Instance == null)
        {
            onChosen?.Invoke();
            return;
        }

        var category = GameModifiersManager.CategoryForCurrentWorld();
        var options = GameModifiersManager.Instance.GetOfferOptions(category, extraPickOptions);
        if (options.Count == 0)
        {
            Debug.Log("[ModifierPanelSelection] No modifiers left for an extra pick");
            onChosen?.Invoke();
            return;
        }

        GameTime.RequestPause();
        extraPickPaused = true;

        OpenPanel(options, () =>
        {
            if (extraPickPaused)
            {
                extraPickPaused = false;
                GameTime.ReleasePause();
            }
            onChosen?.Invoke();
        });
    }

    /// <summary>Picks a card with its number key.</summary>
    public void Pick(int index)
    {
        if (!peeking && index < spawnedCards.Count) spawnedCards[index].GetComponentInChildren<UnityEngine.UI.Button>().onClick.Invoke();
    }

    private GameObject GetPrefabFor(ModifierCategory category)
    {
        switch (category)
        {
            case ModifierCategory.OtherWorld:
            case ModifierCategory.LegendaryOther:
                return cardOtherWorldPrefab != null ? cardOtherWorldPrefab : cardNormalWorldPrefab;
            case ModifierCategory.ShiftWorld:
                return cardShiftWorldPrefab != null ? cardShiftWorldPrefab : cardNormalWorldPrefab;
            default:
                return cardNormalWorldPrefab;
        }
    }

    private void OnModifierSelected(int idx)
    {
        if (idx < 0 || idx >= currentOptions.Count || confirming) return;

        if (isActiveAndEnabled)
        {
            StartCoroutine(ConfirmRoutine(idx));
            return;
        }

        ApplySelection(idx);
    }

    private System.Collections.IEnumerator ConfirmRoutine(int idx)
    {
        confirming = true;
        for (int i = 0; i < spawnedCardUIs.Count; i++)
            if (spawnedCardUIs[i] != null) spawnedCardUIs[i].Confirm(i == idx);

        StartCoroutine(FadeDim(dim.color.a, 0f));
        float t = 0f;
        while (t < ConfirmDuration)
        {
            t += Time.unscaledDeltaTime;
            yield return null;
        }

        confirming = false;
        ApplySelection(idx);
    }

    private void ApplySelection(int idx)
    {
        if (idx < 0 || idx >= currentOptions.Count) return;

        var chosen = currentOptions[idx];
        var rune = idx < spawnedCardUIs.Count ? spawnedCardUIs[idx].Rune : null;
        if (GameModifiersManager.Instance != null)
            GameModifiersManager.Instance.ApplyModifier(chosen);
        if (GameHud.Instance != null && rune != null) GameHud.Instance.FlyRune(chosen, rune);

        ClosePanel();
        TutorialEventHub.RaiseModifierChosen();

        var callback = onModifierChosen;
        onModifierChosen = null;
        callback?.Invoke();
    }

    private void ClosePanel()
    {
        ClearCards();
        currentOptions.Clear();
        if (panel) panel.SetActive(false);
    }

    private void ClearCards()
    {
        foreach (var card in spawnedCards)
            if (card != null) Destroy(card);
        spawnedCards.Clear();
        spawnedCardUIs.Clear();
    }
}
