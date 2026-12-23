using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
using World = ShiftingWorldMechanic.World;

/// <summary>
/// Arrow over each turret with affinity: up if it gains damage in the realm, down if it loses it.
/// Seen for a moment after a shift, and for the other realm while the pointer is on the shift button.
/// </summary>
[DisallowMultipleComponent]
public class AffinityArrows : MonoBehaviour, IPointerEnterHandler, IPointerExitHandler
{
    private const float Size = 41.25f, Bob = 4.5f;

    [SerializeField, Min(0f)] private float seconds = 1.8f;
    [Tooltip("Meters over the base of the turret.")]
    [SerializeField, Min(0f)] private float height = 1.4f;

    private readonly List<Image> arrows = new();
    private RectTransform root;
    private Canvas canvas;
    private ShiftingWorldMechanic mechanic;
    private float until;
    private bool hovered;

    private void Awake()
    {
        mechanic = FindFirstObjectByType<ShiftingWorldMechanic>();
        canvas = UiKit.RootCanvasOf(this);
        // Under the whole HUD
        root = UiKit.Fill(GetComponentInParent<GameHud>().transform, "AffinityArrows");
        root.SetAsFirstSibling();
    }

    private void OnEnable() => WorldState.OnWorldChanged += HandleShift;

    private void OnDisable()
    {
        WorldState.OnWorldChanged -= HandleShift;
        hovered = false;
    }

    private void HandleShift(World world) => until = Time.unscaledTime + seconds;
    public void OnPointerEnter(PointerEventData eventData) => hovered = true;
    public void OnPointerExit(PointerEventData eventData) => hovered = false;

    private void LateUpdate()
    {
        int used = 0;
        bool preview = hovered && mechanic != null && mechanic.CooldownLeft <= 0f;
        if ((preview || Time.unscaledTime < until) && TurretManager.Existing != null && Camera.main != null)
        {
            var world = WorldState.Current;
            if (preview) world = world == World.Normal ? World.Other : World.Normal;
            foreach (var turret in TurretManager.Existing.GetAllTurrets())
                if (turret != null && turret.IsPlaced && turret.TryGetComponent<TurretStats>(out var stats) && Place(used, turret.transform.position, stats.MultiplierIn(world))) used++;
        }
        for (int i = used; i < arrows.Count; i++) arrows[i].enabled = false;
    }

    private bool Place(int i, Vector3 position, float multiplier)
    {
        if (Mathf.Approximately(multiplier, 1f)) return false;
        Vector3 screen = Camera.main.WorldToScreenPoint(position + Vector3.up * height);
        if (screen.z <= 0f) return false;
        if (i == arrows.Count)
        {
            var created = UiKit.Glyph(root, "Up", Color.white, Size);
            created.raycastTarget = false;
            arrows.Add(created);
        }
        bool gain = multiplier > 1f;
        var arrow = arrows[i];
        arrow.enabled = true;
        arrow.sprite = UiKit.Sprite(gain ? "Up" : "Down");
        arrow.color = gain ? UiKit.Good : UiKit.Penalty;
        RectTransformUtility.ScreenPointToLocalPointInRectangle(root, screen, canvas.renderMode == RenderMode.ScreenSpaceOverlay ? null : canvas.worldCamera, out var point);
        // Two steps, like the voxel animations
        float bob = Time.unscaledTime % 0.36f < 0.18f ? 0f : Bob;
        arrow.rectTransform.anchoredPosition = point + new Vector2(0f, gain ? bob : -bob);
        return true;
    }
}
