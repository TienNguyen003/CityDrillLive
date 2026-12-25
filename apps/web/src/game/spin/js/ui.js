/* DOM HUD: round header, player cards, leaderboard, gift feed, banners, damage numbers. */

const BUFF_SHORT = {
  attack_boost: 'ST',
  speed_boost: 'TỐC',
  defense_boost: 'THỦ',
  shield: 'KHIÊN',
  spin_boost: 'XOÁY',
  life_steal: 'HÚT',
  critical_hit: 'CHÍ',
  knockback: 'ĐẨY',
  regeneration: 'HỒI',
  invincible: 'BẤT TỬ',
};

const PHASE_SHORT = {
  waiting: 'ĐANG CHỜ',
  countdown: 'CHUẨN BỊ',
  battle: 'CHIẾN ĐẤU',
  final_battle: 'CHUNG KẾT',
  victory: 'VÔ ĐỊCH',
  results: 'KẾT QUẢ',
  reset: 'LÀM MỚI',
};

const CONNECTION_LABELS = {
  online: 'trực tuyến',
  offline: 'mất kết nối',
  connecting: 'đang kết nối',
};

export function esc(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export class UI {
  constructor() {
    this.roundPill = document.getElementById('round-pill');
    this.roundTimer = document.getElementById('round-timer');
    this.roundSub = document.getElementById('round-sub');
    this.connDot = document.getElementById('conn-dot');
    this.connText = document.getElementById('conn-text');
    this.playerCount = document.getElementById('player-count');
    this.playersList = document.getElementById('players-list');
    this.leaderboardList = document.getElementById('leaderboard-list');
    this.leaderboardRound = document.getElementById('leaderboard-round');
    this.giftFeed = document.getElementById('gift-feed');
    this.banner = document.getElementById('center-banner');
    this.bannerMain = document.getElementById('banner-main');
    this.bannerSub = document.getElementById('banner-sub');
    this.phaseLine = document.getElementById('phase-line');

    this.playerNodes = new Map();
    this.bannerTimer = null;
    this.countdownValue = null;
  }

  setConnection(status) {
    this.connDot.classList.toggle('online', status === 'online');
    this.connDot.classList.toggle('offline', status === 'offline');
    this.connText.textContent = CONNECTION_LABELS[status] || status;
  }

  setMaxTops(maxTops) {
    this.maxTops = Number(maxTops) || null;
  }

  formatTime(seconds) {
    if (seconds === null || seconds === undefined) return '--:--';
    const total = Math.max(0, Math.ceil(seconds));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  setRound(round) {
    if (!round) return;
    this.roundPill.textContent = PHASE_SHORT[round.phase] || round.phase.replace('_', ' ').toUpperCase();
    this.roundPill.className = `round-pill ${round.phase}`;
    this.roundTimer.textContent = this.formatTime(round.time_left);
    this.roundSub.textContent = `VÒNG ${round.number}${round.is_final ? ' • CHUNG KẾT' : ''}`;
    this.leaderboardRound.textContent = `V${round.number}`;
    this.phaseLine.textContent = round.label || '';

    if (round.phase === 'countdown' && round.countdown !== null && round.countdown > 0) {
      if (round.countdown !== this.countdownValue) {
        this.countdownValue = round.countdown;
        this.showCountdown(round.countdown);
      }
    } else {
      this.countdownValue = null;
    }
  }

  showCountdown(n) {
    this.bannerMain.innerHTML = `<span class="banner-count">${esc(n)}</span>`;
    this.bannerSub.textContent = 'CHUẨN BỊ';
    this.banner.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.banner.classList.remove('show'), 820);
  }

  showBanner(main, sub = '', { duration = 2400, kind = '' } = {}) {
    this.bannerMain.textContent = main;
    this.bannerMain.className = `banner-main ${kind}`;
    this.bannerSub.textContent = sub;
    this.banner.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.banner.classList.remove('show'), duration);
  }

  _createPlayerCard(top) {
    const root = document.createElement('div');
    root.className = 'player-card';
    root.style.setProperty('--c', top.avatar.color);
    root.innerHTML = `
      <div class="avatar" style="--c:${esc(top.avatar.color)}">
        <span class="initials">${esc(top.avatar.initials)}</span>
        <span class="lvl">L1</span>
      </div>
      <div class="pc-body">
        <div class="pc-row"><span class="pc-name"></span><span class="pc-type"></span></div>
        <div class="hp-bar"><div class="hp-fill"></div></div>
        <div class="pc-row small"><span class="hp-text"></span><span class="pc-dmg"></span></div>
        <div class="buff-row"></div>
      </div>`;
    return {
      root,
      lvl: root.querySelector('.lvl'),
      name: root.querySelector('.pc-name'),
      type: root.querySelector('.pc-type'),
      hpFill: root.querySelector('.hp-fill'),
      hpText: root.querySelector('.hp-text'),
      dmg: root.querySelector('.pc-dmg'),
      buffRow: root.querySelector('.buff-row'),
    };
  }

  _updatePlayerCard(node, top) {
    node.root.classList.toggle('dead', !top.alive);
    node.lvl.textContent = `L${top.level}`;
    node.name.textContent = top.champion ? `👑 ${top.name}` : top.name;
    node.type.textContent = top.type_name;
    const pct = Math.round((top.hp_pct ?? 0) * 100);
    node.hpFill.style.width = `${pct}%`;
    node.hpFill.className = `hp-fill${pct <= 25 ? ' low' : pct <= 55 ? ' mid' : ''}`;
    node.hpText.textContent = `${Math.round(top.hp)}/${Math.round(top.max_hp)}${top.shield > 0 ? ` +${Math.round(top.shield)}` : ''}`;
    node.dmg.textContent = `⚔ ${Math.round(top.damage)}${top.knockouts ? ` • ☠ ${top.knockouts}` : ''}`;
    const buffs = top.buffs || [];
    node.buffRow.innerHTML = buffs.slice(0, 5).map((buff) => {
      const short = BUFF_SHORT[buff.key] || buff.name.slice(0, 4).toUpperCase();
      return `<span class="buff-chip" style="--c:${esc(buff.color)}">${esc(short)}${buff.stacks > 1 ? ` x${buff.stacks}` : ''} <i>${Math.ceil(buff.time_left)}s</i></span>`;
    }).join('');
  }

  renderPlayers(tops = []) {
    const seen = new Set();
    for (const top of tops) {
      seen.add(top.id);
      let node = this.playerNodes.get(top.id);
      if (!node) {
        node = this._createPlayerCard(top);
        this.playerNodes.set(top.id, node);
        this.playersList.appendChild(node.root);
      }
      this._updatePlayerCard(node, top);
    }
    for (const [id, node] of this.playerNodes) {
      if (!seen.has(id)) {
        node.root.remove();
        this.playerNodes.delete(id);
      }
    }
    this.playerCount.textContent = this.maxTops
      ? `${tops.length}/${this.maxTops}`
      : String(tops.length);
  }

  renderLeaderboard(rows = []) {
    this.leaderboardList.innerHTML = rows.slice(0, 8).map((row) => `
      <li class="lb-row ${row.rank === 1 ? 'top1' : row.rank === 2 ? 'top2' : row.rank === 3 ? 'top3' : ''} ${row.alive ? '' : 'dead'}">
        <span class="lb-rank">${row.rank}</span>
        <span class="lb-avatar" style="--c:${esc(row.avatar.color)}">${esc(row.avatar.initials)}</span>
        <span class="lb-main">
          <span class="lb-name">${row.champion ? '👑 ' : ''}${esc(row.name)}</span>
          <span class="lb-stats"><span>⚔ <b>${Math.round(row.damage)}</b></span><span>☠ ${row.knockouts}</span><span>⏱ ${row.survival}s</span></span>
        </span>
        <span class="lb-hp"><i style="width:${Math.round((row.hp_pct ?? 0) * 100)}%"></i></span>
      </li>`).join('');
  }

  pushFeed({ icon = '◆', color = '#2de2ff', title = '', sub = '' }) {
    const item = document.createElement('div');
    item.className = 'feed-item';
    item.style.setProperty('--c', color);
    item.innerHTML = `
      <div class="feed-icon">${esc(icon)}</div>
      <div class="feed-text">${title}${sub ? `<div class="feed-sub">${sub}</div>` : ''}</div>`;
    this.giftFeed.appendChild(item);
    while (this.giftFeed.children.length > 7) this.giftFeed.removeChild(this.giftFeed.firstChild);
    setTimeout(() => {
      item.classList.add('out');
      setTimeout(() => item.remove(), 480);
    }, 7000);
  }
}
