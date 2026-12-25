import { Router } from "express";
import { z } from "zod";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest, gameAction } from "../lib/http.js";
import { audit } from "../lib/audit.js";
import { hubManager } from "../services/hub/manager.js";
import {
  deleteGiftRule,
  getGiftRules,
  getPlayers,
  resetLeaderboard,
  saveGiftRule,
  setPlayerBlocked,
} from "../services/hub/store.js";
import { livestreamManager } from "../services/livestream/manager.js";

const router = Router();

const operatorOnly = [requireAdmin, requireRole("owner", "operator")] as const;

const sourceInfo = () => {
  const live = livestreamManager.getState();
  hubManager.updateSource({
    connected: live.status !== "disconnected",
    testMode: live.provider === "demo",
    liveUsername: live.provider === "demo" ? "DEMO" : live.provider === "bridge" ? "BRIDGE" : "",
  });
};

router.get(
  "/status",
  asyncHandler((_req, res) => {
    sourceInfo();
    res.json(hubManager.getSystemStatus());
  }),
);

router.get(
  "/snapshot",
  asyncHandler((_req, res) => {
    res.json(hubManager.getSnapshot());
  }),
);

// ---------------------------------------------------------------------------
// Điều khiển trận (admin)
// ---------------------------------------------------------------------------

const startSchema = z.object({
  mode: z.enum(["zombie-survival", "viewer-battle"]).optional(),
  subMode: z.enum(["solo", "team", "last-man-standing", "boss-battle", "endless"]).optional(),
  mapId: z.enum(["fantasy-forest", "village-forest", "dungeon", "sketch-town"]).optional(),
});

router.post(
  "/game/start",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = startSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Cấu hình khởi động không hợp lệ.");
    const mode = parsed.data.mode ?? hubManager.activeMode;
    audit(req.user!.id, "hub.start", parsed.data);
    hubManager.startGame(mode, parsed.data.subMode);
    if (parsed.data.mapId) hubManager.setMap(parsed.data.mapId);
    res.json(hubManager.getSystemStatus());
  }),
);

router.post(
  "/game/pause",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "hub.pause");
    hubManager.pauseGame();
    res.json(hubManager.getSystemStatus());
  }),
);

router.post(
  "/game/resume",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "hub.resume");
    hubManager.resumeGame();
    res.json(hubManager.getSystemStatus());
  }),
);

router.post(
  "/game/reset",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "hub.reset");
    hubManager.resetGame();
    res.json(hubManager.getSystemStatus());
  }),
);

router.post(
  "/game/switch",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = z.object({ mode: z.enum(["zombie-survival", "viewer-battle"]) }).safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Chế độ không hợp lệ.");
    audit(req.user!.id, "hub.switch", parsed.data);
    hubManager.switchMode(parsed.data.mode);
    res.json(hubManager.getSystemStatus());
  }),
);

router.post(
  "/game/speed",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = z.object({ speed: z.number().min(0.5).max(3) }).safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Tốc độ phải trong khoảng 0.5 - 3.");
    hubManager.setGameSpeed(parsed.data.speed);
    res.json(hubManager.getSystemStatus());
  }),
);

// ---------------------------------------------------------------------------
// Zombie Survival
// ---------------------------------------------------------------------------

const zombieConfigSchema = z
  .object({
    baseMaxHp: z.number().min(200).max(100000),
    targetWaves: z.number().int().min(1).max(100),
    waveIntervalMs: z.number().min(0).max(60000),
    zombieHpMult: z.number().min(0.1).max(10),
    zombieDamageMult: z.number().min(0.1).max(10),
    zombieSpeedMult: z.number().min(0.1).max(5),
    spawnRateMult: z.number().min(0.1).max(10),
    maxLevel: z.number().int().min(1).max(100),
  })
  .partial();

router.post(
  "/zombie/config",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = zombieConfigSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Cấu hình Zombie không hợp lệ.");
    audit(req.user!.id, "hub.zombie.config", parsed.data);
    res.json({ ok: true, config: hubManager.zombieEngine.updateConfig(parsed.data) });
  }),
);

