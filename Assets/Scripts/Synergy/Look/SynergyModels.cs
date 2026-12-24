using System.Collections.Generic;
using UnityEngine;
using C = TileColors;
using Mode = GlowMesh.Mode;

/// <summary>Meshes of a cell: the still part and the one that glows.</summary>
public sealed class SynergyModel
{
    public Mesh solid;
    public Mesh glow;
}

/// <summary>
/// The joined tiles, the ground around them, the clashes and the ornaments of the turrets. Port of
/// tileSynergy.js and tileTerrain.js from Enemy Studio: try the changes there first and then bring them here.
/// Directions follow EffectZones: 0 = -Z, 1 = +Z, 2 = +X, 3 = -X, and then the diagonals.
/// </summary>
public static class SynergyModels
{
    private const float U = VoxelGrid.Unit;
    private const int Top = 5; // height of the surface, in voxels

    // Half width of the channel at the side, and radius of the middle, by size of the zone
    private static readonly float[] Half = { 0f, 5f, 8.5f };
    private static readonly float[] Pool = { 6.5f, 8f, 11f };
    // Toward a clash it is always the same, so the two elements meet whatever their sizes are
    private const float ClashHalf = 6f;
    // How far the effect goes over the grass
    private static readonly float[] Spill = { 2.5f, 6f, 11f };

    private static readonly VoxelGrid Grid = new();

    private static float Hash(int x, int y = 0, int z = 0) => VoxelGrid.Hash(x, y, z);
    private static int Round(float v) => Mathf.FloorToInt(v + 0.5f);

    /// <summary>Everything but the grass keeps its colour in the Shadow realm, so it needs the other material.</summary>
    private static readonly bool[] NotGrass = BuildNotGrass();
    private static bool[] BuildNotGrass()
    {
        var list = new bool[C.Count];
        for (int i = 0; i < list.Length; i++) list[i] = i is not (C.Grass or C.GrassLight or C.GrassDark or C.Blade);
        return list;
    }

    // --- Ground (tileTerrain.js) --------------------------------------------
    private struct Theme
    {
        public int main, alt, joint, hot;
        public float hotRate;
    }

    private static Theme ThemeOf(TileEffectKind effect) => effect switch
    {
        TileEffectKind.Slow => new Theme { main = C.IceLight, alt = C.Snow, joint = C.IceDark },
        TileEffectKind.Stun => new Theme { main = C.Curb, alt = C.CurbLight, joint = C.Obsidian, hot = C.Bolt, hotRate = 0.2f },
        TileEffectKind.AntiHeal => new Theme { main = C.Obsidian, alt = C.ToxicDark, joint = C.Obsidian, hot = C.Toxic, hotRate = 0.3f },
        _ => new Theme { main = C.Obsidian, alt = C.Rock, joint = C.Obsidian, hot = C.Lava, hotRate = 0.45f }
    };

    private const int Rows = 6;
    private const float Stone = 32f / Rows;
    private static readonly int[] StoneMap = BuildStoneMap();

    private static int[] BuildStoneMap()
    {
        var map = new int[33 * 33];
        for (int x = 0; x < 33; x++) for (int z = 0; z < 33; z++) map[x * 33 + z] = StoneAt(x - 16, z - 16);
        return map;
    }

    private static int StoneAt(int x, int z)
    {
        float best = float.MaxValue;
        int id = 0;
        int cx = Mathf.FloorToInt(x / Stone), cz = Mathf.FloorToInt(z / Stone);
        for (int i = cx - 1; i <= cx + 1; i++)
            for (int j = cz - 1; j <= cz + 1; j++)
            {
                int a = (i % Rows + Rows) % Rows, b = (j % Rows + Rows) % Rows;
                float dx = x - (i + 0.4f + (Hash(a, b, 1) - 0.5f) * 0.6f) * Stone;
                float dz = (z - (j + 0.4f + (Hash(a, b, 2) - 0.5f) * 0.6f) * Stone) * 1.1f;
                float d = dx * dx + dz * dz;
                if (d >= best) continue;
                best = d;
                id = a * 100 + b;
            }
        return id;
    }

