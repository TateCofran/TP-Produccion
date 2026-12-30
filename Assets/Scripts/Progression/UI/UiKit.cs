using System;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

public static class UiKit
{
    public static readonly Color Gold = new Color(1f, 0.78f, 0.2f, 1f);
    public static Color NormalColor => EffectPaletteSO.Current.mortal;
    public static Color OtherColor => EffectPaletteSO.Current.shadow;
    public static readonly Color PanelColor = new Color32(0x1d, 0x1b, 0x28, 255);
    public static readonly Color CardColor = new Color32(0x34, 0x32, 0x4a, 255);
    public static readonly Color CardHover = new Color32(0x46, 0x43, 0x5f, 255);
    public static readonly Color Ink = new Color32(0xf3, 0xef, 0xe2, 255);
    public static readonly Color Ink2 = new Color32(0xbc, 0xb8, 0xc9, 255);
    public static readonly Color DarkInk = new Color32(0x1b, 0x15, 0x05, 255);
    public static readonly Color Well = new Color32(0x0f, 0x0e, 0x17, 255);
    public static readonly Color Line = new Color(0.95f, 0.94f, 0.89f, 0.14f);
    public static readonly Color Good = new Color32(0x8f, 0xd6, 0x4f, 255);
    public static readonly Color Penalty = new Color32(0xff, 0xa2, 0x4d, 255);
    public static readonly Color Error = new Color32(0xff, 0x9a, 0x9b, 255);

    private static readonly System.Collections.Generic.Dictionary<string, Sprite> sprites = new();

    /// <summary>Block sprites in Resources/UI, drawn by UiSpriteBaker: frames, cubes, crystals, belts and pixel icons.</summary>
    public static Sprite Sprite(string name)
    {
        if (!sprites.TryGetValue(name, out var sprite) || sprite == null) sprites[name] = sprite = Resources.Load<Sprite>("UI/" + name);
        return sprite;
    }

    public static TMP_FontAsset Font => ProgressionSettingsSO.Instance != null ? ProgressionSettingsSO.Instance.uiFont : null;

    /// <summary>Jersey 15 when it is installed. Its letters are narrow, so the body font needs a smaller size to fit in the same place.</summary>
    public static TMP_FontAsset TitleFont => ProgressionSettingsSO.Instance != null ? ProgressionSettingsSO.Instance.titleFont : null;

    /// <summary>Frame made of blocks: Slab, SlabGold, SlabMortal, SlabShadow, Block, BlockGold, BlockLocked, Crate, Bone or Gold.</summary>
    public static Image Slab(RectTransform rt, string sprite, bool raycast = false) => Slab(Image(rt, Color.white, raycast), sprite);

    public static Image Slab(Image img, string sprite)
    {
        img.sprite = Sprite(sprite);
        img.type = UnityEngine.UI.Image.Type.Tiled;
        img.pixelsPerUnitMultiplier = 1f / VoxelArt.Block;
        return img;
    }

    /// <summary>Flat color with stepped corners.</summary>
    public static Image Round(Image img)
    {
        img.sprite = Sprite("Round");
        img.type = UnityEngine.UI.Image.Type.Sliced;
        img.pixelsPerUnitMultiplier = 1f / VoxelArt.Block;
        return img;
    }

    public static Image Box(RectTransform rt, Color color, bool raycast = false) => Round(Image(rt, color, raycast));

    /// <summary>Outline of one block over the whole parent, ignored by its layout.</summary>
    public static Image Frame(RectTransform parent, Color color)
    {
        var rt = Fill(parent, "Frame");
        rt.gameObject.AddComponent<LayoutElement>().ignoreLayout = true;
        var img = Round(Image(rt, color));
        img.sprite = Sprite("Frame");
        return img;
    }

    public static Image Glyph(Transform parent, string sprite, Color color, float size)
    {
        var rt = Sized(parent, sprite, new Vector2(size, size));
        Size(rt, size, size);
        var img = Image(rt, color);
        img.sprite = Sprite(sprite);
        img.preserveAspect = true;
        return img;
    }

    public static LayoutElement Size(Component c, float width, float height, float flexibleWidth = -1f)
    {
        if (!c.TryGetComponent<LayoutElement>(out var e)) e = c.gameObject.AddComponent<LayoutElement>();
        if (width >= 0f) e.minWidth = e.preferredWidth = width;
        if (height >= 0f) e.minHeight = e.preferredHeight = height;
        e.flexibleWidth = flexibleWidth;
        return e;
    }

    public static VerticalLayoutGroup Column(RectTransform rt, float spacing, int padX = 0, int padY = 0, bool fitHeight = false)
    {
        var g = rt.gameObject.AddComponent<VerticalLayoutGroup>();
        Setup(g, spacing, padX, padY);
        g.childForceExpandWidth = true;
        if (fitHeight) rt.gameObject.AddComponent<ContentSizeFitter>().verticalFit = ContentSizeFitter.FitMode.PreferredSize;
        return g;
    }

