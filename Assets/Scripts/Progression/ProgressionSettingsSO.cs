using UnityEngine;

[CreateAssetMenu(menuName = "Progression/Progression Settings")]
public class ProgressionSettingsSO : ScriptableObject
{
    public const string ResourcePath = "ProgressionSettings";

    public UnlockTableSO unlockTable;
    public XpCurveSO xpCurve;
    [Tooltip("Used by the menu tooltips, where there is no SynergyService.")]
    public SynergyTableSO synergyTable;

    [Header("Milestones")]
    [Tooltip("XP added to both bars the first time each milestone is reached.")]
    [Min(0)] public int milestoneXp = 300;

    [Header("Collapse")]
    public CollapseTableSO collapseTable;

    [Header("UI")]
    [Tooltip("Shared effect and realm colors, read from code through EffectPaletteSO.Current.")]
    public EffectPaletteSO effectPalette;
    public TMPro.TMP_FontAsset uiFont;
    [Tooltip("Pixel font for titles and big numbers. When empty, the UI font is used in bold.")]
    public TMPro.TMP_FontAsset titleFont;

    [Header("Collection")]
    [Tooltip("Tiles and turrets that always stay on.")]
    [Min(1)] public int minPerColumn = 3;

    [Header("Fallback tiles")]
    [Tooltip("Tiles added to the options when no tile of the collection fits any exit, so the run never gets stuck.")]
    public TileLayout[] fallbackTiles = new TileLayout[0];

    private static ProgressionSettingsSO cached;

    public static ProgressionSettingsSO Instance
    {
        get
        {
            if (cached == null) cached = Resources.Load<ProgressionSettingsSO>(ResourcePath);
            return cached;
        }
    }
}
