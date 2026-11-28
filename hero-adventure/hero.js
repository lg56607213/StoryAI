/* 주인공 그리기 — 직접 꾸민 캐릭터와 사진 얼굴 캐릭터를 같은 몸에 그린다.
   머리 중심 (50, 40), 반지름 26. 전체 그림은 100 x 150. */
(function () {
  const SKINS = ['#ffe0bd', '#f6cba3', '#dba574', '#a9714a'];
  const HAIR_COLORS = ['#2b2320', '#5b3a22', '#a8672e', '#e3b24c', '#e77fae'];
  const OUTFITS = ['#e77fae', '#3f9fdc', '#45b998', '#e2a312', '#8c6fd6', '#e8653f'];
  const HAIRS = ['short', 'bob', 'pigtail', 'long', 'curly'];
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
      <circle cx="41" cy="43" r="3" fill="#2b2320"/><circle cx="59" cy="43" r="3" fill="#2b2320"/>
      <circle cx="35" cy="50" r="4.2" fill="#ff8fa3" opacity=".45"/><circle cx="65" cy="50" r="4.2" fill="#ff8fa3" opacity=".45"/>
      <path d="M43 51 Q50 58 57 51" fill="none" stroke="#2b2320" stroke-width="2.2" stroke-linecap="round"/>
      <path d="${CAP}" fill="${hair}"/>${tie}`;
  }

  /** 온몸 그림 (SVG 문자열) */
  function svg(cfg) {
    const c = OUTFITS[cfg.outfit] || OUTFITS[0];
    const skin = cfg.mode === 'photo' ? SKINS[1] : (SKINS[cfg.skin] || SKINS[0]);
    const cape = 'M30 70 Q50 62 70 70 L82 120 Q50 128 18 120Z';
    return `<svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="${cape}" fill="${c}"/><path d="${cape}" fill="#000" opacity=".16"/>
      <rect x="39" y="108" width="9" height="30" rx="4" fill="#4b4a5c"/><rect x="52" y="108" width="9" height="30" rx="4" fill="#4b4a5c"/>
      <ellipse cx="42" cy="140" rx="8" ry="5" fill="#fff"/><ellipse cx="58" cy="140" rx="8" ry="5" fill="#fff"/>
      <path d="M36 76 L25 98" stroke="${c}" stroke-width="10" stroke-linecap="round"/><path d="M64 76 L75 98" stroke="${c}" stroke-width="10" stroke-linecap="round"/>
      <circle cx="24" cy="101" r="5.5" fill="${skin}"/><circle cx="76" cy="101" r="5.5" fill="${skin}"/>
      <rect x="34" y="64" width="32" height="52" rx="13" fill="${c}"/>
      <circle cx="50" cy="90" r="8" fill="#fff"/><text x="50" y="94.5" font-size="12" text-anchor="middle" fill="#e2a312">★</text>
      ${head(cfg)}
    </svg>`;
  }

  /** 머리만 담은 작은 그림 (선택 버튼용) */
  function headSvg(cfg) {
    return `<svg viewBox="8 2 84 76" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${head(cfg)}</svg>`;
  }

  /** 따라 쓰기 판(100x100)에서 반지름 r 인 펜 머리. 원점이 머리 중심. */
  function pen(cfg, r) {
    const k = r / 26;
    return `<circle r="${r + 1.2}" fill="#fff"/><g transform="translate(${-50 * k} ${-40 * k}) scale(${k})">${head(cfg)}</g>`;
  }

  window.Hero = { SKINS, HAIR_COLORS, OUTFITS, HAIRS, svg, headSvg, pen };
})();
