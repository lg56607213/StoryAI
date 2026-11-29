/* 주인공 그리기 — 직접 꾸민 캐릭터와 사진 얼굴 캐릭터를 같은 몸에 그린다.
   머리 중심 (50, 40), 반지름 26. 전체 그림은 100 x 150. */
(function () {
  const SKINS = ['#ffe0bd', '#f6cba3', '#dba574', '#a9714a'];
  const HAIR_COLORS = ['#2b2320', '#5b3a22', '#a8672e', '#e3b24c', '#e77fae'];
  const OUTFITS = ['#e77fae', '#3f9fdc', '#45b998', '#e2a312', '#8c6fd6', '#e8653f'];
  const HAIRS = ['short', 'bob', 'pigtail', 'long', 'curly'];
  // 별로 사는 모자. 머리 중심 (50, 40), 정수리 y=14.
  const HATS = [
    { id: 'none', name: '없음', price: 0, draw: () => '' },
    { id: 'ribbon', name: '리본', price: 20, draw: () => `<g transform="translate(68 18) rotate(18)">
      <path d="M0 0 L-13 -9 Q-16 0 -13 9Z M0 0 L13 -9 Q16 0 13 9Z" fill="#ff6fa5" stroke="#fff" stroke-width="1.5"/>
      <circle r="4.5" fill="#ff9cc2" stroke="#fff" stroke-width="1.5"/></g>` },
    { id: 'cap', name: '야구모자', price: 40, draw: () => `<path d="M23 33 A27 24 0 0 1 77 33 Q50 27 23 33Z" fill="#e8453c"/>
      <path d="M58 31 Q82 27 90 34 Q76 37 60 35Z" fill="#c9332b"/><circle cx="50" cy="12" r="3" fill="#c9332b"/>
      <text x="44" y="27" font-size="11" fill="#fff" font-family="Jua, sans-serif">H</text>` },
    { id: 'flower', name: '꽃 화관', price: 60, draw: () => '<path d="M22 30 Q50 4 78 30" fill="none" stroke="#5fb257" stroke-width="2.4"/>' + [[26, 26, '#ff7fa8'], [36, 17, '#ffd54a'], [50, 13, '#ff9b5e'], [64, 17, '#a98bff'], [74, 26, '#7fd3ff']]
      .map(([x, y, c]) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(Math.cos(a * Math.PI / 180) * 4.2).toFixed(1)}" cy="${(Math.sin(a * Math.PI / 180) * 4.2).toFixed(1)}" r="3.6" fill="${c}"/>`).join('')}<circle r="2.6" fill="#fff6c8"/></g>`).join('') },
    { id: 'crown', name: '왕관', price: 100, draw: () => `<path d="M30 22 L32 4 L41 14 L50 -1 L59 14 L68 4 L70 22Z" fill="#ffc93c" stroke="#e2a312" stroke-width="2" stroke-linejoin="round"/>
      <rect x="30" y="18" width="40" height="6" rx="2" fill="#ffb300"/>
      <circle cx="50" cy="9" r="3" fill="#ff5c8a"/><circle cx="38" cy="16" r="2.4" fill="#4fc3f7"/><circle cx="62" cy="16" r="2.4" fill="#66d17a"/>` },
    { id: 'wizard', name: '마법사 모자', price: 150, draw: () => `<path d="M24 26 Q50 32 76 26 L58 -14 Q54 -19 50 -16Z" fill="#7a5cd6"/>
      <path d="M18 27 Q50 36 82 27 Q50 20 18 27Z" fill="#5d42b8"/><path d="M28 21 Q50 27 72 21 L70 17 Q50 23 30 17Z" fill="#ffd54a"/>
      <text x="44" y="6" font-size="10" fill="#ffd54a">★</text><text x="55" y="-4" font-size="7" fill="#fff">✦</text>` },
  ];
  let uid = 0;

  const CAP = 'M23 42 A27 27 0 0 1 77 42 Q70 26 50 27 Q30 26 23 42Z';
  const HAIR_BACK = {
    short: () => '',
    bob: () => '<path d="M21 40 A29 29 0 0 1 79 40 V60 Q79 68 71 68 H29 Q21 68 21 60Z"/>',
    pigtail: () => '<circle cx="19" cy="50" r="10"/><circle cx="81" cy="50" r="10"/>',
    long: () => '<path d="M21 40 A29 29 0 0 1 79 40 V84 Q72 89 66 84 V40 H34 V84 Q28 89 21 84Z"/>',
    curly: () => [[27, 27], [39, 17], [52, 13], [64, 18], [74, 28], [21, 41], [79, 41]]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9.5"/>`).join(''),
  };

  /** 머리(얼굴)만. 따라 쓰기 펜으로도 쓴다. */
  function head(cfg) {
    if (cfg.mode === 'photo') {
      if (!cfg.photo) {
        return `<circle cx="50" cy="40" r="26" fill="#fffaf0" stroke="#9b876f" stroke-width="2" stroke-dasharray="5 4"/>
          <text x="50" y="48" font-size="22" text-anchor="middle">📷</text>`;
      }
      const id = `hc${++uid}`;
      return `<clipPath id="${id}"><circle cx="50" cy="40" r="26"/></clipPath>
        <image href="${cfg.photo}" x="24" y="14" width="52" height="52" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>
        <circle cx="50" cy="40" r="26" fill="none" stroke="#fff" stroke-width="3"/>`;
    }
    const skin = SKINS[cfg.skin] || SKINS[0];
    const hair = HAIR_COLORS[cfg.hairColor] || HAIR_COLORS[0];
    const style = HAIRS[cfg.hair] || 'short';
    const tie = style === 'pigtail' ? '<circle cx="26" cy="45" r="3.2" fill="#fff"/><circle cx="74" cy="45" r="3.2" fill="#fff"/>' : '';
    return `<g fill="${hair}">${HAIR_BACK[style]()}</g>
      <circle cx="24" cy="43" r="4.5" fill="${skin}"/><circle cx="76" cy="43" r="4.5" fill="${skin}"/>
      <circle cx="50" cy="40" r="26" fill="${skin}"/>
      <g class="eyes"><circle cx="41" cy="43" r="3" fill="#2b2320"/><circle cx="59" cy="43" r="3" fill="#2b2320"/></g>
      <circle cx="35" cy="50" r="4.2" fill="#ff8fa3" opacity=".45"/><circle cx="65" cy="50" r="4.2" fill="#ff8fa3" opacity=".45"/>
      <path d="M43 51 Q50 58 57 51" fill="none" stroke="#2b2320" stroke-width="2.2" stroke-linecap="round"/>
      <path d="${CAP}" fill="${hair}"/>${tie}`;
  }

  /** 온몸 그림 (SVG 문자열). 걷기 애니메이션을 위해 팔·다리·망토를 따로 묶는다. */
  function svg(cfg) {
    cfg = cfg || {};
    const c = OUTFITS[cfg.outfit] || OUTFITS[0];
    const skin = cfg.mode === 'photo' ? SKINS[1] : (SKINS[cfg.skin] || SKINS[0]);
    const cape = 'M30 70 Q50 62 70 70 L82 120 Q50 128 18 120Z';
    const hat = (HATS[cfg.hat] || HATS[0]).draw();
    return `<svg viewBox="0 -20 100 170" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <g class="cape"><path d="${cape}" fill="${c}"/><path d="${cape}" fill="#000" opacity=".16"/></g>
      <g class="leg-l"><rect x="39" y="108" width="9" height="30" rx="4" fill="#4b4a5c"/><ellipse cx="42" cy="140" rx="8" ry="5" fill="#fff"/></g>
      <g class="leg-r"><rect x="52" y="108" width="9" height="30" rx="4" fill="#4b4a5c"/><ellipse cx="58" cy="140" rx="8" ry="5" fill="#fff"/></g>
      <g class="arm-l"><path d="M36 76 L25 98" stroke="${c}" stroke-width="10" stroke-linecap="round"/><circle cx="24" cy="101" r="5.5" fill="${skin}"/></g>
      <g class="arm-r"><path d="M64 76 L75 98" stroke="${c}" stroke-width="10" stroke-linecap="round"/><circle cx="76" cy="101" r="5.5" fill="${skin}"/></g>
      <rect x="34" y="64" width="32" height="52" rx="13" fill="${c}"/>
      <circle cx="50" cy="90" r="8" fill="#fff"/><text x="50" y="94.5" font-size="12" text-anchor="middle" fill="#e2a312">★</text>
      <g class="head">${head(cfg)}${hat}</g>
    </svg>`;
  }

  /** 머리만 담은 작은 그림 (선택 버튼용) */
  function headSvg(cfg) {
    return `<svg viewBox="8 2 84 76" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${head(cfg)}</svg>`;
  }

  /** 따라 쓰기 판(100x100)에서 반지름 r 인 펜 머리. 원점이 머리 중심. face 에 그림 주소를 주면 그 얼굴을 쓴다. */
  function pen(cfg, r, face) {
    const k = r / 26;
    if (face) return `<circle r="${r + 1.2}" fill="#fff"/><image href="${face}" x="${-r * 1.25}" y="${-r * 1.35}" width="${r * 2.5}" height="${r * 2.5}" preserveAspectRatio="xMidYMid meet"/>`;
    return `<circle r="${r + 1.2}" fill="#fff"/><g transform="translate(${-50 * k} ${-40 * k}) scale(${k})">${head(cfg)}</g>`;
  }

  window.Hero = { SKINS, HAIR_COLORS, OUTFITS, HAIRS, HATS, svg, headSvg, pen };
})();