    private static void Soil(int x, int z)
    {
        bool edge = x == -16 || x == 15 || z == -16 || z == 15;
        for (int y = 0; y <= 3; y++)
        {
            if (y < 3 && !edge)
            {
                Grid.Hide(x, y, z);
                continue;
            }
            float h = Hash(x >> 1, y >> 1, z >> 1);
            Grid.Set(x, y, z, y < 2 ? h < 0.2f ? C.Dirt : C.Rock : h < 0.18f ? C.Rock : h > 0.85f ? C.DirtLight : C.Dirt);
        }
    }

    private static void ClearFrom(int x, int z, int from)
    {
        for (int y = from; y <= Top + 3; y++) Grid.Clear(x, y, z);
    }

    /// <summary>One voxel lower and bright.</summary>
    private static void Sink(GlowMesh glow, int x, int z, TileEffectKind effect, Mode mode)
    {
        ClearFrom(x, z, Top);
        Grid.Hide(x, Top - 1, z);
        glow.Floor(x, z, effect, mode);
    }

    // --- Path with an effect --------------------------------------------------
    /// <param name="same">Bit per side with the same effect.</param>
    /// <param name="clash">Bit per side that clashes.</param>
    public static SynergyModel Path(TileEffectKind effect, int same, int clash, int tier)
    {
        Grid.Reset();
        var glow = new GlowMesh();
        int sides = same | clash;
        var theme = ThemeOf(effect);

        for (int x = -16; x <= 15; x++)
            for (int z = -16; z <= 15; z++)
            {
                Soil(x, z);
                float d = Channel(x, z, sides, clash, tier);
                int paint = effect switch
                {
                    TileEffectKind.Slow => d < 0f ? C.IceLight : d < 1.6f ? C.Snow : -1,
                    TileEffectKind.Stun => d < 0f ? C.Obsidian : d < 1.4f ? C.Copper : -1,
                    TileEffectKind.AntiHeal => d < 1.6f ? C.ToxicDark : -1,
                    _ => d < 1.8f ? C.Obsidian : -1
                };
                if (paint >= 0)
                {
                    Grid.Fill(x, 4, z, x, 5, z, paint);
                    continue;
                }
                int id = StoneMap[(x + 16) * 33 + z + 16];
                int right = StoneMap[(x + 17) * 33 + z + 16], down = StoneMap[(x + 16) * 33 + z + 17];
                int next = right != id ? right : down;
                if (next == id) Grid.Fill(x, 4, z, x, 5, z, Hash(id, 5) < 0.38f ? theme.alt : theme.main);
                else Grid.Set(x, 4, z, Hash(Mathf.Min(id, next), Mathf.Max(id, next), 6) < theme.hotRate ? theme.hot : theme.joint);
            }

        for (int x = -16; x <= 15; x++)
            for (int z = -16; z <= 15; z++)
            {
                float d = Channel(x, z, sides, clash, tier);
                if (d >= 0f) continue;
                if (effect == TileEffectKind.Stun)
                {
                    if (Rail(x, z, sides, tier)) Sink(glow, x, z, effect, Mode.Flow);
                }
                else if (effect == TileEffectKind.Slow)
                {
                    // Big locked plates with the joint lit. Some miss a side, so it does not look like bricks
                    int row = (z + 16) / 8;
                    int shift = x + 16 + row % 2 * 6;
                    int col = shift / 11;
                    bool across = (z + 16) % 8 == 7 && Hash(col, 44, row) > 0.3f;
                    bool along = shift % 11 == 10 && Hash(col, 45, row) > 0.25f;
                    if ((across || along) && d < -1.5f) Sink(glow, x, z, effect, Mode.Flow);
                }
                else if (d < -3f && Hash(x >> 2, 43, z >> 2) > 0.9f && tier > 0)
                    Grid.Set(x, Top, z, effect == TileEffectKind.Dps ? C.Rock : C.ToxicDark); // floating crust
                else Sink(glow, x, z, effect, Mode.Flow);
            }

        Edges(effect, sides, tier);
        glow.CloseFloor(Top);
        Motes(glow, effect, sides, tier);
        return new SynergyModel { solid = Grid.Build($"Path_{effect}", true), glow = glow.Build($"PathGlow_{effect}") };
    }

