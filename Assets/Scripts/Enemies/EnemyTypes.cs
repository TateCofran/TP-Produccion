/// <summary>What the order of <see cref="EnemyType"/> means: five types per zone, and then the ones of the final battle.</summary>
public static class EnemyTypes
{
    private const int PerZone = 5;

    /// <summary>Position inside a zone.</summary>
    private const int Minion = 0, Sprint = 1, Big = 2, MiniBoss = 3, Boss = 4;

    public static bool IsFinal(EnemyType type) => type >= EnemyType.FinalBoss;

    /// <summary>Zone where it belongs, from 1. The final battle counts as one more zone.</summary>
    public static int Zone(EnemyType type) => IsFinal(type) ? (int)EnemyType.FinalBoss / PerZone + 1 : (int)type / PerZone + 1;

    public static bool IsBoss(EnemyType type) => IsFinal(type) || (int)type % PerZone == Boss;
    public static bool IsMiniBoss(EnemyType type) => !IsFinal(type) && (int)type % PerZone == MiniBoss;
    public static bool IsMinion(EnemyType type) => !IsFinal(type) && (int)type % PerZone == Minion;
    /// <summary>Boss or mini boss.</summary>
    public static bool IsBig(EnemyType type) => IsBoss(type) || IsMiniBoss(type);

    /// <summary>Minion of a zone. After the last zone, the ones of the last.</summary>
    public static EnemyType MinionOf(int zone) => Of(zone, Minion);
    public static EnemyType SprintOf(int zone) => Of(zone, Sprint);
    public static EnemyType BigOf(int zone) => Of(zone, Big);

    private static EnemyType Of(int zone, int tier)
    {
        int last = (int)EnemyType.FinalBoss / PerZone;
        return (EnemyType)((UnityEngine.Mathf.Clamp(zone, 1, last) - 1) * PerZone + tier);
    }
}
