using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using Object = UnityEngine.Object;

/// <summary>Draw of the tile and turret choices. Every piece weighs 1, plus what the active runes add to it.</summary>
public static class OfferDraw
{
    private static readonly ModifierStat[] OddsStats =
    {
        ModifierStat.DamageTileOdds, ModifierStat.SlowTileOdds, ModifierStat.StunTileOdds,
        ModifierStat.BestTurretOdds, ModifierStat.MortalTurretOdds, ModifierStat.ShadowTurretOdds, ModifierStat.ForkTileOdds,
    };

    public static float Weight(Object piece)
    {
        float weight = 1f;
        foreach (var stat in OddsStats)
        {
            float extra = GameModifiersManager.Stat(stat);
            if (extra > 0f && Favors(stat, piece)) weight += extra;
        }
        return weight;
    }

    private static bool Favors(ModifierStat stat, Object piece)
    {
        var turret = piece as TurretDataSO;
        return stat switch
        {
            ModifierStat.DamageTileOdds => HasEffect(piece, TileEffectKind.Dps),
            ModifierStat.SlowTileOdds => HasEffect(piece, TileEffectKind.Slow),
            ModifierStat.StunTileOdds => HasEffect(piece, TileEffectKind.Stun),
            ModifierStat.ForkTileOdds or ModifierStat.ForkGuaranteed => piece is TileLayout tile && tile.ExtraLanes > 0,
            ModifierStat.MortalTurretOdds => turret != null && turret.affinity == WorldAffinity.Normal,
            ModifierStat.ShadowTurretOdds => turret != null && turret.affinity == WorldAffinity.Other,
            ModifierStat.BestTurretOdds or ModifierStat.SignatureTurret => turret != null && turret == BestTurret(),
            _ => false
        };
    }

    private static bool HasEffect(Object piece, TileEffectKind kind) => piece is TileLayout tile && ModifierSO.TileHasAnyEffect(tile, new[] { kind });

    /// <summary>Placed turret with the highest level, then with more copies. Only the ones that can be offered.</summary>
    public static TurretDataSO BestTurret()
    {
        if (TurretManager.Existing == null) return null;
        var levels = Object.FindFirstObjectByType<TurretDupeSystem>();
        TurretDataSO best = null;
        int bestLevel = 0, bestCopies = 0;
        foreach (var data in PlacedTurrets())
        {
            if (!RunLoadout.ContainsTurret(data)) continue;
            var progress = levels != null ? levels.GetTurretLevelData(data) : null;
            int level = progress != null ? progress.currentLevel : 1, copies = progress != null ? progress.currentDupes : 0;
            if (best != null && (level < bestLevel || level == bestLevel && copies <= bestCopies)) continue;
            (best, bestLevel, bestCopies) = (data, level, copies);
        }
        return best;
    }

    /// <summary>Types on the board, without repeating them.</summary>
    public static List<TurretDataSO> PlacedTurrets()
    {
        var found = new List<TurretDataSO>();
        if (TurretManager.Existing == null) return found;
        foreach (var turret in TurretManager.Existing.GetAllTurrets())
            if (turret != null && turret.IsPlaced && turret.TryGetComponent<TurretDataHolder>(out var holder) && holder.turretDataSO != null && !found.Contains(holder.turretDataSO))
                found.Add(holder.turretDataSO);
        return found;
    }

    /// <summary>Takes count different pieces. random gives numbers from 0 to 1.</summary>
    public static List<T> Pick<T>(IEnumerable<T> from, int count, Func<double> random) where T : Object
    {
        var pool = from.Select(piece => (piece, weight: Weight(piece))).ToList();
        var picked = new List<T>();
        while (pool.Count > 0 && picked.Count < count)
        {
            double roll = random() * pool.Sum(p => p.weight);
            int i = 0;
            while (i < pool.Count - 1 && (roll -= pool[i].weight) >= 0) i++;
            picked.Add(pool[i].piece);
            pool.RemoveAt(i);
        }
        return picked;
    }

    /// <summary>With Endless Roads one of the choices is always a fork, in any position.</summary>
    public static List<TileLayout> PickTiles(List<TileLayout> pool, int count, Func<double> random)
    {
        var picked = Pick(pool, count, random);
        if (GameModifiersManager.Stat(ModifierStat.ForkGuaranteed) <= 0f || picked.Count == 0 || picked.Any(t => t.ExtraLanes > 0)) return picked;
        var fork = Pick(pool.Where(t => t.ExtraLanes > 0), 1, random);
        if (fork.Count > 0) picked[Math.Min(picked.Count - 1, (int)(random() * picked.Count))] = fork[0];
        return picked;
    }

    public static List<TurretDataSO> PickTurrets(List<TurretDataSO> pool, int count, Func<double> random)
    {
        var signature = Signature();
        if (signature == null || !pool.Contains(signature)) return Pick(pool, count, random);
        var picked = Pick(pool.Where(t => t != signature), count - 1, random);
        picked.Insert(0, signature);
        return picked;
    }

