using System.Collections.Generic;
using UnityEngine;

[DisallowMultipleComponent]
public class TurretSynergy : MonoBehaviour, ITurretInfoProvider
{
    private void Awake()
    {
        var host = GetComponent<Turret>();
        if (host != null) host.Synergy = this;
    }

    private readonly List<ActiveSynergy> active = new();

    public IReadOnlyList<ActiveSynergy> Active => active;
    public bool HasAny => active.Count > 0;

    public event System.Action OnSynergiesChanged;

    public float Get(SynergyStat stat)
    {
        float total = 0f;
        foreach (var s in active)
            if (s.rule.stat == stat) total += s.rule.value * s.scale;
        return total;
    }

    public void SetActive(List<ActiveSynergy> next)
    {
        bool changed = active.Count != next.Count;
        for (int i = 0; i < next.Count && !changed; i++)
            changed = active[i].rule != next[i].rule || active[i].scale != next[i].scale || active[i].zone.kind != next[i].zone.kind;

        active.Clear();
        active.AddRange(next);
        if (!changed) return;
        Apply();
        OnSynergiesChanged?.Invoke();
    }

    private void Apply()
    {
        var stats = GetComponent<TurretStats>();
        if (stats != null) stats.RecalculateStats();

        var banner = GetComponent<WarBannerAura>();
        if (banner != null) banner.ExtraRadiusCells = Get(SynergyStat.AuraRadius);

        var warden = GetComponent<WardenAura>();
        if (warden != null) warden.RadiusMultiplier = 1f + Get(SynergyStat.ProtectionRadius);

        var rift = GetComponent<RiftCannonTurret>();
        if (rift != null) rift.ChargeRateMultiplier = 1f + Get(SynergyStat.RiftChargeRate);

        var guillotine = GetComponent<GuillotineTurret>();
        if (guillotine != null) guillotine.PercentMultiplier = 1f + Get(SynergyStat.PercentDamage);

        var reaper = GetComponent<ReaperTurret>();
        if (reaper != null) reaper.BonusMultiplier = 1f + Get(SynergyStat.EssenceBonus);
    }

    public string GetInfoLine()
    {
        if (active.Count == 0) return string.Empty;
        var sb = new System.Text.StringBuilder();
        foreach (var s in active)
        {
            if (sb.Length > 0) sb.Append('\n');
            int cells = s.zone.cells.Count;
            sb.Append($"Synergy ({SynergyRule.Label(s.zone.kind)}, {cells} {(cells == 1 ? "cell" : "cells")}): {s.Label}");
        }
        return sb.ToString();
    }
}
