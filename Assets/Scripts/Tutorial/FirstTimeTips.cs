using System;
using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// Explains each thing the first time it happens in a normal run, once per player. One tip at a time; it never stops the run.
/// </summary>
[DisallowMultipleComponent]
public class FirstTimeTips : MonoBehaviour
{
    public enum Tip
    {
        ShrineAwake, LairRaided, Graft, OpenLanes, Synergy, BigZone, Clash, TileLevel, TurretLevel,
        WrongRealm, CursedPack, Elite, Bounty, Boss, NewLand, FinalBattle
    }

    private const string Prefix = "Tip_", OffKey = "Tips_Off";
    private const float Seconds = 14f, Gap = 1.5f, PollSeconds = 0.5f, StaleSeconds = 40f;

    private readonly Queue<(Tip tip, float since)> waiting = new();
    private readonly HashSet<Tip> queued = new();
    private TutorialCard card;
    private float hideAt, nextPoll, nextTip;
    private EffectZones checkedZones;

    private ShiftingWorldMechanic mechanic;
    private TileDupeSystem tileDupes;
    private TurretDupeSystem turretDupes;
    private SpawnManager spawns;

    public static bool Off
    {
        get => PlayerPrefs.GetInt(OffKey, 0) == 1;
        set
        {
            PlayerPrefs.SetInt(OffKey, value ? 1 : 0);
            PlayerPrefs.Save();
        }
    }

    public static bool Seen(Tip tip) => PlayerPrefs.GetInt(Prefix + tip, 0) == 1;

    /// <summary>The tutorial starts from zero: its tips can be seen again.</summary>
    public static void ResetSeen()
    {
        foreach (Tip tip in Enum.GetValues(typeof(Tip))) PlayerPrefs.DeleteKey(Prefix + tip);
        PlayerPrefs.DeleteKey(OffKey);
        PlayerPrefs.Save();
    }

    public static (string title, string text) TextOf(Tip tip) => tip switch
    {
        Tip.ShrineAwake => ("Shrine awake", "It helps what is close to it for the rest of the run. Hover the shrine to see how far it reaches."),
        Tip.LairRaided => ("Lair raided", "The next boss comes out with 25% less health. Another lair will appear after it."),
        Tip.Graft => ("Graft", "This card doesn't extend the road. It opens a new exit on a tile that is already on the board."),
        Tip.OpenLanes => ("More than one road", "Enemies come out of every open end. In exchange, each extra lane fills both bars 10% faster. A Dead End closes one."),
        Tip.Synergy => ("Synergy", "This turret touches a road that makes it stronger. Click the turret to see the bonus."),
        Tip.BigZone => ("Big zone", "Ten joined cells of the same effect give their turrets a bigger bonus. At twenty it grows again."),
        Tip.Clash => ("Effects clash", "Two different roads touch. Enemies that cross that border take the reaction, in both realms."),
        Tip.TileLevel => ("Tile level up", "Every tile of this kind on the board is stronger now, and the next ones too."),
        Tip.TurretLevel => ("Turret level up", "Every turret of this kind on the board is stronger now, and the next ones too."),
        Tip.WrongRealm => ("Wrong realm", "That enemy only exists in the other realm. Press <b>{key:SwitchRealm}</b> to be able to hurt it."),
        Tip.CursedPack => ("Cursed pack", "The next wave brings a pack of elites, out of the exit closest to the red zone. The wave preview marks it in red."),
        Tip.Elite => ("Elite enemy", "It has an aura and one extra power, written in its name. It gives triple essence."),
        Tip.Bounty => ("Bounty", "This enemy carries extra essence. Kill it before it reaches the core, or it gets away."),
        Tip.Boss => ("Boss", "If it reaches the core the run is over. Beat it to choose a legendary modifier and open the next land."),
        Tip.NewLand => ("New land", "New enemies come with it. Your road, turrets and lit shrines stay. The shrines you didn't use fall, and new ones rise near your road."),
        Tip.FinalBattle => ("Final battle", "The King fights in both realms. When he splits, each half can only be hurt in its own: keep switching."),
        _ => (tip.ToString(), "")
    };

    private void Start()
    {
        mechanic = FindFirstObjectByType<ShiftingWorldMechanic>();
        tileDupes = FindFirstObjectByType<TileDupeSystem>();
        turretDupes = FindFirstObjectByType<TurretDupeSystem>();
        spawns = FindFirstObjectByType<SpawnManager>();

        if (ShrineSystem.Instance != null) ShrineSystem.Instance.OnActivated += HandleShrine;
        if (mechanic != null) mechanic.OnLanesChanged += HandleLanes;
        if (tileDupes != null) tileDupes.OnTileLevelUp += HandleTileLevel;
        if (turretDupes != null) turretDupes.OnTurretLevelUp += HandleTurretLevel;
        if (spawns != null) spawns.OnCursedPackChanged += HandleCursedPack;
        if (ZoneController.Instance != null) ZoneController.Instance.OnZoneChanged += HandleZone;
        EnemyHealth.OnAnyOutOfRealm += HandleOutOfRealm;
        Enemy.OnAnyEnemySpawned += HandleSpawned;
        BountyMarker.OnBountyStarted += HandleBounty;
    }

