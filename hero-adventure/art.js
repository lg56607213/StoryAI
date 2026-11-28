/* 배경 그림 — 테마마다 하늘·먼 풍경·중간 나무·땅·앞 수풀을 층으로 그린다. 카메라가 움직이면 층마다 다른 속도로 흐른다.
   Art.scene(theme, W, opt) → { back, ground, front } HTML. 테마는 THEMES 표에 한 덩어리씩.
   나중에 실제 그림(PNG)으로 바꿀 때도 이 층 구조(far / mid / ground / near)를 그대로 쓰면 된다. */
(function () {
  'use strict';
  const FACTORS = { far: 0.3, mid: 0.6, near: 1.25 };
  const rnd = (seed) => () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const widthPct = (W, f) => (1 + (W - 1) * f) * 100;

  // ── 낱개 그림 ───────────────────────────────────────────────
  const M = {
    round: (c1, c2) => `<svg viewBox="0 0 100 140"><path d="M44 140 L46 82 Q50 76 54 82 L56 140Z" fill="#8a5a3b"/><path d="M50 96 L36 80 M50 104 L64 88" stroke="#8a5a3b" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="52" r="40" fill="${c1}"/><circle cx="24" cy="70" r="24" fill="${c1}"/><circle cx="76" cy="70" r="24" fill="${c1}"/><circle cx="38" cy="38" r="20" fill="${c2}" opacity=".7"/></svg>`,
    pine: (c1, c2) => `<svg viewBox="0 0 100 150"><rect x="44" y="118" width="12" height="32" rx="3" fill="#7a4e33"/><path d="M50 4 L82 54 H66 L92 92 H72 L98 126 H2 L28 92 H8 L34 54 H18Z" fill="${c1}"/><path d="M50 4 L34 54 H44 L24 92 H38 L20 120 L50 60Z" fill="${c2}" opacity=".45"/></svg>`,
    snowpine: (c1) => `<svg viewBox="0 0 100 150"><rect x="44" y="118" width="12" height="32" rx="3" fill="#7a4e33"/><path d="M50 4 L82 54 H66 L92 92 H72 L98 126 H2 L28 92 H8 L34 54 H18Z" fill="${c1}"/><path d="M50 4 L66 30 Q50 38 34 30Z M34 54 Q50 64 66 54 L74 66 Q50 74 26 66Z M28 92 Q50 104 72 92 L80 104 Q50 112 20 104Z" fill="#fff"/></svg>`,
    palm: (c1, c2) => `<svg viewBox="0 0 100 150"><path d="M48 150 Q44 100 54 50 L60 52 Q52 100 56 150Z" fill="#a57a4f"/><path d="M57 50 Q30 30 6 46 Q30 38 57 54Z M57 50 Q84 28 98 50 Q78 40 57 54Z M57 50 Q46 14 24 8 Q48 22 55 52Z M57 50 Q72 14 92 14 Q70 26 59 52Z" fill="${c1}"/><circle cx="54" cy="56" r="5" fill="${c2}"/><circle cx="62" cy="58" r="5" fill="${c2}"/></svg>`,
    weed: (c1, c2) => `<svg viewBox="0 0 60 150"><path d="M30 150 Q10 120 30 90 Q50 60 30 30 Q20 15 28 0" fill="none" stroke="${c1}" stroke-width="10" stroke-linecap="round"/><path d="M30 120 Q50 110 46 96 M28 70 Q8 62 12 48" fill="none" stroke="${c2}" stroke-width="7" stroke-linecap="round"/></svg>`,
    coral: (c1, c2) => `<svg viewBox="0 0 100 100"><path d="M50 100 V60 M50 70 L30 44 V24 M50 64 L70 40 V18 M30 52 L16 40 M70 50 L86 36" fill="none" stroke="${c1}" stroke-width="10" stroke-linecap="round"/><circle cx="30" cy="22" r="6" fill="${c2}"/><circle cx="70" cy="16" r="6" fill="${c2}"/><circle cx="16" cy="38" r="5" fill="${c2}"/><circle cx="86" cy="34" r="5" fill="${c2}"/></svg>`,
    fern: (c1, c2) => `<svg viewBox="0 0 100 100"><path d="M50 100 Q48 60 20 30 M50 100 Q52 60 80 28 M50 100 Q50 50 50 10 M50 100 Q40 76 8 66 M50 100 Q60 76 92 64" fill="none" stroke="${c1}" stroke-width="9" stroke-linecap="round"/><path d="M50 100 Q50 50 50 10" fill="none" stroke="${c2}" stroke-width="4"/></svg>`,
    cactus: (c1) => `<svg viewBox="0 0 100 140"><rect x="38" y="20" width="24" height="120" rx="12" fill="${c1}"/><path d="M38 80 H22 Q14 80 14 70 V44" fill="none" stroke="${c1}" stroke-width="16" stroke-linecap="round"/><path d="M62 64 H78 Q86 64 86 54 V34" fill="none" stroke="${c1}" stroke-width="16" stroke-linecap="round"/><circle cx="50" cy="18" r="6" fill="#ff7fa8"/></svg>`,
    crystal: (c1, c2) => `<svg viewBox="0 0 100 100"><path d="M30 100 L22 50 L36 20 L48 50 L44 100Z" fill="${c1}"/><path d="M50 100 L46 40 L62 6 L76 40 L70 100Z" fill="${c2}"/><path d="M70 100 L72 60 L84 40 L92 64 L86 100Z" fill="${c1}"/><path d="M62 6 L58 40 L62 100" stroke="#fff" stroke-width="2" opacity=".6" fill="none"/></svg>`,
    hanok: (c1, c2) => `<svg viewBox="0 0 120 100"><rect x="18" y="52" width="84" height="40" fill="#f6ead2"/><path d="M28 52 V92 M50 52 V92 M70 52 V92 M92 52 V92" stroke="#a0623a" stroke-width="4"/><rect x="54" y="62" width="12" height="16" fill="#f3d9a8" stroke="#a0623a" stroke-width="2"/><path d="M2 46 Q20 54 34 40 L60 26 L86 40 Q100 54 118 46 Q106 60 94 56 H26 Q14 60 2 46Z" fill="${c1}"/><path d="M34 40 L60 26 L86 40" fill="none" stroke="${c2}" stroke-width="3"/><rect x="10" y="92" width="100" height="8" fill="#c9b08a"/></svg>`,
    tower: (c1, c2) => `<svg viewBox="0 -12 80 162"><rect x="14" y="50" width="52" height="100" fill="${c2}"/><path d="M8 56 L40 4 L72 56Z" fill="${c1}"/><rect x="30" y="80" width="20" height="26" rx="10" fill="#6a4a7a"/><path d="M40 4 V-10" stroke="#a0623a" stroke-width="3"/><path d="M40 -10 L56 -4 L40 2Z" fill="#ff6fa5"/></svg>`,
    building: (c1, c2) => `<svg viewBox="0 0 70 150"><rect x="6" y="20" width="58" height="130" rx="4" fill="${c1}"/>${[0, 1, 2, 3, 4, 5].map((r) => [0, 1, 2].map((c) => `<rect x="${14 + c * 16}" y="${32 + r * 19}" width="10" height="12" rx="2" fill="${c2}"/>`).join('')).join('')}</svg>`,
    rock: (c1, c2) => `<svg viewBox="0 0 100 60"><path d="M6 60 Q4 30 30 20 Q50 4 72 18 Q96 26 94 60Z" fill="${c1}"/><path d="M30 24 Q46 12 64 20" fill="none" stroke="${c2}" stroke-width="5" stroke-linecap="round"/></svg>`,
    flowerbush: (c1, c2) => `<svg viewBox="0 0 100 60"><circle cx="28" cy="40" r="22" fill="${c1}"/><circle cx="56" cy="30" r="28" fill="${c1}"/><circle cx="80" cy="42" r="18" fill="${c1}"/><circle cx="36" cy="30" r="5" fill="${c2}"/><circle cx="60" cy="18" r="5" fill="${c2}"/><circle cx="76" cy="36" r="5" fill="${c2}"/><circle cx="50" cy="42" r="5" fill="#fff"/></svg>`,
    igloo: () => `<svg viewBox="0 0 100 70"><path d="M8 70 Q8 10 50 10 Q92 10 92 70Z" fill="#f4fbff" stroke="#cfe6f5" stroke-width="3"/><path d="M14 46 H86 M24 28 H76 M30 46 V70 M50 10 V28 M70 46 V70" stroke="#cfe6f5" stroke-width="3"/><path d="M38 70 V54 Q50 42 62 54 V70Z" fill="#7aa8c8"/></svg>`,
    planet: (c1, c2) => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" fill="${c1}"/><ellipse cx="50" cy="52" rx="48" ry="12" fill="none" stroke="${c2}" stroke-width="6" transform="rotate(-15 50 52)"/><circle cx="40" cy="40" r="6" fill="#fff" opacity=".35"/></svg>`,
  };
  function bush(c1, c2, berry) {
    return `<svg viewBox="0 0 100 60"><circle cx="28" cy="40" r="22" fill="${c1}"/><circle cx="56" cy="30" r="28" fill="${c1}"/><circle cx="80" cy="42" r="18" fill="${c1}"/><circle cx="46" cy="22" r="11" fill="${c2}" opacity=".6"/>${berry ? `<circle cx="36" cy="36" r="4" fill="${berry}"/><circle cx="64" cy="44" r="4" fill="${berry}"/><circle cx="74" cy="30" r="4" fill="${berry}"/>` : ''}</svg>`;
  }
  const at = (x, b, h, inner, cls = '') => `<div class="obj ${cls}" style="left:${x}%;bottom:${b}%;height:${h}cqh">${inner}</div>`;
  const wide = (w, inner) => `<svg class="wide" viewBox="0 0 ${w} 100" preserveAspectRatio="none" aria-hidden="true">${inner}</svg>`;

  // ── 먼 풍경 실루엣 ───────────────────────────────────────────
  const FAR = {
    hills(w, base, amp, color, seed, bump = 30) {
      const r = rnd(seed); let d = `M0 100 L0 ${base}`;
      const n = Math.max(3, Math.round(w / bump));
      for (let i = 0; i < n; i++) { const x0 = (i / n) * w, x1 = ((i + 1) / n) * w; d += ` Q${((x0 + x1) / 2).toFixed(1)} ${(base - amp * (0.5 + r() * 0.8)).toFixed(1)} ${x1.toFixed(1)} ${(base + r() * 4 - 2).toFixed(1)}`; }
      return `<path d="${d} L${w} 100Z" fill="${color}"/>`;
    },
    pines(w, base, h, color, seed) {
      const r = rnd(seed); let d = `M0 100 L0 ${base}`;
      for (let x = 0; x < w;) { const tw = 4 + r() * 4, th = h * (0.6 + r() * 0.6); d += ` L${(x + tw / 2).toFixed(1)} ${(base - th).toFixed(1)} L${(x + tw).toFixed(1)} ${base}`; x += tw * (0.7 + r() * 0.3); }
      return `<path d="${d} L${w} 100Z" fill="${color}"/>`;
    },
    peaks(w, base, h, color, seed, snow) {
      const r = rnd(seed); let d = `M0 100 L0 ${base}`, caps = '';
      for (let x = 0; x < w;) {
        const tw = 18 + r() * 16, th = h * (0.6 + r() * 0.5), px = x + tw / 2, py = base - th;
        d += ` L${px.toFixed(1)} ${py.toFixed(1)} L${(x + tw).toFixed(1)} ${base}`;
        if (snow) caps += `<path d="M${(px - tw * 0.12).toFixed(1)} ${(py + th * 0.24).toFixed(1)} L${px.toFixed(1)} ${py.toFixed(1)} L${(px + tw * 0.12).toFixed(1)} ${(py + th * 0.24).toFixed(1)}Z" fill="#fff"/>`;
        x += tw * 0.8;
      }
      return `<path d="${d} L${w} 100Z" fill="${color}"/>${caps}`;
    },
    city(w, base, h, color, seed) {
      const r = rnd(seed); let s = '';
      for (let x = 0; x < w;) { const bw = 5 + r() * 6, bh = h * (0.4 + r() * 0.8); s += `<rect x="${x.toFixed(1)}" y="${(base - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${(100 - base + bh).toFixed(1)}" fill="${color}"/>`; x += bw + r() * 1.5; }
      return s;
    },
    castles(w, base, h, color, seed) {
      const r = rnd(seed); let s = FAR.hills(w, base + 4, 6, color, seed, 40);
      for (let x = 6; x < w; x += 30 + r() * 20) { const th = h * (0.7 + r() * 0.5); s += `<rect x="${x.toFixed(1)}" y="${(base - th).toFixed(1)}" width="5" height="${(th + 6).toFixed(1)}" fill="${color}"/><path d="M${(x - 1.5).toFixed(1)} ${(base - th).toFixed(1)} L${(x + 2.5).toFixed(1)} ${(base - th - h * 0.35).toFixed(1)} L${(x + 6.5).toFixed(1)} ${(base - th).toFixed(1)}Z" fill="${color}"/>`; }
      return s;
    },
    roofs(w, base, h, color, seed) {
      const r = rnd(seed); let s = FAR.hills(w, base - h * 0.4, h * 0.8, color, seed + 3, 50);
      for (let x = 4; x < w; x += 16 + r() * 14) { const rw = 12 + r() * 6; s += `<path d="M${x.toFixed(1)} ${base} Q${(x + 2).toFixed(1)} ${base - 4} ${(x + rw * 0.25).toFixed(1)} ${base - 5} L${(x + rw / 2).toFixed(1)} ${base - 8} L${(x + rw * 0.75).toFixed(1)} ${base - 5} Q${(x + rw - 2).toFixed(1)} ${base - 4} ${(x + rw).toFixed(1)} ${base}Z" fill="${color}"/>`; }
      return s;
    },
    volcano(w, base, h, color, seed) {
      let s = FAR.hills(w, base, h * 0.3, color, seed, 30);
      for (let x = w * 0.18; x < w; x += w * 0.45) s += `<path d="M${(x - 28).toFixed(1)} ${base} L${(x - 6).toFixed(1)} ${base - h} H${(x + 6).toFixed(1)} L${(x + 28).toFixed(1)} ${base}Z" fill="${color}"/><path d="M${(x - 6).toFixed(1)} ${base - h} L${(x + 6).toFixed(1)} ${base - h} L${(x + 4).toFixed(1)} ${base - h + 10} Q${x.toFixed(1)} ${base - h + 6} ${(x - 4).toFixed(1)} ${base - h + 10}Z" fill="#ff7a3a"/>`;
      return s;
    },
  };

  // ── 테마 표 ────────────────────────────────────────────────
  // sky: 하늘 위→아래, far: [[모양, 높이, 크기, 색, 덤]…], mid: [[그림, 색1, 색2, 키 최소, 키 최대]…],
  // ground: [잔디 위, 잔디 아래, 길], near: [수풀 색1, 색2, 열매], amb: 떠다니는 것, mobs: [[모양, 이름, 색1, 색2]…]
  const THEMES = {
    forest: { sky: ['#6cc3c9', '#a9e2cf', '#e6f7d8'], sun: 'sun', rays: true, far: [['pines', 62, 26, '#8cc9a8'], ['pines', 66, 18, '#79bb95']], mid: [['pine', '#3f9a68', '#7fd09c', 30, 46], ['round', '#58b26b', '#8fdc8d', 28, 40]], ground: ['#7fca6a', '#5fb257', '#ead39f'], near: ['#4f9f55', '#88cf7a', '#ff6f7d'], decor: ['🍄', '🌿', '🌼', '🌸'], amb: 'fireflies', mobs: [['mush', '꼬마버섯', '#ff8a3a', '#ffb06e'], ['slime', '말랑슬라임', '#6fdc8c']] },
    sea: { sky: ['#1f6fb8', '#3d9bd8', '#86d0f0'], sun: 'none', rays: true, water: true, far: [['hills', 60, 16, '#2f7fb8', 40], ['hills', 66, 10, '#3a8cc4', 24]], mid: [['weed', '#2fae7a', '#5fd09a', 26, 40], ['coral', '#ff7f9e', '#ffc2d1', 14, 20], ['coral', '#ffa94d', '#ffe08a', 12, 18]], ground: ['#f3dfa8', '#e6c98a', '#fff1c9'], near: ['#2f9a6e', '#5fd09a', ''], decor: ['🐚', '⭐', '🦀', '🐚'], amb: 'bubbles', mobs: [['slime', '말랑해파리', '#ff9ccf'], ['mush', '꼬마소라', '#7fb6ff', '#b8d8ff']] },
    meadow: { sky: ['#5ab8ee', '#9fdcf6', '#e0f6ff'], sun: 'sun', far: [['hills', 58, 18, '#a9dcae', 40], ['hills', 62, 10, '#93d39a', 26]], mid: [['round', '#6cc070', '#9ee08f', 18, 26], ['flowerbush', '#7fcf6a', '#ff8fb8', 8, 11]], ground: ['#a6e07e', '#86cc66', '#f4e2b4'], near: ['#6fbf5f', '#9bdc7d', '#ff7a8a'], decor: ['🌷', '🌼', '🌻', '🍀'], amb: 'petals', mobs: [['slime', '풀잎슬라임', '#9be36a'], ['mush', '딸기버섯', '#ff5c6c', '#ff9aa4']] },
    dino: { sky: ['#ffb36b', '#ffd59a', '#fff1cf'], sun: 'sun', far: [['volcano', 62, 34, '#b98a6a']], mid: [['fern', '#4f9a4a', '#8fd07a', 18, 26], ['palm', '#4fa14a', '#a5703f', 32, 44], ['rock', '#a88a72', '#c9ad94', 8, 12]], ground: ['#c3d77a', '#a3bf5a', '#e8cf9a'], near: ['#5b9a45', '#9bcf6a', ''], decor: ['🦴', '🥚', '🌿', '🌋'], amb: 'leaves', mobs: [['slime', '아기 알슬라임', '#ffe27a'], ['mush', '화산버섯', '#e8453c', '#ff8a6a']] },
    jungle: { sky: ['#3fa58a', '#7fd0a0', '#d5f5c8'], sun: 'sun', rays: true, far: [['hills', 58, 22, '#4f9f72', 20], ['pines', 66, 16, '#3f8a5f']], mid: [['palm', '#2f9a4a', '#a5703f', 34, 48], ['fern', '#3a8f45', '#7fcf6a', 18, 26], ['round', '#2f8f4a', '#5fbf6a', 30, 42]], ground: ['#5fbf4f', '#3fa040', '#c9b07a'], near: ['#2f8a3f', '#5fbf5a', '#ffcf3a'], decor: ['🌺', '🍄', '🌿', '🦋'], amb: 'fireflies', mobs: [['slime', '덩굴슬라임', '#b6e35a'], ['mush', '보라버섯', '#a86fe0', '#d2b0ff']] },
    beach: { sky: ['#4fb3f0', '#8fd6f8', '#e2f7ff'], sun: 'sun', far: [['hills', 66, 4, '#3fa0e0', 50], ['hills', 70, 3, '#5ab8ee', 30]], mid: [['palm', '#3fae5a', '#a5703f', 34, 46], ['rock', '#b9a48a', '#d8c6aa', 8, 12]], ground: ['#f6e3a8', '#ecd08a', '#fff4d0'], near: ['#5fb257', '#9bdc7d', ''], decor: ['🐚', '🦀', '⭐', '🏴‍☠️'], amb: 'sand', mobs: [['slime', '모래슬라임', '#f2c97a'], ['mush', '소라버섯', '#ff9e6e', '#ffd0b0']] },
    castle: { sky: ['#a58bff', '#d7b8ff', '#ffe6f3'], sun: 'sun', far: [['castles', 62, 26, '#c9a8f0']], mid: [['tower', '#ff7fb0', '#fff1f7', 34, 46], ['round', '#7fd08a', '#b5f0a8', 22, 30], ['flowerbush', '#8fd77a', '#ffd54a', 8, 11]], ground: ['#a8e08a', '#88cc6e', '#f6e0f0'], near: ['#7fcf6a', '#b0ea92', '#ff8fb8'], decor: ['🌷', '👑', '🌸', '💎'], amb: 'petals', mobs: [['slime', '젤리슬라임', '#ff9ccf'], ['mush', '왕관버섯', '#ffc93c', '#ffe48a']] },
    space: { sky: ['#0d1238', '#28206a', '#5a3f9a'], sun: 'moon', stars: true, far: [['hills', 66, 10, '#3f3a7a', 30]], mid: [['crystal', '#7fd3ff', '#b59bff', 14, 22], ['rock', '#5a5890', '#7a78b0', 8, 12]], ground: ['#b8b4d8', '#9894c0', '#d8d4f0'], near: ['#6a66a8', '#8e8ac8', ''], decor: ['🪐', '⭐', '🛰️', '🌟'], amb: 'stars', mobs: [['slime', '별똥슬라임', '#b59bff'], ['mush', '우주버섯', '#4fd1e0', '#a8f0ff']] },
    snow: { sky: ['#8fc8ef', '#c8e6fa', '#f2faff'], sun: 'sun', far: [['peaks', 62, 40, '#a9c8e6', true], ['hills', 66, 8, '#dbeaf6', 30]], mid: [['snowpine', '#4f8f7a', '', 30, 44], ['igloo', '', '', 10, 13]], ground: ['#f4fbff', '#dceef9', '#c6e0f2'], near: ['#e0f0fa', '#ffffff', ''], decor: ['⛄', '❄️', '🧊', '❄️'], amb: 'snow', mobs: [['slime', '눈슬라임', '#cfeeff'], ['mush', '얼음버섯', '#7fc8ff', '#c8ecff']] },
    hanok: { sky: ['#f7b9a0', '#fbd9b8', '#fff3e0'], sun: 'sun', far: [['roofs', 62, 22, '#c99a86'], ['hills', 66, 6, '#d9b39e', 30]], mid: [['hanok', '#3f4a5a', '#7a8a9a', 16, 22], ['pine', '#4f8a5a', '#7fb88a', 26, 36]], ground: ['#c9d98a', '#a8c06a', '#ead8b0'], near: ['#7fa860', '#a8cf80', '#ff8a8a'], decor: ['🏮', '🌸', '🍂', '🌸'], amb: 'petals', mobs: [['slime', '도깨비슬라임', '#5fd0c0'], ['mush', '갓버섯', '#3a3a4a', '#6a6a7a']] },
    city: { sky: ['#6ab0f0', '#a8d4f8', '#eaf5ff'], sun: 'sun', far: [['city', 64, 30, '#a8c0dc']], mid: [['building', '#ffcf9a', '#fff4dc', 30, 44], ['building', '#9ad0ff', '#e8f6ff', 26, 40], ['round', '#6cc070', '#9ee08f', 16, 22]], ground: ['#b0e08a', '#90cc6e', '#d8d8e0'], near: ['#6fbf5f', '#9bdc7d', '#ff7a8a'], decor: ['🚩', '🌷', '🎈', '🌼'], amb: 'petals', mobs: [['slime', '비눗방울슬라임', '#9ad8ff'], ['mush', '우산버섯', '#ff5c6c', '#ff9aa4']] },
    desert: { sky: ['#ffb36b', '#ffd59a', '#fff3d8'], sun: 'sun', far: [['hills', 62, 12, '#e8b878', 60], ['hills', 66, 8, '#f0c88a', 40]], mid: [['cactus', '#5aa85a', '', 18, 26], ['palm', '#4fa14a', '#a5703f', 30, 40], ['rock', '#c99a6a', '#e0b88a', 8, 12]], ground: ['#f6d89a', '#eac27a', '#fff0c8'], near: ['#d8b070', '#f0cc8a', ''], decor: ['🌵', '🐪', '🦂', '🌴'], amb: 'sand', mobs: [['slime', '모래슬라임', '#f2c97a'], ['mush', '선인장버섯', '#5aa85a', '#9be38b']] },
  };

  function sky(t, opt) {
    const T = THEMES[t];
    const clouds = T.water || T.stars ? '' : [[8, 10, 1], [42, 4, 0.7], [70, 14, 0.9], [92, 6, 0.6]]
      .map(([x, y, s], i) => `<div class="cloud" style="left:${x}%;top:${y}%;--s:${s};animation-delay:${-i * 13}s"></div>`).join('');
    const sun = T.sun === 'sun' ? '<div class="sun"><i></i></div>' : T.sun === 'moon' ? '<div class="sun moon"></div>' : '';
    const rays = T.rays ? '<div class="godrays"><i></i><i></i><i></i></div>' : '';
    const planets = T.stars ? `<div class="planet p1">${M.planet('#ff9b6e', '#ffd59a')}</div><div class="planet p2">${M.planet('#7fd3ff', '#b59bff')}</div>` : '';
    const rainbow = opt.rainbow && !T.stars && !T.water ? '<div class="rainbow"></div>' : '';
    return `<div class="sky" style="background:linear-gradient(${T.sky[0]}, ${T.sky[1]} 50%, ${T.sky[2]})">${sun}${planets}${rainbow}${clouds}${rays}</div>`;
  }
  function ambient(t) {
    const T0 = THEMES[t], kind = T0.amb, r = rnd(t.length * 7);
    let s = '';
    const n = { fireflies: 14, bubbles: 16, stars: 30, snow: 26, petals: 7, leaves: 7, sand: 12 }[kind] || 8;
    for (let i = 0; i < n; i++) {
      const L = (r() * 100).toFixed(1), T = (10 + r() * 70).toFixed(1), d = (-r() * 10).toFixed(2), dur = (4 + r() * 6).toFixed(1);
      if (kind === 'fireflies') s += `<i class="firefly" style="left:${L}%;top:${T}%;animation-delay:${d}s;animation-duration:${dur}s"></i>`;
      else if (kind === 'bubbles') s += `<i class="bubble" style="left:${L}%;animation-delay:${d}s;animation-duration:${(6 + r() * 6).toFixed(1)}s;--s:${(0.5 + r()).toFixed(2)}"></i>`;
      else if (kind === 'stars') s += `<i class="tw" style="left:${L}%;top:${(r() * 60).toFixed(1)}%;animation-delay:${d}s"></i>`;
      else if (kind === 'snow') s += `<i class="flake" style="left:${L}%;animation-delay:${d}s;animation-duration:${(7 + r() * 6).toFixed(1)}s;--s:${(0.5 + r()).toFixed(2)}"></i>`;
      else if (kind === 'sand') s += `<i class="grain" style="top:${(40 + r() * 50).toFixed(1)}%;animation-delay:${d}s;animation-duration:${(5 + r() * 5).toFixed(1)}s"></i>`;
      else s += `<i class="leaf" style="left:${L}%;animation-delay:${d}s;animation-duration:${(8 + r() * 6).toFixed(1)}s">${kind === 'leaves' ? ['🍃', '🍂'][i % 2] : '🌸'}</i>`;
    }
    if (T0.water) s += '<i class="swimmer" style="top:28%">🐠</i><i class="swimmer slow" style="top:46%;animation-delay:-8s">🐟</i>';
    else if (!T0.stars && kind !== 'snow') s += `<i class="butterfly" style="top:30%;animation-delay:-3s">${t === 'beach' ? '🕊️' : '🦋'}</i>`;
    return `<div class="ambient" aria-hidden="true">${s}</div>`;
  }
  function layer(kind, W, inner) {
    return `<div class="par ${kind}" data-f="${FACTORS[kind]}" style="width:${widthPct(W, FACTORS[kind])}%">${inner}</div>`;
  }
  function ground(w, top, a, b, path) {
    const r = rnd(7);
    let edge = `M0 ${top}`;
    for (let x = 0; x <= w; x += 6) edge += ` Q${x + 3} ${(top - 1.6 - r() * 1.4).toFixed(2)} ${x + 6} ${top}`;
    let pathD = 'M0 84';
    for (let x = 0; x <= w; x += 25) pathD += ` Q${x + 12.5} ${80 + (x / 25 % 2 ? 3 : -2)} ${x + 25} 84`;
    pathD += ` L${w} 97 L0 97Z`;
    return wide(w, `<defs><linearGradient id="gg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
      <path d="${edge} L${w} 100 L0 100Z" fill="url(#gg)"/><path d="${pathD}" fill="${path}"/><path d="${pathD}" fill="#fff" opacity=".18" transform="translate(0 2)"/>`);
  }

  /** opt: { rainbow, complete } */
  function scene(t, W, opt = {}) {
    if (!THEMES[t]) t = 'forest';
    const T = THEMES[t];
    const fw = widthPct(W, FACTORS.far), mw = widthPct(W, FACTORS.mid);
    const bgImg = ((window.ASSETS || {}).bg || {})[t];
    const far = bgImg ? `<div class="bgimg" style="background-image:url('${bgImg}')"></div>` : wide(fw, T.far.map(([kind, base, h, color, extra], i) => FAR[kind](fw, base, h, color, 3 + i * 6, extra)).join(''));
    const r = rnd(31 + t.length);
    let mid = bgImg ? '' : wide(mw, FAR.hills(mw, 62, 5, T.near[0], 6, 18));
    const count = bgImg ? 0 : Math.round(8 * W);
    for (let i = 0; i < count; i++) {
      const [make, c1, c2, h0, h1] = T.mid[i % T.mid.length];
      mid += at((i / count) * 100 + r() * 4, 34 + r() * 4, h0 + r() * (h1 - h0), M[make](c1, c2));
    }
    let track = ground(W * 100, 60, T.ground[0], T.ground[1], T.ground[2]);
    for (let i = 0; i < 9; i++) track += `<span class="decor" style="left:${(5 + i * 11 + r() * 4).toFixed(1)}%;bottom:${24 + (i % 3) * 5}%">${T.decor[i % T.decor.length]}</span>`;
    if (opt.complete) ['🌷', '🌻', '🌼', '🌷', '🌸', '🌻', '🌼', '🌷'].forEach((e, i) => { track += `<span class="decor bloom" style="left:${6 + i * 12}%;bottom:${20 + (i % 2) * 8}%">${e}</span>`; });
    let near = '';
    for (let i = 0; i < Math.round(5 * W); i++) near += at((i / (5 * W)) * 100 + r() * 6, -6, 13 + r() * 6, bush(T.near[0], T.near[1], i % 3 === 0 ? T.near[2] : ''), 'fg');
    return { back: sky(t, opt) + layer('far', W, far) + layer('mid', W, mid), ground: track, front: layer('near', W, near) + ambient(t) };
  }

  // ── 몬스터 (테마 색으로 칠한다) ──────────────────────────────
  function mob(kind, c1, c2) {
    if (kind === 'mush') {
      return `<svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="74" rx="26" ry="22" fill="#fff1d6"/><ellipse cx="50" cy="66" rx="24" ry="8" fill="#000" opacity=".08"/>
        <circle cx="41" cy="76" r="4.2" fill="#3a2a1e"/><circle cx="59" cy="76" r="4.2" fill="#3a2a1e"/><circle cx="42.5" cy="74.5" r="1.4" fill="#fff"/><circle cx="60.5" cy="74.5" r="1.4" fill="#fff"/>
        <path d="M45 85 Q50 89 55 85" fill="none" stroke="#3a2a1e" stroke-width="2.4" stroke-linecap="round"/><circle cx="35" cy="83" r="4" fill="#ff9a9a" opacity=".5"/><circle cx="65" cy="83" r="4" fill="#ff9a9a" opacity=".5"/>
        <path d="M8 60 Q8 18 50 16 Q92 18 92 60 Q70 68 50 66 Q30 68 8 60Z" fill="${c1}"/><path d="M14 52 Q18 24 50 22 Q30 30 22 54Z" fill="${c2 || '#fff'}" opacity=".7"/>
        <ellipse cx="33" cy="38" rx="8" ry="6" fill="#fff"/><ellipse cx="64" cy="30" rx="9" ry="6" fill="#fff"/><ellipse cx="76" cy="50" rx="6" ry="5" fill="#fff"/><ellipse cx="50" cy="50" rx="5" ry="4" fill="#fff"/></svg>`;
    }
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M10 92 Q4 60 30 40 Q50 22 70 40 Q96 60 90 92Z" fill="${c1}"/>
      <ellipse cx="34" cy="48" rx="8" ry="5" fill="#fff" opacity=".7" transform="rotate(-30 34 48)"/><path d="M10 92 Q50 80 90 92" fill="none" stroke="#000" stroke-opacity=".08" stroke-width="6"/>
      <circle cx="40" cy="66" r="5" fill="#1f2a3a"/><circle cx="62" cy="66" r="5" fill="#1f2a3a"/><circle cx="41.5" cy="64.5" r="1.8" fill="#fff"/><circle cx="63.5" cy="64.5" r="1.8" fill="#fff"/>
      <path d="M46 76 Q51 81 56 76" fill="none" stroke="#1f2a3a" stroke-width="2.6" stroke-linecap="round"/><path d="M50 26 Q46 14 54 10" fill="none" stroke="${c1}" stroke-width="5" stroke-linecap="round"/></svg>`;
  }

  window.Art = { scene, mob, THEMES, FACTORS, M };
})();
