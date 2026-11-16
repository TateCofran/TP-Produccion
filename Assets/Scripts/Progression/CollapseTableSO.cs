using System.Collections.Generic;
using UnityEngine;

[CreateAssetMenu(menuName = "Progression/Collapse Table")]
public class CollapseTableSO : ScriptableObject
{
    [Min(0)] public int maxLevel = 10;

    [Header("Per level (cumulative)")]
    [Tooltip("Enemy health added per Collapse level (0.12 = +12%).")]
    [Min(0f)] public float enemyHealthPerLevel = 0.12f;
    [Tooltip("Enemy speed added per Collapse level (0.03 = +3%).")]
    [Min(0f)] public float enemySpeedPerLevel = 0.03f;
    [Tooltip("Essences gained added per Collapse level (0.1 = +10%).")]
    [Min(0f)] public float essencePerLevel = 0.10f;

    [Header("Milestone levels")]
    [Tooltip("Levels that add elite chance to every zone, including zone 1.")]
    public List<int> eliteBonusLevels = new List<int> { 3, 6, 9 };
    [Tooltip("Elite chance added at each elite bonus level (0.03 = +3 points).")]
    [Min(0f)] public float eliteChancePerBonus = 0.03f;
    [Tooltip("Levels that remove core max health.")]
    public List<int> coreHealthLevels = new List<int> { 5, 10 };
    [Min(0)] public int coreHealthLossPerLevel = 1;

    public int Clamp(int level) => Mathf.Clamp(level, 0, maxLevel);

    public float EnemyHealthBonus(int level) => enemyHealthPerLevel * Clamp(level);
    public float EnemySpeedBonus(int level) => enemySpeedPerLevel * Clamp(level);
    public float EssenceBonus(int level) => essencePerLevel * Clamp(level);
    public float EliteChanceBonus(int level) => eliteChancePerBonus * CountUpTo(eliteBonusLevels, level);
    public int CoreHealthLoss(int level) => coreHealthLossPerLevel * CountUpTo(coreHealthLevels, level);

    private int CountUpTo(List<int> levels, int level)
    {
        if (levels == null) return 0;
        int count = 0;
        int clamped = Clamp(level);
        foreach (int l in levels) if (l > 0 && l <= clamped) count++;
        return count;
    }

    public string Describe(int level)
    {
        if (level <= 0) return "No extra difficulty";
        var lines = new List<string>
        {
            $"Enemy health +{EnemyHealthBonus(level) * 100f:0}%",
            $"Enemy speed +{EnemySpeedBonus(level) * 100f:0}%",
            $"Essences +{EssenceBonus(level) * 100f:0}%"
        };
        float elite = EliteChanceBonus(level);
        if (elite > 0f) lines.Add($"Elite chance +{elite * 100f:0} points in every zone");
        int core = CoreHealthLoss(level);
        if (core > 0) lines.Add($"Core max health -{core}");
        return string.Join("\n", lines);
    }
}