router.post(
  "/zombie/spawn-boss",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "hub.zombie.boss");
    hubManager.zombieEngine.forceSpawnBoss();
    res.json({ ok: true });
  }),
);

router.post(
  "/zombie/set-wave",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = z.object({ wave: z.number().int().min(1).max(999) }).safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Wave không hợp lệ.");
    hubManager.zombieEngine.setWave(parsed.data.wave);
    res.json({ ok: true });
  }),
);

// ---------------------------------------------------------------------------
// Viewer Battle
// ---------------------------------------------------------------------------

router.get(
  "/battle/config",
  asyncHandler((_req, res) => {
    const engine = hubManager.battleEngine;
    res.json({
      config: engine.config,
      mapLayout: engine.matchManager.getLayout(),
      characters: engine.characterManager.statsRegistry.getAll(),
      balanceReport: engine.characterManager.statsRegistry.getBalanceReport(),
      skills: engine.skillEngine.getAll(),
    });
  }),
);

const battleConfigSchema = z
  .object({
    subMode: z.enum(["solo", "team", "last-man-standing", "boss-battle", "endless"]),
    mapId: z.enum(["fantasy-forest", "village-forest", "dungeon", "sketch-town"]),
    maxPlayers: z.number().int().min(2).max(100),
    matchDurationSeconds: z.number().int().min(0).max(7200),
    teamCount: z.union([z.literal(2), z.literal(3), z.literal(4)]),
    allowRevive: z.boolean(),
    allowLateJoin: z.boolean(),
    maxLevel: z.number().int().min(5).max(50),
    safeZone: z
      .object({
        enabled: z.boolean(),
        stageCount: z.number().int().min(2).max(8),
        initialDelayMs: z.number().min(2000).max(60000),
        shrinkDurationMs: z.number().min(3000).max(60000),
        minRadius: z.number().min(60).max(350),
        baseDamagePerTick: z.number().min(1).max(100),
      })
      .partial(),
  })
  .partial();

router.put(
  "/battle/config",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = battleConfigSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Cấu hình trận không hợp lệ.");
    audit(req.user!.id, "hub.battle.config", parsed.data);
    const updated = hubManager.battleEngine.updateConfig(parsed.data as Parameters<typeof hubManager.battleEngine.updateConfig>[0]);
    res.json({ ok: true, config: updated, mapLayout: hubManager.battleEngine.matchManager.getLayout() });
  }),
);

const characterPatchSchema = z
  .object({
    enabled: z.boolean(),
    hp: z.number().min(40).max(1000),
    attack: z.number().min(5).max(200),
    defense: z.number().min(0).max(100),
    attackSpeed: z.number().min(0.3).max(4),
    speed: z.number().min(40).max(260),
    attackRange: z.number().min(30).max(350),
    critChance: z.number().min(0).max(0.8),
    critDamage: z.number().min(1.1).max(3.5),
  })
  .partial();

router.put(
  "/battle/characters/:classId",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = characterPatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Chỉ số nhân vật không hợp lệ.");
    const classId = req.params.classId as Parameters<
      typeof hubManager.battleEngine.characterManager.statsRegistry.update
    >[0];
    audit(req.user!.id, "hub.battle.character", { classId, ...parsed.data });
    const updated = hubManager.battleEngine.characterManager.statsRegistry.update(classId, parsed.data);
    res.json({
      ok: true,
      character: updated,
      balanceReport: hubManager.battleEngine.characterManager.statsRegistry.getBalanceReport(),
    });
  }),
);

router.post(
  "/battle/characters/reset",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "hub.battle.characterReset");
    hubManager.battleEngine.characterManager.statsRegistry.resetDefaults();
    res.json({
      ok: true,
      characters: hubManager.battleEngine.characterManager.statsRegistry.getAll(),
      balanceReport: hubManager.battleEngine.characterManager.statsRegistry.getBalanceReport(),
    });
  }),
);

const skillPatchSchema = z
  .object({
    enabled: z.boolean(),
    damage: z.number().min(0).max(500),
    cooldownMs: z.number().min(500).max(30000),
    range: z.number().min(0).max(500),
    radius: z.number().min(10).max(300),
    durationMs: z.number().min(100).max(20000),
    energyCost: z.number().min(0).max(100),
  })
  .partial();

