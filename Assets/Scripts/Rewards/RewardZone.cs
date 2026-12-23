using UnityEngine;

/// <summary>A reward hidden in a fog cell. FogVoxelRenderer draws it (icon, beam and coloured fog).</summary>
[DisallowMultipleComponent]
public class RewardZone : MonoBehaviour
{
    public Bounds Bounds { get; private set; }
    public RewardType Reward { get; private set; }
    public int Amount { get; private set; }
    public Vector2Int GridIndex { get; private set; }
    public bool IsVisible { get; private set; }
    public RewardZoneKind Kind { get; private set; }
    public bool IsCursed => Kind == RewardZoneKind.Cursed;

    public void Setup(Vector2Int gridIndex, Vector3 center, float size, float height, RewardType reward, int amount, RewardZoneKind kind)
    {
        Kind = kind;
        GridIndex = gridIndex;
        Reward = reward;
        Amount = amount;
        IsVisible = false;
        Bounds = new Bounds(new Vector3(center.x, 0f, center.z), new Vector3(size, 1000f, size));
        transform.position = new Vector3(center.x, height, center.z);
    }

    public void SetVisible(bool visible) => IsVisible = visible;
}