    private void OnDestroy()
    {
        if (ShrineSystem.Instance != null) ShrineSystem.Instance.OnActivated -= HandleShrine;
        if (mechanic != null) mechanic.OnLanesChanged -= HandleLanes;
        if (tileDupes != null) tileDupes.OnTileLevelUp -= HandleTileLevel;
        if (turretDupes != null) turretDupes.OnTurretLevelUp -= HandleTurretLevel;
        if (spawns != null) spawns.OnCursedPackChanged -= HandleCursedPack;
        if (ZoneController.Instance != null) ZoneController.Instance.OnZoneChanged -= HandleZone;
        EnemyHealth.OnAnyOutOfRealm -= HandleOutOfRealm;
        Enemy.OnAnyEnemySpawned -= HandleSpawned;
        BountyMarker.OnBountyStarted -= HandleBounty;
    }

    private static bool Quiet =>
        Off || BenchmarkScenario.Running || (TutorialManager.Instance != null && TutorialManager.Instance.IsRunning);

    public void Tell(Tip tip)
    {
        if (Quiet || queued.Contains(tip) || Seen(tip)) return;
        queued.Add(tip);
        waiting.Enqueue((tip, Time.unscaledTime));
    }

    private void HandleShrine(ShrineSystem.Placed p) => Tell(p.entry.kind == ShrineKind.BossLair ? Tip.LairRaided : Tip.ShrineAwake);
    private void HandleLanes(int lanes, float bonus) { if (lanes > 1) Tell(Tip.OpenLanes); }
    private void HandleTileLevel(TileLayout tile, TileLevelData level) => Tell(Tip.TileLevel);
    private void HandleTurretLevel(TurretDataSO turret, TurretLevelData level) => Tell(Tip.TurretLevel);
    private void HandleCursedPack() { if (spawns.PendingCursedPackSize > 0) Tell(Tip.CursedPack); }
    private void HandleZone(int zone) => Tell(WaveManager.IsFinalZone(zone) ? Tip.FinalBattle : Tip.NewLand);
    private void HandleOutOfRealm(Enemy enemy) { if (enemy != null && !enemy.IsInRealm()) Tell(Tip.WrongRealm); }
    private void HandleBounty(BountyMarker bounty) => Tell(Tip.Bounty);
    private void HandleSpawned(Enemy enemy)
    {
        if (enemy != null && enemy.IsBoss && enemy.Type != EnemyType.FinalBoss) Tell(Tip.Boss);
    }

    private void Update()
    {
        if (Quiet)
        {
            waiting.Clear();
            queued.Clear();
            if (card != null && card.Visible) card.Hide();
            return;
        }

        float now = Time.unscaledTime;
        if (now >= nextPoll)
        {
            nextPoll = now + PollSeconds;
            LookAround();
        }

        if (card != null && card.Visible)
        {
            if (GameTime.IsPaused) hideAt += Time.unscaledDeltaTime;
            else if (now >= hideAt) Close();
            return;
        }
        if (waiting.Count == 0 || GameTime.IsPaused || now < nextTip) return;
        var next = waiting.Dequeue();
        // Too late to know what it talks about: it will be told the next time it happens
        if (now - next.since > StaleSeconds) queued.Remove(next.tip);
        else Show(next.tip);
    }

    /// <summary>Things without an event of their own.</summary>
    private void LookAround()
    {
        if (!Known(Tip.Graft) && GameHud.Choices != null && GameHud.Choices.OffersGraft) Tell(Tip.Graft);

        if (!Known(Tip.Synergy) && TurretManager.Existing != null)
            foreach (var turret in TurretManager.Existing.GetAllTurrets())
                if (turret != null && turret.Synergy != null && turret.Synergy.HasAny)
                {
                    Tell(Tip.Synergy);
                    break;
                }

        if (!Known(Tip.Elite))
            foreach (var enemy in EnemyTracker.Enemies)
                if (enemy != null && enemy.TryGetComponent<EliteController>(out var elite) && elite.IsElite)
                {
                    Tell(Tip.Elite);
                    break;
                }

        var zones = SynergyService.Instance != null ? SynergyService.Instance.Zones : null;
        if (zones == null || zones == checkedZones) return;
        checkedZones = zones;
        if (!Known(Tip.Clash) && zones.Borders().Exists(b => b.clash != TileClash.None)) Tell(Tip.Clash);
        if (Known(Tip.BigZone)) return;
        foreach (var cell in zones.Cells)
            if (zones.At(cell).Tier > 0)
            {
                Tell(Tip.BigZone);
                break;
            }
    }

    private bool Known(Tip tip) => queued.Contains(tip) || Seen(tip);

    private void Show(Tip tip)
    {
        if (card == null) card = TutorialCard.Create("TipCard");
        if (card == null) return;
        PlayerPrefs.SetInt(Prefix + tip, 1);
        PlayerPrefs.Save();
        var (title, text) = TextOf(tip);
        card.Show(title, text, null, "Got it", Close, "No more tips", TurnOff);
        hideAt = Time.unscaledTime + Seconds;
    }

    private void Close()
    {
        card.Hide();
        nextTip = Time.unscaledTime + Gap;
    }

    private void TurnOff()
    {
        Off = true;
        card.Hide();
    }
}
