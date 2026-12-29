using System.Collections.Generic;
using UnityEngine;

public enum DeathStyle { Basic, Sniper, Ballista, Mortar, Fire, Tesla, Rift, Purifier, Guillotine, Reaper }

/// <summary>How the pieces move once they leave the body.</summary>
public enum DeathMotion { Debris, Blast, Ash, Spark, Mote, Suck, Soul }

/// <summary>Order in which the voxels of the body go away.</summary>
public enum DeathOrder { Up, Down, Shot, FromHead, FromFeet, Inwards, Cut }

/// <summary>What each attack does to the body it kills. Same values as DEATHS in EnemyStudio/src/deathFx.js.</summary>
public sealed class DeathLook
{
    /// <summary>Part of the death animation where the body starts to go away.</summary>
    public float at;
    /// <summary>The animation stops there.</summary>
    public bool hold;
    /// <summary>Seconds that the body takes to go away, and seconds before that.</summary>
    public float time, wait;
    public DeathOrder order;
    /// <summary>0 = exact order, 1 = random.</summary>
    public float noise;
    /// <summary>Width of the edge that burns and of the burnt part behind it.</summary>
    public float edgeWidth, charWidth;
    public Color edge, hot, burnt, inner;
    public DeathMotion motion;
    public float force, lift;
    /// <summary>Metres that the hit moves the body.</summary>
    public float push;
    public float shake;
    public bool flash, split, core;

    private static Color Hex(int rgb) => new Color32((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb, 255);

    private static readonly Dictionary<DeathStyle, DeathLook> Looks = new()
    {
        [DeathStyle.Basic] = new DeathLook { at = 0.55f, time = 0.5f, order = DeathOrder.Shot, noise = 0.5f, edge = Hex(0x7fb4d8), hot = Hex(0xd8f4ff), edgeWidth = 0.05f, inner = Hex(0x2a2d36), motion = DeathMotion.Debris, force = 0.9f, lift = 1.2f, push = 0.12f },
        [DeathStyle.Sniper] = new DeathLook { at = 0.12f, time = 0.75f, order = DeathOrder.FromHead, noise = 0.18f, edge = Hex(0x1f9fd0), hot = Hex(0xc8f6ff), edgeWidth = 0.08f, inner = Hex(0x17405a), motion = DeathMotion.Debris, force = 3.4f, lift = 1.1f, push = 0.1f },
        [DeathStyle.Ballista] = new DeathLook { at = 0.1f, time = 0.36f, order = DeathOrder.Shot, noise = 0.25f, edge = Hex(0x8c6a48), hot = Hex(0xe8d2ac), edgeWidth = 0.05f, inner = Hex(0x33251b), motion = DeathMotion.Debris, force = 2.6f, lift = 1.9f, push = 0.4f },
        [DeathStyle.Mortar] = new DeathLook { at = 0f, hold = true, time = 0.16f, order = DeathOrder.FromFeet, noise = 0.3f, edge = Hex(0xff6a1a), hot = Hex(0xffe888), edgeWidth = 0.3f, burnt = Hex(0x2b2522), charWidth = 0.7f, inner = Hex(0x7a2408), motion = DeathMotion.Blast, force = 3f, lift = 4.6f },
        [DeathStyle.Fire] = new DeathLook { at = 0.3f, time = 1.15f, order = DeathOrder.Up, noise = 0.3f, edge = Hex(0xff6414), hot = Hex(0xffd23f), edgeWidth = 0.09f, burnt = Hex(0x241f1f), charWidth = 0.6f, inner = Hex(0xb8320a), motion = DeathMotion.Ash },
        [DeathStyle.Tesla] = new DeathLook { at = 0.1f, hold = true, time = 0.65f, order = DeathOrder.Up, noise = 0.92f, edge = Hex(0x19c8f0), hot = Hex(0xf0feff), edgeWidth = 0.12f, burnt = Hex(0x1c2c3c), charWidth = 0.3f, inner = Hex(0x1590c0), motion = DeathMotion.Spark, shake = 0.035f, flash = true },
        [DeathStyle.Rift] = new DeathLook { at = 0.15f, hold = true, time = 0.75f, order = DeathOrder.Inwards, noise = 0.22f, edge = Hex(0xc22cf0), hot = Hex(0xf6c8ff), edgeWidth = 0.1f, burnt = Hex(0x2a1040), charWidth = 0.35f, inner = Hex(0x5c1496), motion = DeathMotion.Suck, core = true },
        [DeathStyle.Purifier] = new DeathLook { at = 0.3f, time = 1.05f, order = DeathOrder.Down, noise = 0.25f, edge = Hex(0xffc83c), hot = Hex(0xfff8dc), edgeWidth = 0.14f, burnt = Hex(0xe8cc84), charWidth = 0.4f, inner = Hex(0xffe08a), motion = DeathMotion.Mote },
        [DeathStyle.Guillotine] = new DeathLook { at = 0.05f, hold = true, time = 0.85f, wait = 0.28f, order = DeathOrder.Cut, noise = 0.3f, edge = Hex(0xd80c1c), hot = Hex(0xffb4ba), edgeWidth = 0.09f, inner = Hex(0x7a1018), motion = DeathMotion.Debris, force = 0.3f, lift = 0.5f, split = true },
        [DeathStyle.Reaper] = new DeathLook { at = 0.3f, time = 0.95f, order = DeathOrder.Shot, noise = 0.3f, edge = Hex(0x1fb86a), hot = Hex(0xc8ffe4), edgeWidth = 0.09f, burnt = Hex(0x1b2b26), charWidth = 0.5f, inner = Hex(0x0e5a38), motion = DeathMotion.Soul },
    };

    public static DeathLook Of(DeathStyle style) => Looks[style];

    /// <summary>Damage with no known source (realm change, clashes between tiles) ends like the Basic Turret.</summary>
    public static DeathStyle StyleOf(Component source)
    {
        if (source == null) return DeathStyle.Basic;
        if (source is PathCellEffect cell)
        {
            foreach (var kind in cell.Kinds)
            {
                if (kind == TileEffectKind.Dps) return DeathStyle.Fire;
                if (kind == TileEffectKind.Stun) return DeathStyle.Tesla;
            }
            return DeathStyle.Basic;
        }
        var holder = source.GetComponentInParent<TurretDataHolder>();
        return holder != null && holder.turretDataSO != null ? StyleOf(holder.turretDataSO.turretType) : DeathStyle.Basic;
    }

    public static DeathStyle StyleOf(TurretType turret) => turret switch
    {
        TurretType.Sniper => DeathStyle.Sniper,
        TurretType.Ballista => DeathStyle.Ballista,
        TurretType.Mortar => DeathStyle.Mortar,
        TurretType.Fire => DeathStyle.Fire,
        TurretType.Tesla => DeathStyle.Tesla,
        TurretType.RiftCannon => DeathStyle.Rift,
        TurretType.Purifier => DeathStyle.Purifier,
        TurretType.Guillotine => DeathStyle.Guillotine,
        TurretType.Reaper => DeathStyle.Reaper,
        _ => DeathStyle.Basic,
    };
}