    /// <summary>Distance to the channel: negative inside. At the side of the cell it has no noise, so it joins with the next one.</summary>
    private static float Channel(int x, int z, int sides, int clash, int tier)
    {
        float px = x + 0.5f, pz = z + 0.5f;
        float wobble = (Hash(x >> 1, 41, z >> 1) - 0.5f) * 3f;
        float d = Mathf.Sqrt(px * px + pz * pz) - Pool[tier] + wobble;
        for (int i = 0; i < 4; i++)
        {
            if ((sides & 1 << i) == 0) continue;
            var s = EffectZones.Sides[i];
            float along = px * s.x + pz * s.y;
            if (along < 0f) continue;
            float across = Mathf.Abs(s.x != 0 ? pz : px);
            float half = (clash & 1 << i) != 0 ? ClashHalf : Half[tier];
            d = Mathf.Min(d, across - half + wobble * Mathf.Max(0f, 1f - along / 11f));
        }
        return d;
    }

    /// <summary>Electric rails: a line per arm, and from four cells two more at the sides.</summary>
    private static bool Rail(int x, int z, int sides, int tier)
    {
        float px = x + 0.5f, pz = z + 0.5f;
        float r = Mathf.Max(Mathf.Abs(px), Mathf.Abs(pz));
        if (r > 3f && r < 5f) return true;
        if (r <= 3f) return r < 1f;
        for (int i = 0; i < 4; i++)
        {
            var s = EffectZones.Sides[i];
            if ((sides & 1 << i) == 0 || px * s.x + pz * s.y < 4f) continue;
            float across = Mathf.Abs(s.x != 0 ? pz : px);
            if (across < 1f || tier == 2 && across > 5f && across < 7f) return true;
        }
        return false;
    }

    /// <summary>Ornaments only where the zone ends. Between joined cells there is nothing.</summary>
    private static void Edges(TileEffectKind effect, int sides, int tier)
    {
        int tall = tier == 0 ? 0 : tier == 1 ? 1 : 3;
        foreach (int sx in new[] { -1, 1 })
            foreach (int sz in new[] { -1, 1 })
            {
                if ((sides & (sx < 0 ? 8 : 4)) != 0 || (sides & (sz < 0 ? 1 : 2)) != 0) continue;
                Corner(effect, sx, sz, tall);
            }
        if (tier == 0) return;

        var (low, high) = effect switch
        {
            TileEffectKind.Slow => (C.Snow, C.IceLight),
            TileEffectKind.Stun => (C.Copper, C.Bolt),
            TileEffectKind.AntiHeal => (C.ToxicDark, C.Toxic),
            _ => (C.Obsidian, C.Ember)
        };
        int deep = effect == TileEffectKind.Slow ? 2 : 1;
        for (int k = 0; k < 4; k++)
        {
            if ((sides & 1 << k) != 0) continue;
            var s = EffectZones.Sides[k];
            for (int t = -15; t <= 14; t++)
            {
                if (Mathf.Abs(t + 0.5f) < 8f) continue; // the way through stays free
                float h = Hash(t >> 1, "NSEW"[k], 47);
                if (h < 0.42f) continue;
                for (int i = 0; i < deep; i++)
                {
                    int o = s.x + s.y > 0 ? 14 - i : -15 + i;
                    int x = s.x != 0 ? o : t, z = s.x != 0 ? t : o;
                    int up = 1 + Round((h - 0.42f) * 2.4f * (tall + 0.6f)) - i;
                    if (up > 0) Grid.Fill(x, Top + 1, z, x, Top + up, z, low);
                    if (up > 2 && i == 0) Grid.Set(x, Top + up, z, high);
                }
            }
        }
    }

