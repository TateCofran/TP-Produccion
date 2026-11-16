public static class WorldNames
{
    public const string Mortal = "Mortal Realm";
    public const string Shadow = "Shadow Realm";
    public const string MortalEssence = "Mortal Essence";
    public const string ShadowEssence = "Shadow Essence";

    public static string For(ShiftingWorldMechanic.World world) => world == ShiftingWorldMechanic.World.Normal ? Mortal : Shadow;

    public static string For(WorldAffinity affinity)
    {
        switch (affinity)
        {
            case WorldAffinity.Normal: return Mortal;
            case WorldAffinity.Other: return Shadow;
            default: return "Both realms";
        }
    }

    public static string Essence(bool mortal) => mortal ? MortalEssence : ShadowEssence;
}
