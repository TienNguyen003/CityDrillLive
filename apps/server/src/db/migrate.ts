import { exec, one, run, transaction } from "./index.js";
import { pathToFileURL } from "node:url";

interface Migration {
  id: string;
  sql: string;
}

const MIGRATIONS: Migration[] = [
  {
    id: "001_init",
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'operator',
        display_name TEXT,
        created_at INTEGER NOT NULL,
        last_login_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS admin_roles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        user_agent TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

      CREATE TABLE IF NOT EXISTS provinces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        region TEXT NOT NULL,
        historical_region TEXT NOT NULL,
        short_description TEXT NOT NULL DEFAULT '',
        primary_color TEXT NOT NULL,
        secondary_color TEXT NOT NULL,
        hero_image TEXT,
        thumbnail TEXT,
        landmarks TEXT NOT NULL DEFAULT '[]',
        local_foods TEXT NOT NULL DEFAULT '[]',
        culture TEXT NOT NULL DEFAULT '[]',
        festivals TEXT NOT NULL DEFAULT '[]',
        slogans TEXT NOT NULL DEFAULT '[]',
        aliases TEXT NOT NULL DEFAULT '[]',
        motif TEXT NOT NULL DEFAULT 'city',
        victory_effect TEXT,
        supporter_effect TEXT,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_provinces_region ON provinces(region);

      CREATE TABLE IF NOT EXISTS matches (
        id TEXT PRIMARY KEY,
        province_a TEXT NOT NULL,
        province_b TEXT NOT NULL,
        status TEXT NOT NULL,
        config TEXT NOT NULL,
        score_a INTEGER NOT NULL DEFAULT 0,
        score_b INTEGER NOT NULL DEFAULT 0,
        winner TEXT,
        started_at INTEGER,
        ended_at INTEGER,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_matches_status ON matches(status, created_at DESC);

      CREATE TABLE IF NOT EXISTS match_scores (
        match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
        side TEXT NOT NULL,
        province_id TEXT NOT NULL,
        score INTEGER NOT NULL DEFAULT 0,
        likes INTEGER NOT NULL DEFAULT 0,
        comments INTEGER NOT NULL DEFAULT 0,
        gifts INTEGER NOT NULL DEFAULT 0,
        follows INTEGER NOT NULL DEFAULT 0,
        shares INTEGER NOT NULL DEFAULT 0,
        gift_value INTEGER NOT NULL DEFAULT 0,
        supporters INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (match_id, side)
      );

      CREATE TABLE IF NOT EXISTS match_events (
        id TEXT PRIMARY KEY,
        match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
        event_id TEXT,
        type TEXT NOT NULL,
        side TEXT,
        viewer_id TEXT,
        viewer_name TEXT,
        points INTEGER NOT NULL DEFAULT 0,
        payload TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_match_events_match ON match_events(match_id, created_at DESC);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_match_events_dedupe ON match_events(match_id, event_id) WHERE event_id IS NOT NULL;

      CREATE TABLE IF NOT EXISTS drill_sessions (
        id TEXT PRIMARY KEY,
        status TEXT NOT NULL,
        depth REAL NOT NULL DEFAULT 0,
        max_depth REAL NOT NULL DEFAULT 0,
        fuel REAL NOT NULL,
        max_fuel REAL NOT NULL,
        durability REAL NOT NULL,
        max_durability REAL NOT NULL,
        health REAL NOT NULL,
        max_health REAL NOT NULL,
        storage REAL NOT NULL DEFAULT 0,
        max_storage REAL NOT NULL,
        money INTEGER NOT NULL DEFAULT 0,
        resources TEXT NOT NULL DEFAULT '{}',
        cargo TEXT NOT NULL DEFAULT '{}',
        discovered TEXT NOT NULL DEFAULT '[]',
        actions_enabled TEXT NOT NULL DEFAULT '{}',
        cooldowns TEXT NOT NULL DEFAULT '{}',
        boss TEXT,
        log TEXT NOT NULL DEFAULT '[]',
        started_at INTEGER,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS drill_upgrades (
        session_id TEXT NOT NULL REFERENCES drill_sessions(id) ON DELETE CASCADE,
        upgrade_id TEXT NOT NULL,
        level INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (session_id, upgrade_id)
      );

      CREATE TABLE IF NOT EXISTS gifts (
        id TEXT PRIMARY KEY,
        provider TEXT NOT NULL DEFAULT 'demo',
        gift_id TEXT NOT NULL,
        name TEXT NOT NULL,
        image TEXT,
        points INTEGER NOT NULL DEFAULT 1,
        target TEXT NOT NULL DEFAULT 'both',
        action_type TEXT NOT NULL DEFAULT 'battle_points',
        drill_action_id TEXT,
        enabled INTEGER NOT NULL DEFAULT 1,
        hit_count INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL,
        UNIQUE(provider, gift_id)
      );

      CREATE TABLE IF NOT EXISTS viewer_events (
        id TEXT PRIMARY KEY,
        provider TEXT NOT NULL,
        type TEXT NOT NULL,
        viewer_id TEXT,
        viewer_name TEXT,
        gift_id TEXT,
        payload TEXT,
        processed INTEGER NOT NULL DEFAULT 0,
        received_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_viewer_events_received ON viewer_events(received_at DESC);

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS event_logs (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        level TEXT NOT NULL DEFAULT 'info',
        message TEXT NOT NULL,
        payload TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_event_logs_created ON event_logs(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_event_logs_category ON event_logs(category, created_at DESC);

      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        action TEXT NOT NULL,
        details TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
    `,
  },
  {
    id: "002_province_media",
    sql: `
      ALTER TABLE provinces ADD COLUMN media TEXT NOT NULL DEFAULT '[]';
    `,
  },
  {
    id: "003_territory_viewer_stats",
    sql: `
      CREATE TABLE IF NOT EXISTS territory_viewer_stats (
        viewer_id TEXT PRIMARY KEY,
        viewer_name TEXT NOT NULL,
        total_cells INTEGER NOT NULL DEFAULT 0,
        rounds_played INTEGER NOT NULL DEFAULT 0,
        last_seen INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_territory_viewer_total ON territory_viewer_stats(total_cells DESC);
    `,
  },
  {
    id: "004_arena",
    sql: `
      CREATE TABLE IF NOT EXISTS arena_viewers (
        viewer_id TEXT PRIMARY KEY,
        viewer_name TEXT NOT NULL,
        avatar TEXT,
        gift_total INTEGER NOT NULL DEFAULT 0,
        points INTEGER NOT NULL DEFAULT 0,
        matches INTEGER NOT NULL DEFAULT 0,
        last_seen INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_arena_viewers_gift ON arena_viewers(gift_total DESC);

      CREATE TABLE IF NOT EXISTS arena_matches (
        id TEXT PRIMARY KEY,
        province_a TEXT NOT NULL,
        province_b TEXT NOT NULL,
        status TEXT NOT NULL,
        config TEXT NOT NULL,
        score_a INTEGER NOT NULL DEFAULT 0,
        score_b INTEGER NOT NULL DEFAULT 0,
        tiles_a INTEGER NOT NULL DEFAULT 0,
        tiles_b INTEGER NOT NULL DEFAULT 0,
        winner TEXT,
        started_at INTEGER,
        ended_at INTEGER,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_arena_matches_created ON arena_matches(created_at DESC);
    `,
  },
  {
    id: "005_province_specialties",
    sql: `
      ALTER TABLE provinces ADD COLUMN specialties TEXT NOT NULL DEFAULT '[]';
    `,
  },
  {
    id: "006_hub",
    sql: `
      CREATE TABLE IF NOT EXISTS hub_players (
        user_id TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        nickname TEXT NOT NULL,
        avatar_url TEXT,
        score INTEGER NOT NULL DEFAULT 0,
        kills INTEGER NOT NULL DEFAULT 0,
        wins INTEGER NOT NULL DEFAULT 0,
        games_played INTEGER NOT NULL DEFAULT 0,
        is_blocked INTEGER NOT NULL DEFAULT 0,
        last_seen INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_hub_players_score ON hub_players(score DESC);

      CREATE TABLE IF NOT EXISTS hub_gift_rules (
        id TEXT PRIMARY KEY,
        event_type TEXT NOT NULL,
        match_key TEXT NOT NULL,
        action TEXT NOT NULL,
        power INTEGER NOT NULL,
        label TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS hub_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `,
  },
  {
    id: "007_spin",
    sql: `
      CREATE TABLE IF NOT EXISTS spin_config (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS spin_event_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id TEXT,
        event_type TEXT NOT NULL,
        username TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_spin_event_log_created ON spin_event_log(created_at DESC);
    `,
  },
  {
    id: "008_miniworld",
    sql: `
      -- Thế Giới Mini Live: port schema từ backend/models.py của MiniWorldLive (MySQL -> SQLite).
      -- Cột JSON lưu dạng TEXT; mốc thời gian dùng epoch mili giây.

      CREATE TABLE IF NOT EXISTS players (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        platform TEXT NOT NULL DEFAULT 'tiktok',
        is_active INTEGER NOT NULL DEFAULT 1,
        last_seen_at INTEGER,
        joined_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_players_joined ON players(joined_at DESC);

      CREATE TABLE IF NOT EXISTS characters (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        player_id INTEGER NOT NULL UNIQUE REFERENCES players(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        skin_key TEXT NOT NULL DEFAULT 'default',
        hair_style TEXT NOT NULL DEFAULT 'short',
        outfit_color TEXT NOT NULL DEFAULT 'blue',
        direction TEXT NOT NULL DEFAULT 'down',
        state TEXT NOT NULL DEFAULT 'IDLE',
        x REAL NOT NULL DEFAULT 0,
        y REAL NOT NULL DEFAULT 0,
        speed REAL NOT NULL DEFAULT 60,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_characters_player ON characters(player_id);

      CREATE TABLE IF NOT EXISTS map_zones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        zone_type TEXT NOT NULL DEFAULT 'generic',
        x INTEGER NOT NULL DEFAULT 0,
        y INTEGER NOT NULL DEFAULT 0,
        width INTEGER NOT NULL DEFAULT 10,
        height INTEGER NOT NULL DEFAULT 10,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS houses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        player_id INTEGER NOT NULL UNIQUE REFERENCES players(id) ON DELETE CASCADE,
        zone_id INTEGER REFERENCES map_zones(id),
        house_type TEXT NOT NULL DEFAULT 'starter',
        level INTEGER NOT NULL DEFAULT 1,
        tile_x INTEGER NOT NULL,
        tile_y INTEGER NOT NULL,
        skin_key TEXT NOT NULL DEFAULT 'house_lv1_a',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        UNIQUE(zone_id, tile_x, tile_y)
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_houses_player_level ON houses(player_id, level);

      CREATE TABLE IF NOT EXISTS buildings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        zone_id INTEGER REFERENCES map_zones(id),
        key TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        building_type TEXT NOT NULL DEFAULT 'decor',
        tile_x INTEGER NOT NULL,
        tile_y INTEGER NOT NULL,
        width INTEGER NOT NULL DEFAULT 2,
        height INTEGER NOT NULL DEFAULT 2,
        skin_key TEXT NOT NULL DEFAULT 'default',
        is_active INTEGER NOT NULL DEFAULT 1,
        meta TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_buildings_zone_type ON buildings(zone_id, building_type);

      CREATE TABLE IF NOT EXISTS npcs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'citizen',
        skin_key TEXT NOT NULL DEFAULT 'npc_default',
        home_zone TEXT NOT NULL DEFAULT 'residential',
        speed REAL NOT NULL DEFAULT 45,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS npc_states (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        npc_id INTEGER NOT NULL UNIQUE REFERENCES npcs(id) ON DELETE CASCADE,
        state TEXT NOT NULL DEFAULT 'IDLE',
        x REAL NOT NULL DEFAULT 0,
        y REAL NOT NULL DEFAULT 0,
        target_x REAL,
        target_y REAL,
        direction TEXT NOT NULL DEFAULT 'down',
        last_action_at INTEGER,
        meta TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_npc_states_npc ON npc_states(npc_id);

      CREATE TABLE IF NOT EXISTS player_inventory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        item_key TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0,
        meta TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        UNIQUE(player_id, item_key)
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_inventory_player ON player_inventory(player_id);

      CREATE TABLE IF NOT EXISTS player_scores (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        player_id INTEGER NOT NULL UNIQUE REFERENCES players(id) ON DELETE CASCADE,
        level INTEGER NOT NULL DEFAULT 1,
        exp INTEGER NOT NULL DEFAULT 0,
        popularity INTEGER NOT NULL DEFAULT 0,
        total_actions INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_scores_player ON player_scores(player_id);

      CREATE TABLE IF NOT EXISTS player_economy (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        player_id INTEGER NOT NULL UNIQUE REFERENCES players(id) ON DELETE CASCADE,
        coins INTEGER NOT NULL DEFAULT 100,
        gems INTEGER NOT NULL DEFAULT 0,
        total_earned INTEGER NOT NULL DEFAULT 100,
        total_spent INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_economy_player ON player_economy(player_id);

      CREATE TABLE IF NOT EXISTS game_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_type TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'system',
        player_id INTEGER REFERENCES players(id),
        payload TEXT,
        status TEXT NOT NULL DEFAULT 'created',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_game_events_type ON game_events(event_type, created_at);
      CREATE INDEX IF NOT EXISTS idx_miniworld_game_events_player ON game_events(player_id);

      CREATE TABLE IF NOT EXISTS live_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        platform TEXT NOT NULL DEFAULT 'tiktok',
        session_key TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL DEFAULT 'offline',
        started_at INTEGER,
        ended_at INTEGER,
        meta TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_live_sessions_key ON live_sessions(session_key);

      CREATE TABLE IF NOT EXISTS live_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER REFERENCES live_sessions(id),
        platform TEXT NOT NULL DEFAULT 'tiktok',
        external_event_id TEXT,
        event_type TEXT NOT NULL,
        username TEXT,
        message TEXT,
        payload TEXT,
        processed INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        UNIQUE(platform, external_event_id)
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_live_events_type ON live_events(event_type, created_at);
      CREATE INDEX IF NOT EXISTS idx_miniworld_live_events_user ON live_events(username);

      CREATE TABLE IF NOT EXISTS gift_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        live_event_id INTEGER REFERENCES live_events(id),
        player_id INTEGER REFERENCES players(id),
        username TEXT NOT NULL,
        gift_name TEXT NOT NULL,
        gift_value INTEGER NOT NULL DEFAULT 0,
        quantity INTEGER NOT NULL DEFAULT 1,
        effect_key TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_gift_history_user ON gift_history(username, created_at);
      CREATE INDEX IF NOT EXISTS idx_miniworld_gift_history_player ON gift_history(player_id);

      CREATE TABLE IF NOT EXISTS leaderboard (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        period TEXT NOT NULL DEFAULT 'all_time',
        category TEXT NOT NULL DEFAULT 'level',
        rank INTEGER NOT NULL,
        player_id INTEGER REFERENCES players(id),
        username TEXT NOT NULL,
        score_value INTEGER NOT NULL DEFAULT 0,
        meta TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        UNIQUE(period, category, rank)
      );

      CREATE TABLE IF NOT EXISTS game_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL UNIQUE,
        value TEXT NOT NULL,
        value_type TEXT NOT NULL DEFAULT 'string',
        description TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_game_settings_key ON game_settings(key);

      CREATE TABLE IF NOT EXISTS admin_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'admin',
        is_active INTEGER NOT NULL DEFAULT 1,
        last_login_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_miniworld_admin_users_username ON admin_users(username);

      -- audit_logs dùng chung với nền tảng (đã tạo ở 001_init); giữ IF NOT EXISTS để tương thích models.py.
      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        action TEXT NOT NULL,
        details TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created ON audit_logs(action, created_at);
    `,
  },
  {
    id: "009_tikplay",
    sql: `
      CREATE TABLE IF NOT EXISTS tikplay_config (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tikplay_event_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_type TEXT NOT NULL,
        game TEXT NOT NULL,
        username TEXT,
        message TEXT NOT NULL,
        payload TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_tikplay_event_log_created ON tikplay_event_log(created_at DESC);

      CREATE TABLE IF NOT EXISTS tikplay_profiles (
        game TEXT NOT NULL,
        viewer_id TEXT NOT NULL,
        viewer_name TEXT NOT NULL,
        data TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (game, viewer_id)
      );
      CREATE INDEX IF NOT EXISTS idx_tikplay_profiles_game ON tikplay_profiles(game, updated_at DESC);
    `,
  },
  {
    id: "010_detective_case_room",
    sql: `
      CREATE TABLE IF NOT EXISTS detective_cases (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        code TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        subtitle TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        cover_image TEXT NOT NULL DEFAULT '',
        thumb_image TEXT NOT NULL DEFAULT '',
        location TEXT NOT NULL DEFAULT '',
        time_label TEXT NOT NULL DEFAULT '',
        difficulty TEXT NOT NULL DEFAULT 'medium',
        duration_minutes INTEGER NOT NULL DEFAULT 30,
        tags TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'draft',
        is_daily INTEGER NOT NULL DEFAULT 0,
        is_featured INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        briefing TEXT NOT NULL DEFAULT '{}',
        victim TEXT NOT NULL DEFAULT '{}',
        chapters TEXT NOT NULL DEFAULT '[]',
        suspects TEXT NOT NULL DEFAULT '[]',
        documents TEXT NOT NULL DEFAULT '[]',
        evidence TEXT NOT NULL DEFAULT '[]',
        dialogues TEXT NOT NULL DEFAULT '{}',
        board_rules TEXT NOT NULL DEFAULT '[]',
        timeline TEXT NOT NULL DEFAULT '[]',
        hints TEXT NOT NULL DEFAULT '[]',
        verdict_rules TEXT NOT NULL DEFAULT '{}',
        solution TEXT NOT NULL DEFAULT '{}',
        scoring TEXT NOT NULL DEFAULT '{}',
        published_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_detective_cases_status ON detective_cases(status, sort_order DESC, updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_detective_cases_daily ON detective_cases(is_daily, status);

      CREATE TABLE IF NOT EXISTS detective_players (
        id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        avatar_key TEXT NOT NULL DEFAULT 'rookie',
        created_at INTEGER NOT NULL,
        last_seen_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS detective_sessions (
        id TEXT PRIMARY KEY,
        case_id TEXT NOT NULL REFERENCES detective_cases(id) ON DELETE CASCADE,
        player_id TEXT NOT NULL REFERENCES detective_players(id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'active',
        current_chapter INTEGER NOT NULL DEFAULT 1,
        score_total INTEGER NOT NULL DEFAULT 0,
        score_breakdown TEXT NOT NULL DEFAULT '{}',
        verdict TEXT NOT NULL DEFAULT '{}',
        hints_used TEXT NOT NULL DEFAULT '[]',
        started_at INTEGER NOT NULL,
        completed_at INTEGER,
        updated_at INTEGER NOT NULL,
        UNIQUE(case_id, player_id)
      );
      CREATE INDEX IF NOT EXISTS idx_detective_sessions_player ON detective_sessions(player_id, updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_detective_sessions_case ON detective_sessions(case_id, score_total DESC);

      CREATE TABLE IF NOT EXISTS detective_progress (
        session_id TEXT PRIMARY KEY REFERENCES detective_sessions(id) ON DELETE CASCADE,
        collected_evidence TEXT NOT NULL DEFAULT '[]',
        opened_documents TEXT NOT NULL DEFAULT '[]',
        asked_questions TEXT NOT NULL DEFAULT '{}',
        board_links TEXT NOT NULL DEFAULT '[]',
        timeline_order TEXT NOT NULL DEFAULT '[]',
        notes TEXT NOT NULL DEFAULT '',
        pinned_items TEXT NOT NULL DEFAULT '[]',
        selected_suspect TEXT NOT NULL DEFAULT '',
        verdict_draft TEXT NOT NULL DEFAULT '{}',
        phase TEXT NOT NULL DEFAULT 'briefing',
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS detective_achievements (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        icon TEXT NOT NULL DEFAULT 'badge'
      );

      CREATE TABLE IF NOT EXISTS detective_player_achievements (
        player_id TEXT NOT NULL REFERENCES detective_players(id) ON DELETE CASCADE,
        achievement_id TEXT NOT NULL REFERENCES detective_achievements(id) ON DELETE CASCADE,
        unlocked_at INTEGER NOT NULL,
        PRIMARY KEY (player_id, achievement_id)
      );
      CREATE INDEX IF NOT EXISTS idx_detective_player_achievements_player ON detective_player_achievements(player_id, unlocked_at DESC);
    `,
  },
  {
    id: "011_detective_case_unlock_schedule",
    sql: `
      ALTER TABLE detective_cases ADD COLUMN unlock_at INTEGER;
      CREATE INDEX IF NOT EXISTS idx_detective_cases_unlock ON detective_cases(status, unlock_at);
    `,
  },
  {
    id: "012_detective_case_intro_menu",
    sql: `
      ALTER TABLE detective_cases ADD COLUMN intro TEXT;
      ALTER TABLE detective_cases ADD COLUMN menu TEXT;
    `,
  },
  {
    id: "013_detective_progress_board_notes",
    sql: `
      ALTER TABLE detective_progress ADD COLUMN board_notes TEXT NOT NULL DEFAULT '[]';
    `,
  },
];

export const migrate = (): { applied: string[]; total: number } => {
  exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at INTEGER NOT NULL
    );
  `);
  const applied: string[] = [];
  for (const migration of MIGRATIONS) {
    const exists = one("SELECT id FROM schema_migrations WHERE id = ?", migration.id);
    if (exists) continue;
    transaction(() => {
      exec(migration.sql);
      run("INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)", migration.id, Date.now());
    });
    applied.push(migration.id);
  }
  return { applied, total: MIGRATIONS.length };
};

const isMain = (): boolean => {
  const entry = process.argv[1];
  return !!entry && import.meta.url === pathToFileURL(entry).href;
};

if (isMain()) {
  const result = migrate();
  console.log(
    result.applied.length
      ? `Đã áp dụng migration: ${result.applied.join(", ")}`
      : "Cơ sở dữ liệu đã ở phiên bản mới nhất.",
  );
}