    private static void Corner(TileEffectKind effect, int sx, int sz, int tall)
    {
        void Box(int i0, int j0, int i1, int j1, int y0, int y1, int c)
        {
            for (int i = i0; i <= i1; i++)
                for (int j = j0; j <= j1; j++)
                {
                    int x = sx > 0 ? 14 - i : -15 + i, z = sz > 0 ? 14 - j : -15 + j;
                    Grid.Fill(x, Top + y0, z, x, Top + y1, z, c);
                }
        }

        switch (effect)
        {
            case TileEffectKind.Slow: // crystals
                Box(0, 0, 2, 2, 1, 4 + tall * 2, C.IceDark);
                Box(1, 1, 1, 1, 5 + tall * 2, 6 + tall * 2, C.IceLight);
                Box(3, 0, 4, 1, 1, 2 + tall, C.IceLight);
                Box(0, 3, 1, 4, 1, 3 + tall, C.IceLight);
                Box(3, 3, 3, 3, 1, 1, C.Snow);
                break;
            case TileEffectKind.Stun: // coil
                Box(0, 0, 3, 3, 1, 1, C.Obsidian);
                Box(1, 1, 2, 2, 2, 6 + tall * 2, C.Copper);
                Box(0, 0, 3, 3, 4 + tall, 4 + tall, C.Obsidian);
                Box(1, 1, 2, 2, 7 + tall * 2, 8 + tall * 2, C.Bolt);
                break;
            case TileEffectKind.AntiHeal: // bent thorns
                Box(0, 0, 1, 1, 1, 3 + tall * 2, C.ToxicDark);
                Box(1, 1, 2, 2, 3 + tall, 5 + tall * 2, C.ToxicDark);
                Box(2, 2, 2, 2, 6 + tall * 2, 7 + tall * 2, C.Toxic);
                Box(3, 0, 3, 0, 1, 3 + tall, C.ToxicDark);
                Box(0, 3, 0, 3, 1, 2 + tall, C.ToxicDark);
                break;
            default: // chimney
                Box(0, 0, 3, 3, 1, 2 + tall, C.Obsidian);
                Box(1, 1, 2, 2, 3 + tall, 3 + tall, C.Lava);
                Box(0, 0, 0, 0, 3 + tall, 4 + tall, C.Obsidian);
                Box(3, 1, 3, 1, 3 + tall, 3 + tall, C.Obsidian);
                Box(4, 1, 4, 1, 1, 1 + tall, C.Rock);
                break;
        }
    }

    private static void Motes(GlowMesh glow, TileEffectKind effect, int sides, int tier)
    {
        int count = effect == TileEffectKind.Stun ? 2 + tier : tier == 0 ? 3 : tier == 1 ? 6 : 11;
        var open = new List<Vector2Int>();
        for (int k = 0; k < 4; k++) if ((sides & 1 << k) != 0) open.Add(EffectZones.Sides[k]);
        float half = Half[tier] > 0f ? Half[tier] : 4f;
        for (int i = 0; i < count; i++)
        {
            float R(int n) => Hash(i, 51 + n, tier);
            var s = open.Count > 0 && R(0) > 0.3f ? open[i % open.Count] : default;
            float along = R(1) * 14f, off = (R(2) - 0.5f) * 2f * half;
            glow.Cube(GlowMesh.IndexOf(effect), Mode.Mote,
                new Vector4((s.x * along + (s.x != 0 ? 0f : off)) * U, (s.y * along + (s.y != 0 ? 0f : off)) * U, R(3), (0.045f + R(4) * 0.04f) * (1f + tier * 0.25f)),
                new Vector4(0.45f + R(5) * (0.35f + tier * 0.3f), 0f, 0f, 0f));
        }
    }

