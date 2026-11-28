/* 배경 그림 — 하늘·구름·언덕·나무를 층으로 그려, 카메라가 움직이면 층마다 다른 속도로 흐른다(시차).
   Art.scene(name, W, opt) 은 scene 안에 넣을 HTML 을, Art.FACTORS 는 층마다의 이동 비율을 준다. */
(function () {
  'use strict';
  const FACTORS = { far: 0.3, mid: 0.6, near: 1.25 };
  const rnd = (seed) => () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const widthPct = (W, f) => (1 + (W - 1) * f) * 100;

  // ── 낱개 그림 (모양이 늘어나지 않게 따로 그린다) ───────────────
  function treeRound(c1, c2) {
    return `<svg viewBox="0 0 100 140" aria-hidden="true">
      <path d="M44 140 L46 82 Q50 76 54 82 L56 140Z" fill="#8a5a3b"/>
      <path d="M50 96 L36 80 M50 104 L64 88" stroke="#8a5a3b" stroke-width="5" stroke-linecap="round"/>
      <circle cx="50" cy="52" r="40" fill="${c1}"/><circle cx="24" cy="70" r="24" fill="${c1}"/><circle cx="76" cy="70" r="24" fill="${c1}"/>
      <circle cx="38" cy="38" r="20" fill="${c2}" opacity=".7"/><circle cx="62" cy="62" r="9" fill="${c2}" opacity=".5"/>
    </svg>`;
  }
  function treePine(c1, c2) {
    return `<svg viewBox="0 0 100 150" aria-hidden="true">
      <rect x="44" y="118" width="12" height="32" rx="3" fill="#7a4e33"/>
      <path d="M50 4 L82 54 H66 L92 92 H72 L98 126 H2 L28 92 H8 L34 54 H18Z" fill="${c1}"/>
      <path d="M50 4 L34 54 H44 L24 92 H38 L20 120 L50 60Z" fill="${c2}" opacity=".45"/>
    </svg>`;
  }
  function bush(c1, c2, berry) {
    return `<svg viewBox="0 0 100 60" aria-hidden="true">
      <circle cx="28" cy="40" r="22" fill="${c1}"/><circle cx="56" cy="30" r="28" fill="${c1}"/><circle cx="80" cy="42" r="18" fill="${c1}"/>
      <circle cx="46" cy="22" r="11" fill="${c2}" opacity=".6"/>
      ${berry ? `<circle cx="36" cy="36" r="4" fill="${berry}"/><circle cx="64" cy="44" r="4" fill="${berry}"/><circle cx="74" cy="30" r="4" fill="${berry}"/>` : ''}
    </svg>`;
  }
  function house(roof, wall) {
    return `<svg viewBox="0 0 100 100" aria-hidden="true">
      <rect x="18" y="44" width="64" height="52" rx="4" fill="${wall}"/>
      <path d="M8 50 L50 12 L92 50Z" fill="${roof}"/><rect x="64" y="18" width="10" height="20" fill="${roof}"/>
      <rect x="28" y="56" width="16" height="14" rx="2" fill="#bfe6f7" stroke="#fff" stroke-width="3"/>
      <rect x="56" y="64" width="16" height="32" rx="6" fill="#a7744f"/>
    </svg>`;
  }
  function fence(n) {
    let s = '';
    for (let i = 0; i < n; i++) s += `<rect x="${i * 20 + 4}" y="8" width="10" height="34" rx="5" fill="#fff6e4"/>`;
    return `<svg viewBox="0 0 ${n * 20} 44" aria-hidden="true"><rect x="0" y="16" width="${n * 20}" height="6" rx="3" fill="#f2e2c4"/><rect x="0" y="30" width="${n * 20}" height="6" rx="3" fill="#f2e2c4"/>${s}</svg>`;
  }
  const at = (x, b, h, inner, cls = '') =>
    `<div class="obj ${cls}" style="left:${x}%;bottom:${b}%;height:${h}cqh">${inner}</div>`;

  // 언덕 실루엣: 넓은 그림이라 viewBox 를 늘려서 쓴다(preserveAspectRatio=none)
  function hills(w, base, amp, color, seed, bumps) {
    const r = rnd(seed);
    let d = `M0 100 L0 ${base}`;
    const n = Math.max(3, Math.round(w / (bumps || 30)));
    for (let i = 0; i < n; i++) {
      const x0 = (i / n) * w, x1 = ((i + 1) / n) * w, xm = (x0 + x1) / 2;
      d += ` Q${xm.toFixed(1)} ${(base - amp * (0.5 + r() * 0.8)).toFixed(1)} ${x1.toFixed(1)} ${(base + r() * 4 - 2).toFixed(1)}`;
    }
    d += ` L${w} 100Z`;
    return `<path d="${d}" fill="${color}"/>`;
  }
  function pineRow(w, base, h, color, seed) {
    const r = rnd(seed);
    let d = `M0 100 L0 ${base}`;
    for (let x = 0; x < w;) {
      const tw = 4 + r() * 4, th = h * (0.6 + r() * 0.6);
      d += ` L${(x + tw / 2).toFixed(1)} ${(base - th).toFixed(1)} L${(x + tw).toFixed(1)} ${base}`;
      x += tw * (0.7 + r() * 0.3);
    }
    d += ` L${w} 100Z`;
    return `<path d="${d}" fill="${color}"/>`;
  }
  const wide = (w, inner) => `<svg class="wide" viewBox="0 0 ${w} 100" preserveAspectRatio="none" aria-hidden="true">${inner}</svg>`;

  function ground(w, top, grassA, grassB, path) {
    const r = rnd(7);
    let edge = `M0 ${top}`;
    for (let x = 0; x <= w; x += 6) edge += ` Q${x + 3} ${top - 1.6 - r() * 1.4} ${x + 6} ${top}`;
    let pathD = 'M0 84';
    for (let x = 0; x <= w; x += 25) pathD += ` Q${x + 12.5} ${80 + (x / 25 % 2 ? 3 : -2)} ${x + 25} 84`;
    pathD += ` L${w} 97 L0 97Z`;
    return wide(w, `
      <defs><linearGradient id="g-${grassA.slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${grassA}"/><stop offset="1" stop-color="${grassB}"/></linearGradient></defs>
      <path d="${edge} L${w} 100 L0 100Z" fill="url(#g-${grassA.slice(1)})"/>
      <path d="${pathD}" fill="${path}"/>
      <path d="${pathD}" fill="#fff" opacity=".18" transform="translate(0 2)"/>`);
  }

  // ── 하늘 (카메라와 무관) ─────────────────────────────────────
  function sky(name, opt) {
    const clouds = [[8, 10, 1], [42, 4, 0.7], [70, 14, 0.9], [92, 6, 0.6]]
      .map(([x, y, s], i) => `<div class="cloud" style="left:${x}%;top:${y}%;--s:${s};animation-delay:${-i * 13}s"></div>`).join('');
    const sun = `<div class="sun"><i></i></div>`;
    const rays = name === 'forest' ? '<div class="godrays"><i></i><i></i><i></i></div>' : '';
    const rainbow = opt.rainbow ? '<div class="rainbow"></div>' : '';
    return `<div class="sky">${sun}${rainbow}${clouds}${rays}</div>`;
  }

  // ── 떠다니는 것들 (나비·반딧불·새·꽃잎) ───────────────────────
  function ambient(name) {
    const r = rnd(name === 'forest' ? 11 : 5);
    let s = '';
    if (name === 'forest') {
      for (let i = 0; i < 14; i++) s += `<i class="firefly" style="left:${(r() * 100).toFixed(1)}%;top:${(20 + r() * 60).toFixed(1)}%;animation-delay:${(-r() * 6).toFixed(2)}s;animation-duration:${(4 + r() * 4).toFixed(1)}s"></i>`;
      for (let i = 0; i < 6; i++) s += `<i class="leaf" style="left:${(r() * 100).toFixed(1)}%;animation-delay:${(-r() * 10).toFixed(2)}s;animation-duration:${(8 + r() * 6).toFixed(1)}s">${['🍃', '🍂'][i % 2]}</i>`;
      s += `<i class="butterfly" style="top:30%;animation-delay:-3s">🦋</i>`;
    } else {
      s += `<i class="bird" style="top:12%;animation-delay:-2s">🕊️</i><i class="bird small" style="top:20%;animation-delay:-9s">🐦</i>`;
      for (let i = 0; i < 6; i++) s += `<i class="petal" style="left:${(r() * 100).toFixed(1)}%;animation-delay:${(-r() * 10).toFixed(2)}s;animation-duration:${(9 + r() * 5).toFixed(1)}s">🌸</i>`;
      s += `<i class="butterfly" style="top:45%;animation-delay:-6s">🦋</i>`;
    }
    return `<div class="ambient" aria-hidden="true">${s}</div>`;
  }

  // ── 장면 조립 ────────────────────────────────────────────────
  function layer(kind, W, inner) {
    return `<div class="par ${kind}" data-f="${FACTORS[kind]}" style="width:${widthPct(W, FACTORS[kind])}%">${inner}</div>`;
  }

  function town(W, opt) {
    const fw = widthPct(W, FACTORS.far), mw = widthPct(W, FACTORS.mid);
    const far = wide(fw, hills(fw, 58, 18, '#a9dcae', 3, 40) + hills(fw, 62, 10, '#93d39a', 9, 26));
    const r = rnd(21);
    let mid = wide(mw, hills(mw, 60, 6, '#86cc82', 4, 22));
    const houses = [['#e8796b', '#fff3df'], ['#6fa8dc', '#fff8ea'], ['#f2b84b', '#fff3df']];
    for (let i = 0; i < 3; i++) mid += at(12 + i * 32 + r() * 6, 38, 15, house(...houses[i]), 'house');
    for (let i = 0; i < 7; i++) mid += at(r() * 100, 36, 14 + r() * 8, treeRound(['#6cc070', '#5cb36a'][i % 2], '#9ee08f'));
    let track = ground(W * 100, 58, '#9fdc7a', '#7fca63', '#f4e2b4');
    track += at(4, 40, 9, fence(5), 'deco');
    track += at(48, 40, 9, fence(4), 'deco');
    [['🌷', 22, 30], ['🌼', 29, 26], ['🌻', 55, 32], ['🌷', 76, 28], ['🌼', 96, 30], ['🍄', 70, 24]]
      .forEach(([e, x, b]) => { track += `<span class="decor" style="left:${x}%;bottom:${b}%">${e}</span>`; });
    let near = '';
    for (let i = 0; i < 4; i++) near += at(5 + i * 30 + r() * 10, -4, 12, bush('#6fbf5f', '#9bdc7d', i % 2 ? '#ff7a8a' : ''), 'fg');
    return { far, mid, track, near };
  }

  function forest(W, opt) {
    const fw = widthPct(W, FACTORS.far), mw = widthPct(W, FACTORS.mid);
    const far = wide(fw, pineRow(fw, 62, 26, '#8cc9a8', 13) + pineRow(fw, 66, 18, '#79bb95', 17));
    const r = rnd(31);
    let mid = wide(mw, hills(mw, 62, 5, '#5fae73', 6, 18));
    for (let i = 0; i < Math.round(9 * W); i++) {
      const x = (i / (9 * W)) * 100 + r() * 4;
      mid += at(x, 34 + r() * 4, 30 + r() * 16, i % 3 ? treePine(['#3f9a68', '#4aa874'][i % 2], '#7fd09c') : treeRound('#58b26b', '#8fdc8d'));
    }
    let track = ground(W * 100, 60, '#7fca6a', '#5fb257', '#ead39f');
    const deco = [['🍄', 9], ['🌿', 23], ['🌼', 38], ['🍄', 52], ['🌿', 66], ['🌸', 80], ['🍄', 94]];
    deco.forEach(([e, x], i) => { track += `<span class="decor" style="left:${x}%;bottom:${24 + (i % 3) * 5}%">${e}</span>`; });
    if (opt.complete) {
      ['🌷', '🌻', '🌼', '🌷', '🌸', '🌻', '🌼', '🌷'].forEach((e, i) => { track += `<span class="decor bloom" style="left:${6 + i * 12}%;bottom:${20 + (i % 2) * 8}%">${e}</span>`; });
    }
    let near = '';
    for (let i = 0; i < Math.round(5 * W); i++) near += at((i / (5 * W)) * 100 + r() * 6, -6, 13 + r() * 6, bush(['#4f9f55', '#5aac5c'][i % 2], '#88cf7a', i % 3 === 0 ? '#ff6f7d' : ''), 'fg');
    return { far, mid, track, near };
  }

  /** opt: { rainbow, complete } → { back, track, front } HTML */
  function scene(name, W, opt = {}) {
    const p = (name === 'forest' ? forest : town)(W, opt);
    return {
      back: sky(name, opt) + layer('far', W, p.far) + layer('mid', W, p.mid),
      ground: p.track,
      front: layer('near', W, p.near) + ambient(name),
    };
  }

  window.Art = { scene, FACTORS, treeRound, bush };
})();