    public static HorizontalLayoutGroup Row(RectTransform rt, float spacing, TextAnchor align = TextAnchor.MiddleLeft, int padX = 0, int padY = 0)
    {
        var g = rt.gameObject.AddComponent<HorizontalLayoutGroup>();
        Setup(g, spacing, padX, padY);
        g.childAlignment = align;
        return g;
    }

    private static void Setup(HorizontalOrVerticalLayoutGroup g, float spacing, int padX, int padY)
    {
        g.spacing = spacing;
        g.padding = new RectOffset(padX, padX, padY, padY);
        g.childControlWidth = g.childControlHeight = true;
        g.childForceExpandWidth = g.childForceExpandHeight = false;
    }

    /// <summary>Vertical scroll area. Returns the content, which grows with its layout.</summary>
    public static RectTransform Scroll(RectTransform area)
    {
        Image(area, Color.clear, true);
        area.gameObject.AddComponent<RectMask2D>();
        var content = Rect(area, "Content", new Vector2(0f, 1f), Vector2.one, Vector2.zero, Vector2.zero);
        content.pivot = new Vector2(0.5f, 1f);
        content.gameObject.AddComponent<ContentSizeFitter>().verticalFit = ContentSizeFitter.FitMode.PreferredSize;
        var scroll = area.gameObject.AddComponent<ScrollRect>();
        scroll.content = content;
        scroll.viewport = area;
        scroll.horizontal = false;
        scroll.movementType = ScrollRect.MovementType.Clamped;
        scroll.scrollSensitivity = 40f;

        var track = Rect(area, "Scrollbar", new Vector2(1f, 0f), Vector2.one, new Vector2(-6f, 0f), Vector2.zero);
        var handle = Fill(track, "Handle");
        var bar = track.gameObject.AddComponent<Scrollbar>();
        bar.targetGraphic = Box(handle, new Color32(0x4a, 0x4a, 0x63, 255), true);
        bar.handleRect = handle;
        bar.direction = Scrollbar.Direction.BottomToTop;
        bar.navigation = new Navigation { mode = Navigation.Mode.None };
        scroll.verticalScrollbar = bar;
        scroll.verticalScrollbarVisibility = ScrollRect.ScrollbarVisibility.AutoHide;
        return content;
    }

    /// <summary>Block frames for a button. An empty normal frame only shows it on hover.</summary>
    public static void Skin(Button b, string normal, string hover)
    {
        var img = (Image)b.targetGraphic;
        img.overrideSprite = null; // the hover frame of the previous skin
        Slab(img, string.IsNullOrEmpty(normal) ? hover : normal);
        img.color = Color.white;
        b.navigation = new Navigation { mode = Navigation.Mode.None };
        if (string.IsNullOrEmpty(normal))
        {
            b.transition = Selectable.Transition.ColorTint;
            var c = ColorBlock.defaultColorBlock;
            c.normalColor = c.selectedColor = c.disabledColor = Color.clear;
            c.fadeDuration = 0f;
            b.colors = c;
            return;
        }
        img.canvasRenderer.SetColor(Color.white);
        b.transition = Selectable.Transition.SpriteSwap;
        b.spriteState = new SpriteState { highlightedSprite = Sprite(hover), pressedSprite = Sprite(hover), selectedSprite = Sprite(normal), disabledSprite = Sprite("BlockLocked") };
    }

    public static RectTransform Rect(Transform parent, string name, Vector2 anchorMin, Vector2 anchorMax, Vector2 offsetMin, Vector2 offsetMax)
    {
        var go = new GameObject(name, typeof(RectTransform));
        var rt = (RectTransform)go.transform;
        rt.SetParent(parent, false);
        rt.anchorMin = anchorMin;
        rt.anchorMax = anchorMax;
        rt.offsetMin = offsetMin;
        rt.offsetMax = offsetMax;
        return rt;
    }

    public static RectTransform Fill(Transform parent, string name) => Rect(parent, name, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);

    public static RectTransform Sized(Transform parent, string name, Vector2 size)
    {
        var rt = Rect(parent, name, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.zero);
        rt.sizeDelta = size;
        return rt;
    }

    public static Image Image(RectTransform rt, Color color, bool raycast = false)
    {
        var img = rt.gameObject.AddComponent<Image>();
        img.color = color;
        img.raycastTarget = raycast;
        return img;
    }

    public static TextMeshProUGUI Text(Transform parent, string name, string text, float size, TextAlignmentOptions align, Color color, bool bold = false)
    {
        var rt = Fill(parent, name);
        var t = rt.gameObject.AddComponent<TextMeshProUGUI>();
        if (Font != null) t.font = Font;
        if (bold) t.fontStyle = FontStyles.Bold;
        Loc.Attach(t);
        t.text = text;
        t.fontSize = size;
        t.alignment = align;
        t.color = color;
        t.raycastTarget = false;
        t.textWrappingMode = TextWrappingModes.Normal;
        return t;
    }