    // --- Grass next to a zone ---------------------------------------------------
    public struct Neighbour
    {
        public bool exists;
        public TileEffectKind effect;
        public int tier;
    }

    /// <param name="around">The eight cells around, in the order of EffectZones.Around.</param>
    /// <param name="links">Bit per cell that gives a bonus to the turret of this one.</param>
    public static SynergyModel Ground(Neighbour[] around, int links)
    {
        Grid.Reset();
        var glow = new GlowMesh();

        for (int x = -16; x <= 15; x++)
            for (int z = -16; z <= 15; z++)
            {
                Soil(x, z);
                float n = Hash(x >> 2, 1, z >> 2) * 0.6f + Hash(x >> 1, 2, z >> 1) * 0.4f;
                int color = n < 0.22f ? C.GrassDark : n > 0.74f ? C.GrassLight : C.Grass;
                if (Reach(around, x, z, out var near, out float left))
                {
                    float h = Hash(x >> 1, 73, z >> 1);
                    if (left >= 1.5f || h >= 0.5f) color = SpillColor(near.effect, h);
                }
                Grid.Fill(x, 4, z, x, 5, z, color);
            }

        // Short grass where nothing arrives
        for (int x = -15; x <= 14; x++)
            for (int z = -15; z <= 14; z++)
            {
                if (Reach(around, x, z, out _, out _) || links != 0 && Mathf.Max(Mathf.Abs(x), Mathf.Abs(z)) < 13 || Hash(x, 12, z) > 0.3f) continue;
                float h = Hash(x, 11, z);
                if (h < 0.045f)
                {
                    Grid.Fill(x, 6, z, x, 7, z, C.Blade);
                    Grid.Set(x + 1, 6, z, C.GrassLight);
                    Grid.Set(x, 6, z - 1, C.GrassLight);
                }
                else if (h < 0.08f) Grid.Set(x, 6, z, C.Blade);
            }

        for (int x = -15; x <= 14; x++)
            for (int z = -15; z <= 14; z++)
                if (Reach(around, x, z, out var near, out float left) && near.tier > 0) Remains(glow, x, z, near.effect, left);

        if (links != 0) TurretBase(glow, around, links);
        glow.CloseFloor(Top);
        return new SynergyModel { solid = Grid.Build("Ground", true, NotGrass), glow = glow.IsEmpty ? null : glow.Build("GroundGlow") };
    }

    /// <summary>The effect that goes deeper at this point, and how much it still has left.</summary>
    private static bool Reach(Neighbour[] around, int x, int z, out Neighbour best, out float left)
    {
        best = default;
        left = 0f;
        for (int k = 0; k < 8; k++)
        {
            var near = around[k];
            if (!near.exists) continue;
            var s = EffectZones.Around[k];
            float dx = s.x != 0 ? 16f - (x + 0.5f) * s.x : 0f;
            float dz = s.y != 0 ? 16f - (z + 0.5f) * s.y : 0f;
            float t = s.x != 0 && s.y != 0 ? 0f : Mathf.Abs(s.x != 0 ? z + 0.5f : x + 0.5f);
            float ragged = (Hash(x >> 1, 71, z >> 1) - 0.5f) * Spill[near.tier] * 0.7f * Mathf.Max(0f, 1f - t / 16f);
            float rest = Spill[near.tier] + ragged - Mathf.Sqrt(dx * dx + dz * dz);
            if (rest <= left) continue;
            left = rest;
            best = near;
        }
        return best.exists;
    }

    private static int SpillColor(TileEffectKind effect, float h)
    {
        var (a, b, c) = effect switch
        {
            TileEffectKind.Slow => (C.Snow, C.IceLight, C.Snow),
            TileEffectKind.Stun => (C.Rock, C.Obsidian, C.GrassDark),
            TileEffectKind.AntiHeal => (C.ToxicDark, C.GrassDark, C.Rock),
            _ => (C.Rock, C.Obsidian, C.Dirt)
        };
        return h < 0.55f ? a : h < 0.85f ? b : c;
    }