/* 몬스터 그림 — 메이플의 버섯·슬라임처럼 동글동글하게 */
(function () {
  const MOBS = {
    mush: { name: '꼬마버섯', svg: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <ellipse cx="50" cy="74" rx="26" ry="22" fill="#fff1d6"/>
      <ellipse cx="50" cy="66" rx="24" ry="8" fill="#000" opacity=".08"/>
      <circle cx="41" cy="76" r="4.2" fill="#3a2a1e"/><circle cx="59" cy="76" r="4.2" fill="#3a2a1e"/>
      <circle cx="42.5" cy="74.5" r="1.4" fill="#fff"/><circle cx="60.5" cy="74.5" r="1.4" fill="#fff"/>
      <path d="M45 85 Q50 89 55 85" fill="none" stroke="#3a2a1e" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="35" cy="83" r="4" fill="#ff9a9a" opacity=".5"/><circle cx="65" cy="83" r="4" fill="#ff9a9a" opacity=".5"/>
      <path d="M8 60 Q8 18 50 16 Q92 18 92 60 Q70 68 50 66 Q30 68 8 60Z" fill="#ff8a3a"/>
      <path d="M14 52 Q18 24 50 22 Q30 30 22 54Z" fill="#ffb06e" opacity=".8"/>
      <ellipse cx="33" cy="38" rx="8" ry="6" fill="#fff"/><ellipse cx="64" cy="30" rx="9" ry="6" fill="#fff"/><ellipse cx="76" cy="50" rx="6" ry="5" fill="#fff"/><ellipse cx="50" cy="50" rx="5" ry="4" fill="#fff"/>
    </svg>` },
    slime: { name: '말랑슬라임', svg: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <path d="M10 92 Q4 60 30 40 Q50 22 70 40 Q96 60 90 92Z" fill="#6fdc8c"/>
      <path d="M10 92 Q4 60 30 40 Q50 22 70 40 Q96 60 90 92Z" fill="url(#slg)"/>
      <defs><radialGradient id="slg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
      <ellipse cx="34" cy="48" rx="8" ry="5" fill="#fff" opacity=".7" transform="rotate(-30 34 48)"/>
      <circle cx="40" cy="66" r="5" fill="#1f3a2a"/><circle cx="62" cy="66" r="5" fill="#1f3a2a"/>
      <circle cx="41.5" cy="64.5" r="1.8" fill="#fff"/><circle cx="63.5" cy="64.5" r="1.8" fill="#fff"/>
      <path d="M46 76 Q51 81 56 76" fill="none" stroke="#1f3a2a" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M50 26 Q46 14 54 10" fill="none" stroke="#6fdc8c" stroke-width="5" stroke-linecap="round"/>
    </svg>` },
  };
  window.Art.MOBS = MOBS;
})();
