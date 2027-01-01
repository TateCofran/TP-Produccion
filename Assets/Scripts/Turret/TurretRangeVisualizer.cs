using System.Collections.Generic;
using System.Linq;
using UnityEngine;

/// <summary>Range of a placed turret, in the color of its realm.</summary>
[DisallowMultipleComponent]
public sealed class TurretRangeVisualizer : MonoBehaviour, IRangeDisplay
{
    private static readonly HashSet<TurretRangeVisualizer> Visible = new();

    private readonly RangeDisc disc = new();
    private TurretStats stats;

    private void Awake() => stats = GetComponentInParent<TurretStats>();

    private void OnDisable()
    {
        Visible.Remove(this);
        disc.Hide();
    }

    public void Show(float radius)
    {
        Visible.Add(this);
        disc.Show(radius);
    }

    /// <summary>Hides every range on screen.</summary>
    public void Hide()
    {
        foreach (var other in Visible.Append(this)) other.disc.Hide();
        Visible.Clear();
    }

    public bool IsVisible() => disc.IsVisible;

    private void LateUpdate()
    {
        if (disc.IsDrawn) disc.Draw(transform.position, ColorOf(stats != null ? stats.Affinity : WorldAffinity.Neutral), 1f);
    }

    public static Color ColorOf(WorldAffinity affinity)
    {
        var palette = EffectPaletteSO.Current;
        return affinity == WorldAffinity.Neutral ? palette.reward : palette.Realm(affinity);
    }
}
