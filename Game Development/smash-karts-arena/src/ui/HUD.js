import * as THREE from 'three';
import { ARENA_HALF_SIZE, KART_CONFIG, PLATFORM_HALF_SIZE } from '../config.js';

export class HUD {
  constructor() {
    this.hudRoot = document.getElementById('hud');
    this.killsEl = document.getElementById('hud-kills');
    this.deathsEl = document.getElementById('hud-deaths');
    this.rankEl = document.getElementById('hud-rank');
    this.timerEl = document.getElementById('hud-timer');
    this.killFeedEl = document.getElementById('kill-feed');
    this.muteBtn = document.getElementById('mute-btn');

    this.weaponSlotEl = document.getElementById('weapon-slot');
    this.weaponIconEl = document.getElementById('weapon-icon');
    this.weaponNameEl = document.getElementById('weapon-name');
    this.weaponHintEl = document.getElementById('weapon-hint');

    this.hpTextEl = document.getElementById('hp-text');
    this.hpFillEl = document.getElementById('hp-fill');
    this.driftFillEl = document.getElementById('drift-fill');
    this.speedTextEl = document.getElementById('speed-text');

    this.shieldBadgeEl = document.getElementById('shield-timer-bar');
    this.shieldTimeEl = document.getElementById('shield-time');

    this.respawnOverlayEl = document.getElementById('respawn-overlay');
    this.respawnKillerEl = document.getElementById('respawn-killer');
    this.centerBannerEl = document.getElementById('center-banner');

    this.nameplatesLayer = document.getElementById('nameplates-layer');
    this.nameplates = new Map();

    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');

    this.startScreenEl = document.getElementById('start-screen');
    this.podiumScreenEl = document.getElementById('podium-screen');
    this.podiumHeadlineEl = document.getElementById('podium-headline');
    this.podiumTop3El = document.getElementById('podium-top3');
    this.leaderboardListEl = document.getElementById('leaderboard-list');

    this.bannerTimer = 0;
    this._projVec = new THREE.Vector3();
  }

  showMatchHUD(visible) {
    this.hudRoot.classList.toggle('hidden', !visible);
  }

  showStartScreen(visible) {
    this.startScreenEl.classList.toggle('hidden', !visible);
  }

  showPodiumScreen(visible) {
    this.podiumScreenEl.classList.toggle('hidden', !visible);
  }

  setMuteIcon(muted) {
    this.muteBtn.textContent = muted ? '🔇' : '🔊';
  }

  showBanner(text, duration = 1.8) {
    this.centerBannerEl.textContent = text;
    this.centerBannerEl.classList.remove('hidden');
    this.bannerTimer = duration;
  }

  initNameplates(karts) {
    this.nameplatesLayer.innerHTML = '';
    this.nameplates.clear();

    for (const kart of karts) {
      if (kart.isPlayer) continue;
      const el = document.createElement('div');
      el.className = 'nameplate';

      const tag = document.createElement('div');
      tag.className = 'nameplate-tag';
      tag.textContent = kart.name;
      tag.style.borderColor = kart.colorHex;

      const track = document.createElement('div');
      track.className = 'nameplate-hp-track';
      const fill = document.createElement('div');
      fill.className = 'nameplate-hp-fill';
      track.appendChild(fill);

      el.append(tag, track);
      this.nameplatesLayer.appendChild(el);
      this.nameplates.set(kart.id, { el, fill });
    }
  }

  addKillFeed(attacker, victim, icon = '💥') {
    const entry = document.createElement('div');
    entry.className = 'kill-entry';
    if (attacker?.isPlayer) entry.classList.add('player-kill');
    else if (victim?.isPlayer) entry.classList.add('player-death');

    const attackerName = attacker ? (attacker.isPlayer ? 'You' : attacker.name) : 'Arena';
    const victimName = victim.isPlayer ? 'you' : victim.name;
    const verb = attacker?.isPlayer ? 'blasted' : 'wrecked';

    entry.textContent = `${icon} ${attackerName} ${verb} ${victimName}!`;
    this.killFeedEl.prepend(entry);

    while (this.killFeedEl.children.length > 5) {
      this.killFeedEl.lastElementChild.remove();
    }

    setTimeout(() => {
      if (entry.parentNode) entry.remove();
    }, 4500);
  }

  clearKillFeed() {
    this.killFeedEl.innerHTML = '';
  }