    private static void Remains(GlowMesh glow, int x, int z, TileEffectKind effect, float left)
    {
        float h = Hash(x, 75, z);
        switch (effect)
        {
            case TileEffectKind.Dps:
                if (Hash(x >> 1, 76, z >> 1) < 0.1f && left > 2f) Sink(glow, x, z, effect, Mode.Flow);
                else if (h < 0.012f) Grid.Fill(x, Top + 1, z, x, Top + 2, z, C.Obsidian);
                break;
            case TileEffectKind.Slow:
                if (h < 0.03f) Grid.Fill(x, Top + 1, z, x, Top + 1 + Round(h * 70f), z, C.IceLight);
                else if (Hash(x >> 1, 77, z >> 1) < 0.14f) Grid.Set(x, Top + 1, z, C.Snow);
                break;
            case TileEffectKind.Stun: // zigzag burns
                if ((x + (z >> 1) * 3 + ((z & 3) < 2 ? 0 : 2)) % 11 == 0 && left > 1.5f) Sink(glow, x, z, effect, Mode.Flow);
                break;
            case TileEffectKind.AntiHeal:
                if (h >= 0.028f) break;
                Grid.Fill(x, Top + 1, z, x, Top + 2 + Round(h * 60f), z, C.ToxicDark);
                if (h < 0.012f) Grid.Set(x, Top + 3 + Round(h * 60f), z, C.Toxic);
                break;
        }
    }

    /// <summary>A channel from each cell that gives the bonus to a frame around the turret.</summary>
    private static void TurretBase(GlowMesh glow, Neighbour[] around, int links)
    {
        var effects = new List<TileEffectKind>();
        for (int k = 0; k < 8; k++)
            if ((links & 1 << k) != 0 && !effects.Contains(around[k].effect)) effects.Add(around[k].effect);

        for (int x = -16; x <= 15; x++)
            for (int z = -16; z <= 15; z++)
            {
                float px = x + 0.5f, pz = z + 0.5f;
                float r = Mathf.Max(Mathf.Abs(px), Mathf.Abs(pz));
                int link = LinkAt(px, pz, links);
                if (link >= 0) Sink(glow, x, z, around[link].effect, Mode.Pull);
                else if (r > 9.9f && r < 11.9f)
                {
                    // With two effects, each one lights a half of the frame
                    int part = Mathf.FloorToInt((Mathf.Atan2(pz, px) / Mathf.PI + 1f) * effects.Count) % effects.Count;
                    Sink(glow, x, z, effects[part], Mode.Pull);
                }
                else if (r <= 12.9f)
                {
                    ClearFrom(x, z, Top + 1);
                    Grid.Fill(x, 4, z, x, Top, z, r > 11.9f || r > 8.9f && r < 9.9f ? C.Obsidian : C.Curb);
                    if (r > 11.9f && Mathf.Abs(Mathf.Abs(px) - Mathf.Abs(pz)) < 2f) Grid.Set(x, Top + 1, z, C.CurbLight);
                }
            }
    }

    private static int LinkAt(float x, float z, int links)
    {
        for (int k = 0; k < 8; k++)
        {
            if ((links & 1 << k) == 0) continue;
            var s = EffectZones.Around[k];
            float px = x * (s.x != 0 ? s.x : 1), pz = z * (s.y != 0 ? s.y : 1);
            bool on = s.x != 0 && s.y != 0 ? px > 9f && pz > 9f && Mathf.Abs(px - pz) < 2.6f
                : s.x != 0 ? px > 9f && Mathf.Abs(pz) < 2.6f : pz > 9f && Mathf.Abs(px) < 2.6f;
            if (on) return k;
        }
        return -1;
    }

