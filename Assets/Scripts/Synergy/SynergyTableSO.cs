using System.Collections.Generic;
using UnityEngine;

public enum TileEffectKind
{
    Dps,
    Slow,
    Stun,
    Exposure,
    AntiHeal,
    WorldLockedSameWorld,
    Any
}

public enum SynergyStat
{
    FireRate,
    Damage,
    BurnDuration,
    DamageVsStunned,
    DamageVsSlowed,
    EnergyOutput,
    AoeRadius,
    RiftChargeRate,
    AuraRadius,
    PercentDamage,
    EssenceBonus,
    ProtectionRadius
}

[System.Serializable]
public class SynergyRule
{
    public TurretType turret;
    public TileEffectKind requiredEffect;
    [Tooltip("Optional second accepted effect (Mortar: Slow or Stun). Use Any to ignore.")]
    public TileEffectKind alternativeEffect = TileEffectKind.Any;
    public bool useAlternative;
    public SynergyStat stat;
    public float value;

    public bool Accepts(TileEffectKind kind)
    {
        if (requiredEffect == TileEffectKind.Any) return kind != TileEffectKind.WorldLockedSameWorld;
        if (kind == requiredEffect) return true;
        return useAlternative && kind == alternativeEffect;
    }

    public string EffectLabel
    {
        get
        {
            string a = Label(requiredEffect);
            return useAlternative ? $"{a} or {Label(alternativeEffect)}" : a;
        }
    }

    /// <summary>Only the number of LabelFor.</summary>
    public string ValueFor(float scale)
    {
        float v = value * scale;
        return stat switch
        {
            SynergyStat.RiftChargeRate or SynergyStat.PercentDamage => System.FormattableString.Invariant($"x{1f + v:0.##}"),
            SynergyStat.AuraRadius => System.FormattableString.Invariant($"+{v:0.##}"),
            _ => $"+{Mathf.FloorToInt(v * 100f + 0.501f)}%"
        };
    }

    /// <summary>What the bonus changes, in a few letters, with its pixel icon.</summary>
    public (string glyph, string name) StatLabel => stat switch
    {
        SynergyStat.FireRate => ("Clock", "Fire rate"),
        SynergyStat.Damage => ("Sword", "Damage"),
        SynergyStat.BurnDuration => ("Fire", "Burn time"),
        SynergyStat.DamageVsStunned => ("Sword", "Vs stunned"),
        SynergyStat.DamageVsSlowed => ("Sword", "Vs slowed"),
        SynergyStat.EnergyOutput => ("Bolt", "Energy"),
        SynergyStat.AoeRadius => ("Range", "Blast radius"),
        SynergyStat.RiftChargeRate => ("Clock", "Charge speed"),
        SynergyStat.AuraRadius => ("Range", "Aura cells"),
        SynergyStat.PercentDamage => ("Sword", "% damage"),
        SynergyStat.EssenceBonus => ("Core", "Essence"),
        SynergyStat.ProtectionRadius => ("Shield", "Protection radius"),
        _ => ("Up", stat.ToString())
    };

    /// <param name="scale">Size of the zone, see SynergyTableSO.BonusMultiplier.</param>
    public string LabelFor(float scale)
    {
        float v = value * scale;
        // 0.225 * 100 is 22.499 in float, and the player would read 22
        string percent = $"{Mathf.FloorToInt(v * 100f + 0.501f)}%";
        switch (stat)
        {
            case SynergyStat.FireRate: return System.FormattableString.Invariant($"+{percent} fire rate");
            case SynergyStat.Damage: return System.FormattableString.Invariant($"+{percent} damage");
            case SynergyStat.BurnDuration: return System.FormattableString.Invariant($"burn lasts +{percent}");
            case SynergyStat.DamageVsStunned: return System.FormattableString.Invariant($"+{percent} damage vs stunned");
            case SynergyStat.DamageVsSlowed: return System.FormattableString.Invariant($"+{percent} damage vs slowed");
            case SynergyStat.EnergyOutput: return System.FormattableString.Invariant($"+{percent} energy");
            case SynergyStat.AoeRadius: return System.FormattableString.Invariant($"+{percent} explosion radius");
            case SynergyStat.RiftChargeRate: return System.FormattableString.Invariant($"charge x{1f + v:0.##} faster");
            case SynergyStat.AuraRadius: return System.FormattableString.Invariant($"+{v:0.##} cell aura radius");
            case SynergyStat.PercentDamage: return System.FormattableString.Invariant($"percent damage x{1f + v:0.##}");
            case SynergyStat.EssenceBonus: return System.FormattableString.Invariant($"+{percent} essence bonus");
            case SynergyStat.ProtectionRadius: return System.FormattableString.Invariant($"+{percent} protection radius");
            default: return stat.ToString();
        }
    }