    /// <summary>Title or big number, with the size it has in Jersey 15.</summary>
    public static TextMeshProUGUI Title(Transform parent, string name, string text, float size, TextAlignmentOptions align, Color color)
    {
        var t = Text(parent, name, text, size, align, color);
        SetTitle(t, size);
        return t;
    }

    public static void SetTitle(TMP_Text t, float size)
    {
        bool own = TitleFont != null;
        t.font = own ? TitleFont : Font;
        t.fontStyle = own ? FontStyles.Normal : FontStyles.Bold;
        t.fontSize = own ? size : size * 0.72f;
    }

    public static Button Button(Transform parent, string name, string label, Vector2 size, Action onClick, bool primary = false)
    {
        var rt = Sized(parent, name, size);
        var b = rt.gameObject.AddComponent<Button>();
        b.targetGraphic = Image(rt, Color.white, true);
        Skin(b, primary ? "Gold" : "Block", primary ? "GoldHover" : "BlockHover");
        // The lower edge is the thickness of the block
        Text(rt, "Label", label, 22f, TextAlignmentOptions.Center, primary ? DarkInk : Ink, true).margin = new Vector4(0f, 0f, 0f, 8f);
        if (onClick != null) b.onClick.AddListener(() => onClick());
        return b;
    }

    /// <summary>A question over everything else. The safe answer is the highlighted one. Destroy what it returns to close it.</summary>
    /// <summary>Box over the screen with two answers, or only <paramref name="yes"/> if <paramref name="no"/> is null.</summary>
    public static GameObject Ask(Transform parent, string title, string text, string no, Action onNo, string yes, Action onYes)
    {
        var shade = Fill(parent, title);
        shade.gameObject.AddComponent<LayoutElement>().ignoreLayout = true;
        Image(shade, new Color(0f, 0f, 0f, 0.7f), true);

        var box = Sized(shade, "Box", new Vector2(900f, 420f));
        Slab(box, "Slab", true);
        Title(box, "Title", title, 48f, TextAlignmentOptions.Top, Ink).margin = new Vector4(0f, 36f, 0f, 0f);
        Text(box, "Text", text, 28f, TextAlignmentOptions.Center, Ink2).margin = new Vector4(48f, 90f, 48f, 130f);
        if (no != null) ((RectTransform)Button(box, "No", no, new Vector2(360f, 84f), onNo, true).transform).anchoredPosition = new Vector2(-200f, -136f);
        ((RectTransform)Button(box, "Yes", yes, new Vector2(360f, 84f), onYes, no == null).transform).anchoredPosition = new Vector2(no == null ? 0f : 200f, -136f);
        return shade.gameObject;
    }

    /// <summary>Bar that fills with whole cubes: CubeMortal, CubeShadow, CubeThreat, CubeGold, CubeInk...</summary>
    public static UiCubes Bar(RectTransform holder, string cubes)
    {
        Box(holder, Well);
        return UiCubes.Create(holder, cubes, VoxelArt.Block, VoxelArt.Block);
    }

    public static Image Essence(Transform parent, bool mortal, float size) => Glyph(parent, mortal ? "EssenceMortal" : "EssenceShadow", Color.white, size);

    public static Graphic Icon(Transform parent, string name, TileLayout tile, TurretDataSO turret, bool silhouette)
    {
        var rt = Fill(parent, name);
        Color tint = silhouette ? new Color(0.12f, 0.12f, 0.16f, 1f) : Color.white;
        if (tile != null)
        {
            var raw = rt.gameObject.AddComponent<RawImage>();
            raw.texture = TileIconGenerator.GetArt(tile);
            var fit = rt.gameObject.AddComponent<AspectRatioFitter>();
            fit.aspectRatio = (float)raw.texture.width / raw.texture.height;
            fit.aspectMode = AspectRatioFitter.AspectMode.FitInParent;
            raw.color = tint;
            raw.raycastTarget = false;
            return raw;
        }
        var img = rt.gameObject.AddComponent<Image>();
        img.sprite = turret != null ? turret.icon : null;
        img.preserveAspect = true;
        img.color = img.sprite != null ? tint : new Color(0.3f, 0.3f, 0.4f, 1f);
        img.raycastTarget = false;
        return img;
    }

    /// <summary>Box of the Progression and Collection tabs, under the row of tabs.</summary>
    public static RectTransform HubPanel(Transform parent, string name)
    {
        var rt = Rect(parent, name, new Vector2(0.5f, 0f), new Vector2(0.5f, 1f), new Vector2(-810f, 27f), new Vector2(810f, -117f));
        Slab(rt, "Slab", true);
        return rt;
    }

    /// <summary>Tint of the half that belongs to a realm.</summary>
    public static Color Half(Color tone) => new Color(tone.r, tone.g, tone.b, 0.035f);

    public static Canvas RootCanvasOf(Component c)
    {
        var canvas = c != null ? c.GetComponentInParent<Canvas>() : null;
        return canvas != null ? canvas.rootCanvas : null;
    }
}
