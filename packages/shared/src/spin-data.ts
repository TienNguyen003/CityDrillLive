import type {
  SpinArenaConfig,
  SpinBuffDef,
  SpinGiftMapping,
  SpinRoundsConfig,
  SpinSettings,
  SpinTikTokConfig,
  SpinTopType,
} from "./spin.js";

// Dữ liệu mặc định chuyển nguyên vẹn từ SpinClashLive (backend/defaults.py).

export const DEFAULT_SPIN_TOP_TYPES: SpinTopType[] = [
  {
    "key": "crimson_fang",
    "name": "Nanh Đỏ",
    "family": "attack",
    "description": "Bốn lưỡi cắn xé, sát thương cao, đổi lại độ bền thấp.",
    "stats": {
      "hp": 110,
      "attack": 16,
      "defense": 6,
      "speed": 1.15,
      "spin_power": 1.1,
      "stamina": 0.85,
      "weight": 1,
      "crit_rate": 0.14
    },
    "design": {
      "shape": "fang",
      "blade_count": 4,
      "primary": "#d61f3c",
      "secondary": "#1b1b22",
      "accent": "#ff6a3d",
      "glow": "#ff2e4d",
      "metalness": 0.85,
      "roughness": 0.28,
      "layers": 3,
      "scale": {
        "radius": 0.42,
        "height": 0.34
      }
    }
  },
  {
    "key": "venom_spike",
    "name": "Gai Độc",
    "family": "attack",
    "description": "Gai độc tua tủa, chí mạng cao, khó đoán.",
    "stats": {
      "hp": 102,
      "attack": 15,
      "defense": 5,
      "speed": 1.2,
      "spin_power": 1.05,
      "stamina": 0.8,
      "weight": 0.95,
      "crit_rate": 0.2
    },
    "design": {
      "shape": "spike",
      "blade_count": 6,
      "primary": "#3aa655",
      "secondary": "#141d2b",
      "accent": "#b6ff3d",
      "glow": "#65ff8f",
      "metalness": 0.7,
      "roughness": 0.35,
      "layers": 2,
      "scale": {
        "radius": 0.4,
        "height": 0.32
      }
    }
  },
  {
    "key": "iron_bulwark",
    "name": "Thành Thép",
    "family": "defense",
    "description": "Vành thép dày, phòng thủ cực cao, lâu mất cân bằng.",
    "stats": {
      "hp": 150,
      "attack": 8,
      "defense": 14,
      "speed": 0.8,
      "spin_power": 0.9,
      "stamina": 1.05,
      "weight": 1.35,
      "crit_rate": 0.05
    },
    "design": {
      "shape": "bulwark",
      "blade_count": 8,
      "primary": "#4a6b8a",
      "secondary": "#10151c",
      "accent": "#8fd0ff",
      "glow": "#3fa9ff",
      "metalness": 0.95,
      "roughness": 0.22,
      "layers": 4,
      "scale": {
        "radius": 0.5,
        "height": 0.3
      }
    }
  },
  {
    "key": "glacier_guard",
    "name": "Hộ Vệ Băng",
    "family": "defense",
    "description": "Khiên băng vĩnh cửu, hấp thụ chấn động tốt.",
    "stats": {
      "hp": 140,
      "attack": 9,
      "defense": 13,
      "speed": 0.85,
      "spin_power": 0.95,
      "stamina": 1,
      "weight": 1.25,
      "crit_rate": 0.06
    },
    "design": {
      "shape": "glacier",
      "blade_count": 6,
      "primary": "#79d6ef",
      "secondary": "#dff7ff",
      "accent": "#ffffff",
      "glow": "#9be8ff",
      "metalness": 0.6,
      "roughness": 0.18,
      "layers": 3,
      "scale": {
        "radius": 0.47,
        "height": 0.3
      }
    }
  },
  {
    "key": "endless_gyro",
    "name": "Xoáy Vô Tận",
    "family": "stamina",
    "description": "Trục quay cao, duy trì năng lượng lâu nhất.",
    "stats": {
      "hp": 120,
      "attack": 9,
      "defense": 9,
      "speed": 1,
      "spin_power": 0.95,
      "stamina": 1.4,
      "weight": 1.05,
      "crit_rate": 0.08
    },
    "design": {
      "shape": "gyro",
      "blade_count": 3,
      "primary": "#e8c04a",
      "secondary": "#0f2a2a",
      "accent": "#4ff0d0",
      "glow": "#ffe066",
      "metalness": 0.9,
      "roughness": 0.3,
      "layers": 5,
      "scale": {
        "radius": 0.38,
        "height": 0.42
      }
    }
  },
  {
    "key": "storm_runner",
    "name": "Phi Phong",
    "family": "stamina",
    "description": "Cánh khí động học, tốc độ vòng xoáy ấn tượng.",
    "stats": {
      "hp": 115,
      "attack": 10,
      "defense": 7,
      "speed": 1.3,
      "spin_power": 1.1,
      "stamina": 1.3,
      "weight": 0.95,
      "crit_rate": 0.1
    },
    "design": {
      "shape": "runner",
      "blade_count": 4,
      "primary": "#ff8a2b",
      "secondary": "#0b1f3a",
      "accent": "#4fd8ff",
      "glow": "#ffa94d",
      "metalness": 0.8,
      "roughness": 0.25,
      "layers": 3,
      "scale": {
        "radius": 0.41,
        "height": 0.36
      }
    }
  },
  {
    "key": "twin_equinox",
    "name": "Song Nguyệt",
    "family": "balance",
    "description": "Hai vành đối xứng, ổn định ở mọi tốc độ.",
    "stats": {
      "hp": 125,
      "attack": 11,
      "defense": 10,
      "speed": 1.05,
      "spin_power": 1.05,
      "stamina": 1.1,
      "weight": 1.1,
      "crit_rate": 0.1
    },
    "design": {
      "shape": "equinox",
      "blade_count": 2,
      "primary": "#8f6bff",
      "secondary": "#c9d4e8",
      "accent": "#d0b3ff",
      "glow": "#a78bfa",
      "metalness": 0.88,
      "roughness": 0.24,
      "layers": 3,
      "scale": {
        "radius": 0.44,
        "height": 0.33
      }
    }
  },
  {
    "key": "zenith_harmony",
    "name": "Hài Hòa Đỉnh",
    "family": "balance",
    "description": "Ba vành quỹ đạo, cân bằng hoàn hảo giữa công và thủ.",
    "stats": {
      "hp": 128,
      "attack": 11,
      "defense": 11,
      "speed": 1,
      "spin_power": 1.1,
      "stamina": 1.1,
      "weight": 1.08,
      "crit_rate": 0.1
    },
    "design": {
      "shape": "harmony",
      "blade_count": 3,
      "primary": "#ffffff",
      "secondary": "#2a1b3d",
      "accent": "#ff8ad8",
      "glow": "#ffb3ec",
      "metalness": 0.75,
      "roughness": 0.2,
      "layers": 4,
      "scale": {
        "radius": 0.43,
        "height": 0.35
      }
    }
  },
  {
    "key": "aurum_sovereign",
    "name": "Vương Kim",
    "family": "legendary",
    "description": "Vương miện hoàng kim, chỉ số vượt trội toàn diện.",
    "stats": {
      "hp": 145,
      "attack": 14,
      "defense": 12,
      "speed": 1.1,
      "spin_power": 1.25,
      "stamina": 1.2,
      "weight": 1.2,
      "crit_rate": 0.16
    },
    "design": {
      "shape": "sovereign",
      "blade_count": 8,
      "primary": "#ffcf4d",
      "secondary": "#5a1b1b",
      "accent": "#ff4d6d",
      "glow": "#ffd76a",
      "metalness": 1,
      "roughness": 0.15,
      "layers": 5,
      "scale": {
        "radius": 0.46,
        "height": 0.4
      }
    }
  },
  {
    "key": "void_prism",
    "name": "Lăng Kính Hư Không",
    "family": "special",
    "description": "Lăng kính hư không, năng lượng bí ẩn khó lường.",
    "stats": {
      "hp": 118,
      "attack": 13,
      "defense": 9,
      "speed": 1.15,
      "spin_power": 1.3,
      "stamina": 1.05,
      "weight": 1,
      "crit_rate": 0.18
    },
    "design": {
      "shape": "prism",
      "blade_count": 5,
      "primary": "#1c1230",
      "secondary": "#6d28d9",
      "accent": "#22d3ee",
      "glow": "#a855f7",
      "metalness": 0.9,
      "roughness": 0.2,
      "layers": 4,
      "scale": {
        "radius": 0.42,
        "height": 0.38
      }
    }
  }
];