    /// <summary>Turret that is always offered, or null.</summary>
    private static TurretDataSO Signature() => GameModifiersManager.Stat(ModifierStat.SignatureTurret) > 0f ? BestTurret() : null;

    // --- What the cards say ---

    /// <summary>The label is inside its plate.</summary>
    public static void ShowFavored(TMPro.TMP_Text label, Object piece)
    {
        if (label == null) return;
        float weight = piece != null ? Weight(piece) : 1f;
        label.transform.parent.gameObject.SetActive(weight > 1f);
        label.text = "x" + weight.ToString("0.#", System.Globalization.CultureInfo.InvariantCulture);
    }

    private static ModifierEntry OddsEntry(ModifierSO mod) => mod.entries.Find(e => e != null && Array.IndexOf(OddsStats, e.stat) >= 0);

    private static bool IsTileStat(ModifierStat stat) => stat is ModifierStat.DamageTileOdds or ModifierStat.SlowTileOdds or ModifierStat.StunTileOdds or ModifierStat.ForkTileOdds;

    /// <summary>What is drawn by chance, without the Signature turret, and how many are taken.</summary>
    private static List<Object> DrawnPool(bool tiles, out int count)
    {
        var ui = Object.FindFirstObjectByType<ShiftingWorldUI>();
        count = ui != null ? ui.OptionsCount(tiles) : 3;
        if (tiles) return new List<Object>(RunLoadout.Tiles);
        var signature = Signature();
        if (signature != null) count--;
        return RunLoadout.Turrets.Where(t => t != signature).ToList<Object>();
    }

    /// <summary>Pieces that the modifier makes more likely. Null when it does not change the draw.</summary>
    public static List<Object> Favored(ModifierSO mod)
    {
        if (mod.Affects(ModifierStat.SignatureTurret))
        {
            var best = BestTurret();
            return best != null ? new List<Object> { best } : new List<Object>();
        }
        if (mod.Affects(ModifierStat.ForkGuaranteed)) return RunLoadout.Tiles.Where(t => t.ExtraLanes > 0).ToList<Object>();
        var entry = OddsEntry(mod);
        return entry == null ? null : DrawnPool(IsTileStat(entry.stat), out _).Where(p => Favors(entry.stat, p)).ToList();
    }

    /// <summary>One more card, or new ones: both need pieces that are not on the cards yet.</summary>
    private static bool NeedsMorePieces(ModifierEntry entry) =>
        entry != null && entry.value > 0f && entry.stat is (ModifierStat.TileOptionsCount or ModifierStat.TurretOptionsCount or ModifierStat.TileRerolls);

    /// <summary>
    /// It would change nothing when no piece is favored, or when all of them are.
    /// The same goes for more cards when the collection has no more pieces to show.
    /// </summary>
    public static bool IsUseful(ModifierSO mod)
    {
        if (mod.entries.Count > 0 && mod.entries.TrueForAll(NeedsMorePieces))
        {
            var ui = Object.FindFirstObjectByType<ShiftingWorldUI>();
            return mod.entries.Exists(e =>
            {
                bool tiles = e.stat != ModifierStat.TurretOptionsCount;
                return (tiles ? RunLoadout.Tiles.Count : RunLoadout.Turrets.Count) > (ui != null ? ui.OptionsCount(tiles) : 3);
            });
        }
        var favored = Favored(mod);
        if (favored == null) return true;
        var entry = OddsEntry(mod);
        if (entry == null) return favored.Count > 0;
        int size = DrawnPool(IsTileStat(entry.stat), out int count).Count;
        return favored.Count > 0 && favored.Count < size && size > count;
    }

    /// <summary>Chance of seeing a favored piece in a choice, now and with the modifier. Null when it is not about odds.</summary>
    public static (float now, float then)? Odds(ModifierSO mod)
    {
        var entry = OddsEntry(mod);
        if (entry == null) return null;
        var pool = DrawnPool(IsTileStat(entry.stat), out int count);
        float Chance(float extra) => ChanceOf(pool.Select(p => Favors(entry.stat, p) ? (Weight(p) + extra, true) : (Weight(p), false)), count);
        return (Chance(0f), Chance(entry.value));
    }

    /// <summary>Chance that at least one of the hits is among count different pieces.</summary>
    public static float ChanceOf(IEnumerable<(float weight, bool hit)> pieces, int count)
    {
        float hits = 0f;
        // The others only matter by their weight
        var others = new SortedDictionary<float, int>();
        foreach (var (weight, hit) in pieces)
        {
            if (hit) hits += weight;
            else others[weight] = others.TryGetValue(weight, out int n) ? n + 1 : 1;
        }
        if (hits <= 0f) return 0f;

        var weights = others.Keys.ToArray();
        float Miss(int left)
        {
            if (left <= 0) return 1f;
            float total = hits + weights.Sum(w => w * others[w]), p = 0f;
            foreach (float w in weights)
            {
                int n = others[w];
                if (n == 0) continue;
                others[w] = n - 1;
                p += w * n / total * Miss(left - 1);
                others[w] = n;
            }
            return p;
        }
        return 1f - Miss(count);
    }
}
