using System.Linq;
using TMPro;
using UnityEditor;
using UnityEngine;
using UnityEngine.TextCore.LowLevel;

/// <summary>Makes the fonts with the letters that the interface lacks, only with the ones that the translations use.
/// Run it again after adding texts: a test fails when a letter is missing.</summary>
public static class LetterFonts
{
    private const string SourcePath = "Assets/UI/Fonts/Fusion/fusion-pixel-12px-proportional-{0}.otf";
    private const string FontPath = "Assets/Resources/Localization/Font_{0}.asset";
    // Four times the 12 pixels that the letters are drawn with
    private const int PointSize = 48, Padding = 5;
    private static readonly Vector2Int[] Sizes = { new(512, 512), new(1024, 512), new(1024, 1024), new(2048, 1024), new(2048, 2048), new(4096, 2048) };

    [MenuItem("Tools/Shadow Realms/Rebuild letter fonts")]
    public static void Build()
    {
        foreach (var (language, source) in new[] { (Loc.Language.Chinese, "zh_hans"), (Loc.Language.Russian, "zh_hans"), (Loc.Language.Korean, "ko"), (Loc.Language.Japanese, "ja") })
            Build(language, source);
        AssetDatabase.SaveAssets();
    }

    private static void Build(Loc.Language language, string source)
    {
        string file = Loc.FileOf(language);
        string text = Resources.Load<TextAsset>("Localization/" + file).text + Loc.NameOf(language);
        string used = new(text.Where(c => c > 127).Concat(Enumerable.Range(32, 95).Select(c => (char)c)).Distinct().OrderBy(c => c).ToArray());
        var ttf = AssetDatabase.LoadAssetAtPath<Font>(string.Format(SourcePath, source));
        foreach (var size in Sizes)
        {
            var font = TMP_FontAsset.CreateFontAsset(ttf, PointSize, Padding, GlyphRenderMode.SDFAA, size.x, size.y, AtlasPopulationMode.Dynamic, false);
            font.TryAddCharacters(used, out string missing);
            // The ones the font doesn't have at all don't ask for a bigger atlas
            string left = new((missing ?? "").Where(c => ttf.HasCharacter(c)).ToArray());
            if (left.Length > 0 && size != Sizes[^1])
            {
                Object.DestroyImmediate(font.atlasTexture);
                Object.DestroyImmediate(font.material);
                Object.DestroyImmediate(font);
                continue;
            }
            // Static: playing in the editor doesn't rewrite it, and the build doesn't carry the whole source font
            font.atlasPopulationMode = AtlasPopulationMode.Static;
            string path = string.Format(FontPath, file);
            AssetDatabase.DeleteAsset(path);
            AssetDatabase.CreateAsset(font, path);
            font.atlasTexture.name = "Atlas";
            font.material.name = "Material";
            AssetDatabase.AddObjectToAsset(font.atlasTexture, font);
            AssetDatabase.AddObjectToAsset(font.material, font);
            EditorUtility.SetDirty(font);
            Debug.Log($"[LetterFonts] {file}: {font.characterTable.Count} letters in {size.x}x{size.y}" + (string.IsNullOrEmpty(missing) ? "" : ", the font lacks " + missing));
            return;
        }
    }
}