export const DEFAULT_SPIN_BUFFS: SpinBuffDef[] = [
  {
    "key": "attack_boost",
    "name": "Tăng Sát Thương",
    "duration": 12,
    "max_stack": 2,
    "stack_rule": "stack",
    "color": "#ff5533",
    "params": {
      "attack_mult": 1.45
    }
  },
  {
    "key": "speed_boost",
    "name": "Tăng Tốc Độ",
    "duration": 10,
    "max_stack": 2,
    "stack_rule": "stack",
    "color": "#4fd8ff",
    "params": {
      "speed_mult": 1.35
    }
  },
  {
    "key": "defense_boost",
    "name": "Tăng Phòng Thủ",
    "duration": 12,
    "max_stack": 2,
    "stack_rule": "stack",
    "color": "#7dd3fc",
    "params": {
      "defense_mult": 1.4
    }
  },
  {
    "key": "shield",
    "name": "Khiên Chắn",
    "duration": 8,
    "max_stack": 1,
    "stack_rule": "refresh",
    "color": "#a78bfa",
    "params": {
      "shield_hp": 40
    }
  },
  {
    "key": "spin_boost",
    "name": "Tăng Xoáy",
    "duration": 10,
    "max_stack": 2,
    "stack_rule": "stack",
    "color": "#facc15",
    "params": {
      "spin_mult": 1.5
    }
  },
  {
    "key": "life_steal",
    "name": "Hút Máu",
    "duration": 12,
    "max_stack": 1,
    "stack_rule": "refresh",
    "color": "#fb7185",
    "params": {
      "life_steal": 0.3
    }
  },
  {
    "key": "critical_hit",
    "name": "Chí Mạng",
    "duration": 10,
    "max_stack": 2,
    "stack_rule": "stack",
    "color": "#f97316",
    "params": {
      "crit_bonus": 0.25
    }
  },
  {
    "key": "knockback",
    "name": "Đẩy Lùi",
    "duration": 8,
    "max_stack": 1,
    "stack_rule": "refresh",
    "color": "#38bdf8",
    "params": {
      "knockback_mult": 2
    }
  },
  {
    "key": "regeneration",
    "name": "Hồi Máu",
    "duration": 10,
    "max_stack": 2,
    "stack_rule": "stack",
    "color": "#34d399",
    "params": {
      "regen_per_sec": 4
    }
  },
  {
    "key": "invincible",
    "name": "Bất Tử",
    "duration": 5,
    "max_stack": 1,
    "stack_rule": "replace",
    "color": "#ffffff",
    "params": {
      "invincible": true
    }
  }
];