  update(dt, timeRemaining, player, karts, weaponManager, arena, camera, renderer) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.centerBannerEl.classList.add('hidden');
      }
    }

    const secs = Math.max(0, Math.ceil(timeRemaining));
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    this.timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    this.timerEl.classList.toggle('urgent', secs <= 20);

    this.killsEl.textContent = player.kills;
    this.deathsEl.textContent = player.deaths;

    const sorted = this.getRankedStandings(karts);
    const rankIdx = sorted.findIndex((k) => k === player) + 1;
    this.rankEl.textContent = `#${rankIdx}`;

    if (player.weapon) {
      this.weaponSlotEl.classList.remove('empty');
      this.weaponSlotEl.classList.add('armed');
      this.weaponIconEl.textContent = player.weapon.icon;
      this.weaponNameEl.textContent = player.weapon.name;
      this.weaponHintEl.textContent = 'SPACE or Left-Click to fire!';
    } else {
      this.weaponSlotEl.classList.add('empty');
      this.weaponSlotEl.classList.remove('armed');
      this.weaponIconEl.textContent = '?';
      this.weaponNameEl.textContent = 'NO WEAPON';
      this.weaponHintEl.textContent = 'Drive through a Mystery Box!';
    }

    this.hpTextEl.textContent = Math.ceil(player.health);
    this.hpFillEl.style.width = `${Math.max(0, player.health)}%`;
    this.hpFillEl.style.background =
      player.health > 50
        ? 'linear-gradient(90deg, #22c55e, #4ade80)'
        : player.health > 25
          ? 'linear-gradient(90deg, #f59e0b, #facc15)'
          : 'linear-gradient(90deg, #dc2626, #f87171)';

    const kmh = Math.round(player.getHorizontalSpeed() * 3.1);
    this.speedTextEl.textContent = `${kmh} km/h`;
    const driftPct = player.isDrifting
      ? Math.min(100, (player.driftCharge / KART_CONFIG.driftChargeThreshold) * 100)
      : 0;
    this.driftFillEl.style.width = `${driftPct}%`;
    this.driftFillEl.style.background =
      driftPct >= 100
        ? 'linear-gradient(90deg, #38bdf8, #818cf8)'
        : 'linear-gradient(90deg, #f97316, #facc15)';

    if (player.shieldTimer > 0 && player.alive) {
      this.shieldBadgeEl.classList.remove('hidden');
      this.shieldTimeEl.textContent = `${player.shieldTimer.toFixed(1)}s`;
    } else {
      this.shieldBadgeEl.classList.add('hidden');
    }

    if (!player.alive) {
      this.respawnOverlayEl.classList.remove('hidden');
      this.respawnKillerEl.textContent = `Blasted by ${player.lastKillerName || 'Rival'} — Respawning in ${player.respawnTimer.toFixed(1)}s`;
    } else {
      this.respawnOverlayEl.classList.add('hidden');
    }

    this._updateNameplates(karts, camera, renderer);
    this._drawMinimap(player, karts, weaponManager, arena);
  }

  _updateNameplates(karts, camera, renderer) {
    const width = renderer.domElement.clientWidth;
    const height = renderer.domElement.clientHeight;

    for (const kart of karts) {
      if (kart.isPlayer) continue;
      const np = this.nameplates.get(kart.id);
      if (!np) continue;

      if (!kart.alive) {
        np.el.style.opacity = '0';
        continue;
      }

      this._projVec.set(kart.pos.x, kart.pos.y + 2.35, kart.pos.z);
      const dist = this._projVec.distanceTo(camera.position);
      this._projVec.project(camera);

      if (this._projVec.z > 1 || dist > 95) {
        np.el.style.opacity = '0';
        continue;
      }

      const x = (this._projVec.x * 0.5 + 0.5) * width;
      const y = (-this._projVec.y * 0.5 + 0.5) * height;
      const fade = dist > 65 ? 1 - (dist - 65) / 30 : 1;

      np.el.style.left = `${x}px`;
      np.el.style.top = `${y}px`;
      np.el.style.opacity = String(Math.max(0, Math.min(1, fade)));
      np.fill.style.width = `${Math.max(0, kart.health)}%`;
    }
  }

  _drawMinimap(player, karts, weaponManager, arena) {
    const ctx = this.minimapCtx;
    const size = this.minimapCanvas.width;
    const half = size / 2;
    const scale = (size - 16) / (ARENA_HALF_SIZE * 2);

    ctx.clearRect(0, 0, size, size);

    // Arena turf background
    ctx.fillStyle = '#15342b';
    ctx.fillRect(8, 8, size - 16, size - 16);

    // Ramps
    ctx.fillStyle = '#b45309';
    for (const r of arena.ramps) {
      const rx = half + r.minX * scale;
      const rz = half + r.minZ * scale;
      const rw = (r.maxX - r.minX) * scale;
      const rd = (r.maxZ - r.minZ) * scale;
      ctx.fillRect(rx, rz, rw, rd);
    }

    // Crates & Pillars
    ctx.fillStyle = '#64748b';
    for (const obs of arena.coverBoxes) {
      const ox = half + obs.minX * scale;
      const oz = half + obs.minZ * scale;
      const ow = (obs.maxX - obs.minX) * scale;
      const od = (obs.maxZ - obs.minZ) * scale;
      ctx.fillRect(ox, oz, ow, od);
    }

    // Boost Pads
    ctx.fillStyle = '#0ea5e9';
    for (const pad of arena.boostPads) {
      ctx.fillRect(half + pad.x * scale - 2.5, half + pad.z * scale - 2.5, 5, 5);
    }

    // Central elevated platform
    const pW = PLATFORM_HALF_SIZE * 2 * scale;
    ctx.fillStyle = '#334155';
    ctx.fillRect(half - pW / 2, half - pW / 2, pW, pW);
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1;
    ctx.strokeRect(half - pW / 2, half - pW / 2, pW, pW);

    // Mystery Boxes
    for (const box of weaponManager.boxes) {
      if (!box.active) continue;
      const mx = half + box.pos.x * scale;
      const my = half + box.pos.z * scale;
      ctx.fillStyle = '#facc15';
      ctx.fillRect(mx - 2.4, my - 2.4, 4.8, 4.8);
    }

    // Active Spiky Mines
    for (const mine of weaponManager.mines) {
      const mx = half + mine.pos.x * scale;
      const my = half + mine.pos.z * scale;
      ctx.beginPath();
      ctx.arc(mx, my, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#c084fc';
      ctx.fill();
    }

    // Bot dots
    for (const k of karts) {
      if (k.isPlayer || !k.alive) continue;
      const kx = half + k.pos.x * scale;
      const ky = half + k.pos.z * scale;
      ctx.beginPath();
      ctx.arc(kx, ky, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = k.colorHex;
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Player directional triangle
    if (player.alive) {
      const px = half + player.pos.x * scale;
      const py = half + player.pos.z * scale;
      ctx.save();
      ctx.translate(px, py);
      const angle = Math.atan2(Math.cos(player.yaw), Math.sin(player.yaw));
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-5, -4.5);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-5, 4.5);
      ctx.closePath();
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  getRankedStandings(karts) {
    return [...karts].sort((a, b) => {
      if (b.kills !== a.kills) return b.kills - a.kills;
      return a.deaths - b.deaths;
    });
  }

  renderPodium(karts) {
    const ranked = this.getRankedStandings(karts);
    const winner = ranked[0];
    this.podiumHeadlineEl.textContent = winner.isPlayer
      ? '🏆 VICTORY! YOU RULE THE ARENA!'
      : `🏁 ${winner.name.toUpperCase()} WINS THE MATCH!`;

    const medals = ['🥇', '🥈', '🥉'];
    this.podiumTop3El.innerHTML = '';
    for (let i = 0; i < Math.min(3, ranked.length); i++) {
      const k = ranked[i];
      const pillar = document.createElement('div');
      pillar.className = `podium-pillar place-${i + 1}`;
      pillar.innerHTML = `
        <div class="podium-medal">${medals[i]}</div>
        <div class="podium-name" style="color: ${k.colorHex}">${k.name}${k.isPlayer ? ' (You)' : ''}</div>
        <div class="podium-kd">${k.kills} Kills · ${k.deaths} Deaths</div>
      `;
      this.podiumTop3El.appendChild(pillar);
    }

    this.leaderboardListEl.innerHTML = '';
    ranked.forEach((k, idx) => {
      const row = document.createElement('div');
      row.className = `lb-row${k.isPlayer ? ' is-player' : ''}`;
      row.innerHTML = `
        <span>#${idx + 1} &nbsp; <span style="color:${k.colorHex}">●</span> ${k.name}${k.isPlayer ? ' (You)' : ''}</span>
        <span>${k.kills} K / ${k.deaths} D</span>
      `;
      this.leaderboardListEl.appendChild(row);
    });
  }
}
