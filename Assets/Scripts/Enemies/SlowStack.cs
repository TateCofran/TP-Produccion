using System.Collections.Generic;

/// <summary>Slows on an enemy. The strongest one counts, and each one ends at its own time: a weak slow never extends a strong one.</summary>
public class SlowStack
{
    private readonly List<(float amount, float until)> slows = new();

    public int Count => slows.Count;

    public void Add(float amount, float until, float now)
    {
        for (int i = slows.Count - 1; i >= 0; i--)
        {
            var s = slows[i];
            if (s.until > now && s.amount >= amount && s.until >= until) return; // already covered
            if (s.until <= now || (s.amount <= amount && s.until <= until)) slows.RemoveAt(i);
        }
        slows.Add((amount, until));
    }

    public float At(float now)
    {
        float best = 0f;
        for (int i = 0; i < slows.Count; i++)
            if (slows[i].until > now && slows[i].amount > best) best = slows[i].amount;
        return best;
    }

    public void Clear() => slows.Clear();
}