router.put(
  "/battle/skills/:skillId",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = skillPatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Cấu hình kỹ năng không hợp lệ.");
    const skillId = req.params.skillId as Parameters<typeof hubManager.battleEngine.skillEngine.update>[0];
    const updated = hubManager.battleEngine.skillEngine.update(skillId, parsed.data);
    if (!updated) throw badRequest("Không tìm thấy kỹ năng.");
    audit(req.user!.id, "hub.battle.skill", { skillId, ...parsed.data });
    res.json({ ok: true, skill: updated });
  }),
);

router.post(
  "/battle/skills/reset",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "hub.battle.skillReset");
    hubManager.battleEngine.skillEngine.resetDefaults();
    res.json({ ok: true, skills: hubManager.battleEngine.skillEngine.getAll() });
  }),
);

router.post(
  "/battle/force-winner",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = z.object({ userId: z.string().min(1).max(120) }).safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Thiếu userId.");
    const ok = hubManager.battleEngine.forceWinner(parsed.data.userId);
    res.json({ ok });
  }),
);

router.post(
  "/battle/test-spawn",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = z
      .object({
        count: z.number().int().min(1).max(100).optional(),
        subMode: z.enum(["solo", "team", "last-man-standing", "boss-battle", "endless"]).optional(),
        mapId: z.enum(["fantasy-forest", "village-forest", "dungeon", "sketch-town"]).optional(),
      })
      .safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Dữ liệu test không hợp lệ.");
    const engine = hubManager.battleEngine;
    if (hubManager.activeMode !== "viewer-battle" || engine.status !== "running") {
      hubManager.startGame("viewer-battle", parsed.data.subMode ?? engine.subMode);
    }
    if (parsed.data.mapId) hubManager.setMap(parsed.data.mapId);
    const classes = ["wizard", "royal", "elf", "dwarf", "orc", "undead", "goblin"] as const;
    const n = parsed.data.count ?? 25;
    for (let i = 1; i <= n; i++) {
      engine.spawnPlayer(
        `test-vb-${Date.now()}-${i}`,
        `Bot_${i}`,
        `Bot ${i}`,
        undefined,
        classes[i % classes.length],
        true,
      );
    }
    res.json({ ok: true, spawned: n, totalPlayers: engine.characterManager.size() });
  }),
);

// ---------------------------------------------------------------------------
// Người chơi
// ---------------------------------------------------------------------------

const playerAction = (action: "revive" | "kick" | "power" | "block") =>
  asyncHandler((req, res) => {
    const userId = req.params.userId ?? "";
    if (action === "block") {
      const parsed = z.object({ blocked: z.boolean() }).safeParse(req.body ?? {});
      if (!parsed.success) throw badRequest("Thiếu trạng thái chặn.");
      setPlayerBlocked(userId, parsed.data.blocked);
      return res.json({ ok: true });
    }
    let ok: boolean;
    if (action === "power") {
      const parsed = z.object({ delta: z.number().min(-1000).max(1000) }).safeParse(req.body ?? {});
      if (!parsed.success) throw badRequest("Delta không hợp lệ.");
      if (hubManager.activeMode === "zombie-survival") {
        hubManager.zombieEngine.boostPlayerPower(userId, parsed.data.delta);
        ok = true;
      } else {
        ok = hubManager.battleEngine.boostPlayerPower(userId, parsed.data.delta);
      }
    } else if (action === "revive") {
      ok =
        hubManager.activeMode === "zombie-survival"
          ? hubManager.zombieEngine.revivePlayer(userId)
          : Boolean(hubManager.battleEngine.revivePlayer(userId));
    } else {
      if (hubManager.activeMode === "zombie-survival") hubManager.zombieEngine.kickPlayer(userId);
      else hubManager.battleEngine.kickPlayer(userId);
      ok = true;
    }
    res.json({ ok });
  });

router.get(
  "/players",
  asyncHandler((req, res) => {
    res.json(getPlayers(String(req.query.search ?? ""), 100));
  }),
);

