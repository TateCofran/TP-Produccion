using System.Collections.Generic;
using TMPro;
using UnityEngine;

/// <summary>Frames over cells and texts over turrets, for the previews. Reuses its objects.</summary>
public sealed class SynergyOverlay
{
    private const float FrameHalf = 0.45f;
    private const float SurfaceY = 0.12f;
    private const float FontSize = 4f;
    // On a screen of 720 lines, whatever the zoom is
    private const float LabelPixels = 24f, Gap = 4f, Margin = 12f;

    private readonly Transform parent;
    private readonly int layer;
    private readonly List<LineRenderer> frames = new();
    private readonly List<TextMeshPro> labels = new();
    private readonly List<Vector3> anchors = new();
    private readonly List<Rect> taken = new();
    private Material material;
    private int frameCount, labelCount;

    public int Frames => frameCount;
    public int Labels => labelCount;
    public string TextAt(int i) => labels[i].text;

    public SynergyOverlay(Transform parent, int layer)
    {
        this.parent = parent;
        this.layer = layer;
    }

    public void Clear()
    {
        for (int i = 0; i < frameCount; i++) if (frames[i] != null) frames[i].enabled = false;
        for (int i = 0; i < labelCount; i++) if (labels[i] != null) labels[i].gameObject.SetActive(false);
        frameCount = labelCount = 0;
        anchors.Clear();
    }

    public void Frame(Vector3 cell, Color color, float width = 0.06f)
    {
        if (frameCount == frames.Count) frames.Add(CreateFrame());
        var line = frames[frameCount++];
        Vector3 p = cell + Vector3.up * SurfaceY;
        line.SetPosition(0, p + new Vector3(-FrameHalf, 0f, -FrameHalf));
        line.SetPosition(1, p + new Vector3(-FrameHalf, 0f, FrameHalf));
        line.SetPosition(2, p + new Vector3(FrameHalf, 0f, FrameHalf));
        line.SetPosition(3, p + new Vector3(FrameHalf, 0f, -FrameHalf));
        line.startColor = line.endColor = color;
        line.widthMultiplier = width;
        line.enabled = true;
    }

    public void Label(Vector3 position, string text, Color color)
    {
        if (labelCount == labels.Count) labels.Add(CreateLabel());
        var label = labels[labelCount++];
        label.text = text;
        label.color = color;
        label.gameObject.SetActive(true);
        label.ForceMeshUpdate();
        anchors.Add(position);
    }

    /// <summary>Call it every frame: keeps the size on the screen, and moves up the texts that would cover others.</summary>
    /// <param name="other">A text that is not of the overlay and that must stay clear.</param>
    public void Layout(Camera camera, TextMeshPro other = null)
    {
        if (camera == null || labelCount == 0) return;
        taken.Clear();
        float unit = camera.pixelHeight / 720f;
        if (other != null && other.isActiveAndEnabled)
        {
            var b = other.renderer.bounds;
            Vector2 min = camera.WorldToScreenPoint(b.min), max = min;
            for (int i = 1; i < 8; i++)
            {
                Vector2 corner = camera.WorldToScreenPoint(new Vector3((i & 1) != 0 ? b.max.x : b.min.x, (i & 2) != 0 ? b.max.y : b.min.y, (i & 4) != 0 ? b.max.z : b.min.z));
                min = Vector2.Min(min, corner);
                max = Vector2.Max(max, corner);
            }
            taken.Add(Rect.MinMaxRect(min.x, min.y, max.x, max.y));
        }

        for (int i = 0; i < labelCount; i++)
        {
            Vector3 at = camera.WorldToScreenPoint(anchors[i]);
            bool ahead = at.z > camera.nearClipPlane;
            labels[i].enabled = ahead;
            if (!ahead) continue;

            float pixel = camera.orthographic
                ? 2f * camera.orthographicSize / camera.pixelHeight
                : 2f * at.z * Mathf.Tan(camera.fieldOfView * 0.5f * Mathf.Deg2Rad) / camera.pixelHeight;
            // A 3D text of size 10 is one unit high
            float scale = LabelPixels * unit * pixel / (FontSize * 0.1f);
            Vector2 size = labels[i].GetPreferredValues() * (scale / pixel);
            var rect = new Rect((Vector2)at - size * 0.5f, size);
            rect.x = Mathf.Clamp(rect.x, Margin * unit, Mathf.Max(Margin * unit, camera.pixelWidth - Margin * unit - size.x));
            for (int k = 0; k < taken.Count; k++)
            {
                if (!taken[k].Overlaps(rect)) continue;
                rect.y = taken[k].yMax + Gap * unit;
                k = -1; // it may cover one that was already checked. It always goes up, so it ends
            }
            float top = camera.pixelHeight - Margin * unit - size.y;
            if (rect.y > top)
            {
                // No room above: it goes down until it finds a place
                rect.y = top;
                for (int k = 0; k < taken.Count; k++)
                {
                    if (!taken[k].Overlaps(rect)) continue;
                    rect.y = taken[k].yMin - Gap * unit - size.y;
                    k = -1;
                }
            }
            taken.Add(rect);

            var t = labels[i].transform;
            t.SetPositionAndRotation(camera.ScreenToWorldPoint(new Vector3(rect.center.x, rect.center.y, at.z)), camera.transform.rotation);
            t.localScale = Vector3.one * scale;
        }
    }

    /// <summary>Same letters as the damage numbers: with an outline, they read well over any ground.</summary>
    public static void Style(TextMeshPro text)
    {
        if (UiKit.TitleFont != null) text.font = UiKit.TitleFont;
        var outlined = FeedbackSettings.Current.damageTextMaterial;
        if (outlined != null) text.fontSharedMaterial = outlined;
    }

    private LineRenderer CreateFrame()
    {
        var go = new GameObject("SynergyFrame") { layer = layer };
        go.transform.SetParent(parent, false);
        var line = go.AddComponent<LineRenderer>();
        line.useWorldSpace = true;
        line.loop = true;
        line.positionCount = 4;
        line.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        if (material == null) material = new Material(Shader.Find("Sprites/Default")) { hideFlags = HideFlags.DontSave };
        line.sharedMaterial = material;
        return line;
    }

    private TextMeshPro CreateLabel()
    {
        var go = new GameObject("SynergyLabel") { layer = layer };
        go.transform.SetParent(parent, false);
        var text = go.AddComponent<TextMeshPro>();
        text.alignment = TextAlignmentOptions.Center;
        text.textWrappingMode = TextWrappingModes.NoWrap;
        text.fontSize = FontSize;
        Style(text);
        text.sortingOrder = 10;
        return text;
    }
}
