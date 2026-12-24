using System.Collections.Generic;
using System.Text;
using UnityEngine;

/// <summary>What a tile would do before it is placed: the zones it makes, the turrets that change and the clashes.</summary>
public sealed class TileSynergyPreview
{
    private static readonly Color Gain = Color.white;
    private static readonly Color Loss = new(0.62f, 0.66f, 0.72f, 1f);

    private readonly SynergyOverlay overlay;

    public SynergyOverlay Overlay => overlay;

    public TileSynergyPreview(Transform parent, int layer) => overlay = new SynergyOverlay(parent, layer);

    public void Hide() => overlay.Clear();

    public void Show(GridGenerator grid, TilePlacementInfo info)
    {
        overlay.Clear();
        var service = SynergyService.Instance;
        // A graft only adds plain road
        if (service == null || grid == null || info.layout == null || info.layout.GraftedCells != null) return;

        var kinds = new Dictionary<Vector2Int, TileEffectKind>(service.Kinds);
        var added = new Dictionary<Vector2Int, Vector3>();
        for (int y = 0; y < info.layout.gridHeight; y++)
            for (int x = 0; x < info.layout.gridWidth; x++)
            {
                var cell = new Vector2Int(x, y);
                if (!info.layout.IsPath(cell) || !EffectZones.TryKind(info.layout.GetPathModifiers(cell), out var kind)) continue;
                Vector3 world = grid.CellWorld(info, cell);
                kinds[service.CellOf(world)] = kind;
                added[service.CellOf(world)] = world;
            }
        if (added.Count == 0) return;

        var after = new EffectZones(kinds);
        ShowTurrets(service, after);
        ShowClashes(service, after, added);

        var palette = EffectPaletteSO.Current;
        var seen = new HashSet<EffectZones.Zone>();
        foreach (var cell in added.Keys)
        {
            var zone = after.At(cell);
            if (!seen.Add(zone)) continue;
            foreach (var c in zone.cells)
                overlay.Frame(added.TryGetValue(c, out var world) ? world : service.Paths[c].transform.position, palette.For(zone.kind));
        }
    }

    private void ShowTurrets(SynergyService service, EffectZones after)
    {
        foreach (var pair in service.Slots)
        {
            var slot = pair.Value;
            if (slot == null || !slot.IsOccupied || !slot.GetCurrentTurret().TryGetComponent<TurretDataHolder>(out var holder)) continue;
            var before = service.Evaluate(pair.Key, holder.turretDataSO, service.Zones);
            var now = service.Evaluate(pair.Key, holder.turretDataSO, after);
            if (!Compare(before, now, out string text, out bool better)) continue;
            Color color = better ? Gain : Loss;
            overlay.Frame(slot.transform.position, color, 0.09f);
            overlay.Label(slot.transform.position + Vector3.up * 1.9f, text, color);
        }
    }

    /// <summary>False when the turret stays the same.</summary>
    public static bool Compare(List<ActiveSynergy> before, List<ActiveSynergy> now, out string text, out bool better)
    {
        var sb = new StringBuilder();
        better = true;
        foreach (var s in now)
        {
            int old = before.FindIndex(b => b.rule == s.rule);
            if (old >= 0 && Mathf.Approximately(before[old].scale, s.scale)) continue;
            if (sb.Length > 0) sb.Append('\n');
            if (old < 0) sb.Append(s.Label);
            else
            {
                better &= s.scale > before[old].scale;
                sb.Append(Change(before[old].Label, s.Label));
            }
        }
        text = sb.ToString();
        return text.Length > 0;
    }

    /// <summary>"+15% fire rate" and "+30% fire rate" make "+15% to +30% fire rate".</summary>
    private static string Change(string before, string now)
    {
        string[] a = before.Split(' '), b = now.Split(' ');
        for (int i = 0; i < b.Length; i++)
            if (a[i] != b[i]) b[i] = $"{a[i]} to {b[i]}";
        return string.Join(" ", b);
    }

    private void ShowClashes(SynergyService service, EffectZones after, Dictionary<Vector2Int, Vector3> added)
    {
        var told = TileClash.None;
        foreach (var border in after.Borders())
        {
            var other = border.cell + border.dir;
            bool isNew = service.Zones.ClashBetween(border.cell, other) == TileClash.None;
            if (!isNew || (told & border.clash) != 0) continue;
            told |= border.clash;
            // One of the two is always new: a clash between old cells was already there
            Vector3 at = added.TryGetValue(border.cell, out var a) ? a : added[other];
            overlay.Label(at + Vector3.up * 1.2f, service.Table.clashes.Describe(border.clash), EffectPaletteSO.Current.For(after.At(border.cell).kind));
        }
    }
}