router.post(
  "/players/reset-leaderboard",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "hub.players.reset");
    resetLeaderboard();
    res.json({ ok: true });
  }),
);

router.post("/players/:userId/block", ...operatorOnly, playerAction("block"));
router.post("/players/:userId/revive", ...operatorOnly, playerAction("revive"));
router.post("/players/:userId/kick", ...operatorOnly, playerAction("kick"));
router.post("/players/:userId/power", ...operatorOnly, playerAction("power"));

// ---------------------------------------------------------------------------
// Luật quà tặng & cấu hình hiển thị
// ---------------------------------------------------------------------------

router.get(
  "/gift-rules",
  asyncHandler((_req, res) => {
    res.json({ rules: getGiftRules() });
  }),
);

const giftRuleSchema = z.object({
  id: z.string().min(1).max(80),
  eventType: z.enum(["join", "follow", "like", "comment", "gift", "share", "gift-combo"]),
  matchKey: z.string().min(1).max(120),
  action: z.enum([
    "spawn_player",
    "add_exp",
    "add_energy",
    "heal_player",
    "heal_base",
    "attack_boost",
    "small_explosion",
    "air_support",
    "spawn_boss",
    "revive_player",
    "fireball",
    "thunder",
    "shield",
    "meteor",
    "rage",
    "supply_drop",
  ]),
  power: z.number().int().min(0).max(100000),
  label: z.string().min(1).max(160),
  enabled: z.boolean(),
});

router.post(
  "/gift-rules",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = giftRuleSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Luật quà tặng không hợp lệ.");
    saveGiftRule(parsed.data);
    audit(req.user!.id, "hub.giftRule.save", parsed.data);
    res.json({ ok: true, rules: getGiftRules() });
  }),
);

router.delete(
  "/gift-rules/:id",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const ruleId = req.params.id ?? "";
    deleteGiftRule(ruleId);
    audit(req.user!.id, "hub.giftRule.delete", { id: ruleId });
    res.json({ ok: true, rules: getGiftRules() });
  }),
);

router.post(
  "/effects",
  ...operatorOnly,
  asyncHandler((req, res) => {
    res.json(hubManager.updateEffectsConfig(req.body ?? {}));
  }),
);

router.post(
  "/ui",
  ...operatorOnly,
  asyncHandler((req, res) => {
    res.json(hubManager.updateUIVisibility(req.body ?? {}));
  }),
);

// ---------------------------------------------------------------------------
// Sự kiện test đi đúng engine
// ---------------------------------------------------------------------------

const testEventSchema = z.object({
  type: z.enum(["join", "follow", "like", "comment", "gift", "share"]),
  userId: z.string().min(1).max(120).optional(),
  username: z.string().min(1).max(120).optional(),
  comment: z.string().max(400).optional(),
  likeCount: z.number().int().min(1).max(999).optional(),
  giftName: z.string().max(120).optional(),
  giftCount: z.number().int().min(1).max(999).optional(),
});

router.post(
  "/test-event",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = testEventSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Sự kiện test không hợp lệ.");
    const d = parsed.data;
    const username = d.username ?? "Khán giả test";
    hubManager.emitTestEvent({
      id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: d.type,
      userId: d.userId ?? `manual-user-${username}`,
      username,
      nickname: username,
      comment: d.comment,
      likeCount: d.likeCount,
      giftName: d.giftName,
      giftCount: d.giftCount ?? (d.type === "gift" ? 1 : undefined),
      repeatEnd: true,
      timestamp: Date.now(),
    });
    res.json({ ok: true });
  }),
);

router.post(
  "/test-100-players",
  ...operatorOnly,
  asyncHandler((req, res) => {
    for (let i = 1; i <= 100; i++) {
      hubManager.emitTestEvent({
        id: `stress-join-${i}-${Date.now()}`,
        type: "join",
        userId: `stress-user-${i}`,
        username: `Player_${i}`,
        nickname: `Player ${i}`,
        timestamp: Date.now(),
      });
    }
    res.json({ ok: true, count: 100 });
  }),
);

export const hubRouter = router;