export const DEFAULT_SPIN_GIFTS: SpinGiftMapping[] = [
  {
    "gift_key": "rose",
    "gift_name": "Rose",
    "tier": "small",
    "coins": 1,
    "action": "summon_top",
    "payload": {
      "pool": "standard"
    }
  },
  {
    "gift_key": "ice cream",
    "gift_name": "Ice Cream",
    "tier": "small",
    "coins": 5,
    "action": "summon_top",
    "payload": {
      "pool": "standard"
    }
  },
  {
    "gift_key": "fireworks",
    "gift_name": "Fireworks",
    "tier": "medium",
    "coins": 25,
    "action": "activate_buff",
    "payload": {
      "buff_pool": [
        "speed_boost",
        "critical_hit"
      ]
    }
  },
  {
    "gift_key": "rainbow",
    "gift_name": "Rainbow",
    "tier": "medium",
    "coins": 60,
    "action": "activate_buff",
    "payload": {
      "buff_pool": [
        "shield",
        "defense_boost"
      ]
    }
  },
  {
    "gift_key": "lucky cat",
    "gift_name": "Lucky Cat",
    "tier": "large",
    "coins": 100,
    "action": "activate_buff",
    "payload": {
      "buff_pool": [
        "life_steal",
        "regeneration"
      ]
    }
  },
  {
    "gift_key": "ufo",
    "gift_name": "UFO",
    "tier": "large",
    "coins": 200,
    "action": "upgrade_top",
    "payload": {
      "levels": 1
    }
  },
  {
    "gift_key": "meteor",
    "gift_name": "Meteor",
    "tier": "large",
    "coins": 350,
    "action": "activate_buff",
    "payload": {
      "buff_pool": [
        "knockback",
        "attack_boost"
      ]
    }
  },
  {
    "gift_key": "dragon",
    "gift_name": "Dragon",
    "tier": "special",
    "coins": 500,
    "action": "activate_buff",
    "payload": {
      "buff_pool": [
        "invincible",
        "spin_boost"
      ]
    }
  },
  {
    "gift_key": "galaxy",
    "gift_name": "Galaxy",
    "tier": "special",
    "coins": 1000,
    "action": "summon_top",
    "payload": {
      "type": "aurum_sovereign"
    }
  }
];

