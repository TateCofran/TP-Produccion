using System.Collections;
using UnityEngine;
using UnityEngine.UI;

namespace ShadowRealms.Hub
{
    /// <summary>Stone columns that cross the screen between two halls. The tabs stay over them.</summary>
    [DisallowMultipleComponent]
    public class HubWipe : MonoBehaviour
    {
        private const int Columns = 16;
        private const float CloseSeconds = 0.3f, OpenSeconds = 0.42f;
        private const float Spread = 0.45f; // how much later the last column goes

        private readonly RectTransform[] columns = new RectTransform[Columns];
        private float cover;
        private int side = 1;
        private bool opening;

        public static HubWipe Create(Canvas canvas)
        {
            var root = UiKit.Fill(canvas.transform, "HubWipe");
            root.SetAsFirstSibling();
            var wipe = root.gameObject.AddComponent<HubWipe>();
            for (int i = 0; i < Columns; i++)
            {
                var column = UiKit.Fill(root, "Column");
                UiKit.Slab(column, "Slab");
                // Light on the edge that moves
                bool up = i % 2 == 0;
                var edge = UiKit.Rect(column, "Edge", new Vector2(0f, up ? 1f : 0f), new Vector2(1f, up ? 1f : 0f), new Vector2(0f, up ? -9f : 0f), new Vector2(0f, up ? 0f : 9f));
                UiKit.Image(edge, i % 4 < 2 ? UiKit.NormalColor : UiKit.OtherColor);
                wipe.columns[i] = column;
            }
            wipe.Apply();
            root.gameObject.SetActive(false);
            return wipe;
        }

        /// <summary>Ends when the screen is covered. direction: 1 when the camera goes to the right.</summary>
        public IEnumerator Close(int direction)
        {
            gameObject.SetActive(true);
            opening = false;
            side = direction;
            while (cover < 1f)
            {
                cover = Mathf.Min(1f, cover + Mathf.Min(Time.unscaledDeltaTime, 0.05f) / CloseSeconds);
                Apply();
                yield return null;
            }
        }

        public void Open() => opening = true;

        private void Update()
        {
            if (!opening) return;
            cover = Mathf.Max(0f, cover - Mathf.Min(Time.unscaledDeltaTime, 0.05f) / OpenSeconds);
            Apply();
            if (cover > 0f) return;
            opening = false;
            gameObject.SetActive(false);
        }

        private void Apply()
        {
            for (int i = 0; i < Columns; i++)
            {
                float order = i / (Columns - 1f);
                // They come from where the camera goes, and the first ones to arrive are the last ones to leave
                if (side > 0) order = 1f - order;
                float k = Mathf.Clamp01((cover * (1f + Spread) - order * Spread));
                float height = k * k * (3f - 2f * k);
                bool up = i % 2 == 0;
                columns[i].anchorMin = new Vector2(i / (float)Columns, up ? 0f : 1f - height);
                columns[i].anchorMax = new Vector2((i + 1f) / Columns, up ? height : 1f);
                columns[i].gameObject.SetActive(height > 0.001f);
            }
        }
    }
}