    // --- Clash: a piece over the border, that runs along Z -------------------------
    public static SynergyModel Clash(TileClash kind)
    {
        Grid.Reset();
        var glow = new GlowMesh();
        var (plate, plateTop) = kind switch
        {
            TileClash.Steam => (C.Obsidian, C.Rock),
            TileClash.Chain => (C.IceDark, C.IceLight),
            TileClash.Burst => (C.Obsidian, C.ToxicDark),
            _ => (C.Obsidian, C.Copper)
        };
        for (int i = 0; i < 6; i++)
        {
            int wide = 1 + i % 2;
            Grid.Fill(-1 - wide, Top, -12 + i * 4, wide, Top + 1, -10 + i * 4, i % 2 == 1 ? plate : plateTop);
        }

        switch (kind)
        {
            case TileClash.Steam:
                for (int i = 0; i < 9; i++) glow.Cube(GlowMesh.Steam, Mode.Puff, new Vector4(i, i % 3 - 1, 0f, 0f), default);
                break;

            case TileClash.Chain:
                int[] tall = { 9, 15, 11 };
                for (int i = 0; i < 3; i++)
                {
                    int z = -10 + i * 9, h = tall[i];
                    Grid.Fill(-2, Top + 1, z - 1, 1, Top + h - 3, z + 2, C.IceDark);
                    Grid.Fill(-1, Top + h - 2, z, 0, Top + h, z + 1, C.IceLight);
                    Grid.Fill(-1, Top + h + 1, z, 0, Top + h + 2, z + 1, C.Bolt);
                }
                for (int i = 0; i < 2; i++)
                    for (int j = 0; j < 3; j++)
                        glow.Cube(2, Mode.BoltAlong, new Vector4((Top + tall[i] + 2) * U, (-9 + i * 9) * U, (Top + tall[i + 1] + 2) * U, i * 9 * U), new Vector4(j, i, 0f, 0f));
                for (int j = 0; j < 4; j++) glow.Cube(2, Mode.BoltAcross, new Vector4(j, 0f, 0f, 0f), default);
                break;

            case TileClash.Burst:
                for (int i = 0; i < 3; i++)
                {
                    glow.Cube(3, Mode.Bubble, new Vector4(i, 0f, 0f, 0f), default);
                    for (int j = 0; j < 6; j++) glow.Cube(0, Mode.Spark, new Vector4(i, j, 0f, 0f), default);
                }
                break;

            default:
                foreach (int z in new[] { -11, 8 })
                {
                    Grid.Fill(-2, Top + 1, z, 1, Top + 3, z + 3, C.ToxicDark);
                    Grid.Fill(-1, Top + 4, z + 1, 0, Top + 9, z + 2, C.Toxic);
                    Grid.Fill(-2, Top + 7, z, 1, Top + 7, z + 3, C.Copper);
                    Grid.Fill(-1, Top + 10, z + 1, 0, Top + 11, z + 2, C.Bolt);
                }
                for (int ring = 0; ring < 2; ring++)
                    for (int j = 0; j < 4; j++) glow.Cube(ring == 1 ? 2 : 3, Mode.Ring, new Vector4(ring, j, 0f, 0f), default);
                break;
        }
        return new SynergyModel { solid = Grid.Build($"Clash_{kind}", false), glow = glow.Build($"ClashGlow_{kind}") };
    }