export const DEFAULT_SPIN_ROUNDS: SpinRoundsConfig = {
  "wait_seconds": 0,
  "countdown_seconds": 0,
  "battle_max_seconds": 90,
  "final_battle_seconds": 45,
  "results_seconds": 12,
  "break_seconds": 8,
  "min_tops_to_start": 2,
  "max_tops": 0,
  "final_battle_at_alive": 2,
  "win_condition": "last_alive",
  "spawn_grace_seconds": 1.5,
  "allow_join_mid_battle": true
};

export const DEFAULT_SPIN_ARENA: SpinArenaConfig = {
  "radius": 6,
  "bowl_depth": 0.85,
  "wall_height": 0.9,
  "wall_thickness": 0.35,
  "segments": 96,
  "floor_color": "#10131c",
  "ring_color": "#2de2ff",
  "accent_color": "#ff2e88",
  "grid_color": "#1c2433",
  "fog_color": "#05060a",
  "camera": {
    "pitch_deg": 44,
    "distance": 15.5,
    "fov": 48,
    "shake": 0.35,
    "zoom_battle": 14.2
  },
  "gravity": 22,
  "center_force": 25,
  "top_restitution": 0.45,
  "top_friction": 0.55,
  "floor_friction": 0.9,
  "spin_decay": 0.06,
  "balance_force": 3.2,
  "knockback_scale": 2.4
};

export const DEFAULT_SPIN_TIKTOK: SpinTikTokConfig = {
  "mode": "mock",
  "username": "",
  "connector_url": "",
  "dedupe_ttl_seconds": 180,
  "rate_limit_per_second": 8,
  "per_user_cooldown_seconds": 0.6,
  "queue_max": 1000,
  "combo_window_seconds": 3.5,
  "combo_upgrade_threshold": 5,
  "follow_grants_slot": true,
  "like_gift_threshold": 150,
  "share_grants_buff": false,
  "auto_reconnect": true,
  "reconnect_max_backoff_seconds": 30,
  "gift_auto_buff": true,
  "gift_auto_buff_by_tier": {
    "small": [
      "speed_boost"
    ],
    "medium": [
      "attack_boost",
      "defense_boost"
    ],
    "large": [
      "life_steal",
      "regeneration"
    ],
    "special": [
      "invincible",
      "spin_boost"
    ]
  }
};

export const DEFAULT_SPIN_SETTINGS: SpinSettings = {
  rounds: DEFAULT_SPIN_ROUNDS,
  arena: DEFAULT_SPIN_ARENA,
  tiktok: DEFAULT_SPIN_TIKTOK,
};