    public static string Label(TileEffectKind kind)
    {
        switch (kind)
        {
            case TileEffectKind.Dps: return "DPS";
            case TileEffectKind.AntiHeal: return "Anti-heal";
            case TileEffectKind.WorldLockedSameWorld: return "World-locked (same world)";
            case TileEffectKind.Any: return "any effect";
            default: return kind.ToString();
        }
    }
}

/// <summary>A rule that a turret is getting, and the zone that gives it.</summary>
public readonly struct ActiveSynergy
{
    public readonly SynergyRule rule;
    public readonly EffectZones.Zone zone;
    public readonly float scale;

    public ActiveSynergy(SynergyRule rule, EffectZones.Zone zone, float scale)
    {
        this.rule = rule; this.zone = zone; this.scale = scale;
    }

    public string Label => rule.LabelFor(scale);
}

/// <summary>What each clash does to the enemies that cross the border.</summary>
[System.Serializable]
public class ClashSettings
{
    [Header("Steam (DPS + Slow)")]
    [Range(0f, 1f)] public float steamDamageTaken = 0.25f;
    [Min(0f)] public float steamSeconds = 2f;

    [Header("Chain (Stun + Slow)")]
    [Min(0f)] public float chainStunSeconds = 0.5f;
    [Min(0f)] public float chainRadius = 2.5f;
    [Tooltip("Seconds before the same enemy starts or gets another chain.")]
    [Min(0.1f)] public float chainCooldown = 3f;

    [Header("Burst (DPS + Anti-heal)")]
    [Tooltip("Share of the maximum health of the one that dies.")]
    [Range(0f, 1f)] public float burstHealthShare = 0.2f;
    [Min(0f)] public float burstRadius = 1.5f;
    [Tooltip("It also explodes if it dies this long after leaving the border.")]
    [Min(0f)] public float burstSeconds = 1f;

    [Header("Cut (Stun + Anti-heal)")]
    [Min(0f)] public float cutRadius = 2.5f;
    [Min(0f)] public float cutSeconds = 4f;

    public string Describe(TileClash clash)
    {
        switch (clash)
        {
            case TileClash.Steam: return System.FormattableString.Invariant($"Steam: enemies take +{steamDamageTaken * 100f:0}% damage for {steamSeconds:0.#} s");
            case TileClash.Chain: return "Chain: the stun jumps to another enemy";
            case TileClash.Burst: return "Burst: enemies that die on it explode";
            case TileClash.Cut: return "Cut: enemies nearby cannot be healed";
            default: return string.Empty;
        }
    }
}

[CreateAssetMenu(menuName = "Synergy/Table", fileName = "SynergyTable")]
public class SynergyTableSO : ScriptableObject
{
    public List<SynergyRule> rules = new List<SynergyRule>();

    [Header("Size of the zone")]
    [Tooltip("Cells for the second size.")]
    [Min(1)] public int midZoneCells = 10;
    [Tooltip("Cells for the third size.")]
    [Min(1)] public int bigZoneCells = 20;
    [Tooltip("Multiplier of the bonus: small, second and third size.")]
    public float[] sizeBonus = { 1f, 1.5f, 2f };
    [Tooltip("For the turrets that take any effect: they find a big zone more easily.")]
    public float[] sizeBonusAny = { 1f, 1.25f, 1.5f };

    public ClashSettings clashes = new ClashSettings();

    [Header("Look")]
    public Material grassMaterial;
    public Material groundMaterial;
    public Material glowMaterial;
    public Material sparkMaterial;

    public float BonusMultiplier(SynergyRule rule, int tier)
    {
        var list = rule.requiredEffect == TileEffectKind.Any ? sizeBonusAny : sizeBonus;
        return list[Mathf.Clamp(tier, 0, list.Length - 1)];
    }

    public IEnumerable<SynergyRule> RulesFor(TurretType type)
    {
        foreach (var r in rules)
            if (r != null && r.turret == type) yield return r;
    }
}