    // --- Ornaments of a turret ------------------------------------------------------
    /// <param name="tier">Adds cubes that turn around (0, 2 or 4), to read the size of the bonus from far away.</param>
    public static SynergyModel Turret(IReadOnlyList<TileEffectKind> effects, int tier)
    {
        Grid.Reset();
        var glow = new GlowMesh();
        var corners = new[] { new Vector2Int(-1, -1), new Vector2Int(1, 1), new Vector2Int(1, -1), new Vector2Int(-1, 1) };
        for (int i = 0; i < 4; i++)
        {
            int sx = corners[i].x, sz = corners[i].y;
            var effect = effects[i % effects.Count];
            float seed = i * 1.7f;
            int Mir(int v, int s) => s > 0 ? v : -1 - v;
            void Box(int x0, int y0, int z0, int x1, int y1, int z1, int c) => Grid.Fill(Mir(x0, sx), y0, Mir(z0, sz), Mir(x1, sx), y1, Mir(z1, sz), c);
            float Cx(float v) => (v + 0.5f) * sx;
            float Cz(float v) => (v + 0.5f) * sz;
            void Piece(Mode mode, float x, float y, float z, float w, float h, float d, float k)
                => glow.Cube(GlowMesh.IndexOf(effect), mode, new Vector4(x * U, y * U, z * U, w * U), new Vector4(h * U, d * U, k, seed));

            switch (effect)
            {
                case TileEffectKind.Slow: // crystals that climb the base
                    Box(8, 0, 8, 11, 7, 11, C.IceDark);
                    Box(8, 8, 8, 10, 12, 10, C.IceLight);
                    Box(8, 13, 8, 9, 16, 9, C.Snow);
                    Box(12, 0, 7, 13, 4, 8, C.IceLight);
                    Box(7, 0, 12, 8, 6, 13, C.IceLight);
                    Piece(Mode.Crystal, Cx(9f), 20f, Cz(9f), 1.8f, 3.4f, 1.8f, 0f);
                    break;
                case TileEffectKind.Stun: // copper coil, with an arc to the next one
                    Box(8, 0, 8, 11, 1, 11, C.Obsidian);
                    Box(9, 2, 9, 10, 14, 10, C.Copper);
                    foreach (int y in new[] { 4, 7, 10 }) Box(8, y, 8, 11, y, 11, C.Copper);
                    Box(8, 15, 8, 11, 17, 11, C.Bolt);
                    bool flip = sx * sz > 0;
                    Piece(Mode.Arc, flip ? 0f : Cx(9.5f), 16.5f, flip ? Cz(9.5f) : 0f, flip ? 18f : 0.7f, 0.7f, flip ? 0.7f : 18f, i);
                    break;
                case TileEffectKind.AntiHeal: // roots with bulbs that beat
                    Box(8, 0, 8, 11, 2, 11, C.ToxicDark);
                    Box(9, 3, 9, 10, 9, 10, C.ToxicDark);
                    Box(7, 8, 8, 9, 11, 9, C.ToxicDark);
                    Box(12, 0, 8, 13, 2, 9, C.ToxicDark);
                    Box(8, 0, 12, 9, 4, 13, C.ToxicDark);
                    Piece(Mode.Bulb, Cx(8.5f), 13.5f, Cz(8.5f), 3.4f, 3.8f, 3.4f, 0f);
                    Piece(Mode.Bulb, Cx(8.5f), 5.8f, Cz(12.5f), 2f, 2.2f, 2f, 2f);
                    break;
                default: // brazier
                    Box(8, 0, 8, 11, 1, 11, C.Obsidian);
                    Box(9, 2, 9, 10, 8, 10, C.Rock);
                    Box(8, 9, 8, 11, 10, 11, C.Obsidian);
                    Box(9, 10, 9, 10, 10, 10, C.Lava);
                    for (int k = 0; k < 3; k++)
                        Piece(Mode.Flame, Cx(9.5f) + (k - 1) * 0.9f, 12.5f + k * 0.6f, Cz(9.5f), 2.4f - k * 0.5f, 4f - k, 2.4f - k * 0.5f, k);
                    break;
            }
        }
        for (int i = 0; i < tier * 2; i++)
            glow.Cube(GlowMesh.IndexOf(effects[i % effects.Count]), Mode.Orbit, new Vector4(i / (tier * 2f) * Mathf.PI * 2f, 0f, 0f, 0f), default);
        return new SynergyModel { solid = Grid.Build("TurretSynergy", false), glow = glow.Build("TurretSynergyGlow") };
    }
}
