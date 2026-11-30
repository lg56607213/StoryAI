/* 한글 글자 획 데이터 — 100x100 좌표계, 획 순서대로 SVG path.
   compose(ch) 는 유니코드 완성형 글자 하나를 초성·중성·종성으로 풀고,
   자모마다 실제 그림 크기(경계 상자)를 재서 글자 안의 제자리에 맞춰 넣는다.
   받침, 쌍자음(ㄲㄸㅃㅆㅉ), 겹모음(ㅘㅝㅢ…), 겹받침(ㄳㄺㅄ…)까지 모든 글자를 쓸 수 있다. */
(function () {
  const C = {
    'ㄱ': ['M22 25 H75 V80'],
    'ㄴ': ['M25 20 V75 H78'],
    'ㄷ': ['M25 22 H75', 'M25 22 V78 H77'],
    'ㄹ': ['M24 20 H76 V50', 'M24 50 H76', 'M24 50 V80 H78'],
    'ㅁ': ['M25 22 V78', 'M25 22 H75 V78', 'M25 78 H75'],
    'ㅂ': ['M25 20 V80', 'M75 20 V80', 'M25 48 H75', 'M25 80 H75'],
    'ㅅ': ['M50 20 Q46 56 20 80', 'M51 42 Q60 64 80 80'],
    'ㅇ': ['M50 20 A30 30 0 1 0 50 80 A30 30 0 1 0 50 20'],
    'ㅈ': ['M24 26 H74 Q62 58 24 82', 'M54 54 Q64 72 80 82'],
    'ㅊ': ['M40 14 H60', 'M24 32 H74 Q62 60 24 84', 'M54 57 Q64 74 80 84'],
    'ㅋ': ['M24 22 H74 V80', 'M24 50 H74'],
    'ㅌ': ['M25 22 H75', 'M25 50 H75', 'M25 22 V78 H77'],
    'ㅍ': ['M22 22 H78', 'M38 22 V78', 'M62 22 V78', 'M20 78 H80'],
    'ㅎ': ['M40 13 H60', 'M24 30 H76', 'M50 44 A19 19 0 1 0 50 82 A19 19 0 1 0 50 44'],
  };
  const V = {
    'ㅏ': ['M45 15 V85', 'M45 50 H72'],
    'ㅑ': ['M45 15 V85', 'M45 38 H72', 'M45 62 H72'],
    'ㅓ': ['M30 50 H58', 'M58 15 V85'],
    'ㅕ': ['M30 38 H58', 'M30 62 H58', 'M58 15 V85'],
    'ㅐ': ['M36 15 V85', 'M36 50 H54', 'M62 15 V85'],
    'ㅒ': ['M36 15 V85', 'M36 38 H54', 'M36 62 H54', 'M62 15 V85'],
    'ㅔ': ['M28 50 H46', 'M46 15 V85', 'M64 15 V85'],
    'ㅖ': ['M28 38 H46', 'M28 62 H46', 'M46 15 V85', 'M64 15 V85'],
    'ㅗ': ['M50 28 V62', 'M18 62 H82'],
    'ㅛ': ['M38 28 V62', 'M62 28 V62', 'M18 62 H82'],
    'ㅜ': ['M18 40 H82', 'M50 40 V78'],
    'ㅠ': ['M18 40 H82', 'M38 40 V76', 'M62 40 V76'],
    'ㅡ': ['M15 50 H85'],
    'ㅣ': ['M50 15 V85'],
  };
  // 쌍자음·겹받침은 두 자음을 나란히
  const PAIR = {
    'ㄲ': ['ㄱ', 'ㄱ'], 'ㄸ': ['ㄷ', 'ㄷ'], 'ㅃ': ['ㅂ', 'ㅂ'], 'ㅆ': ['ㅅ', 'ㅅ'], 'ㅉ': ['ㅈ', 'ㅈ'],
    'ㄳ': ['ㄱ', 'ㅅ'], 'ㄵ': ['ㄴ', 'ㅈ'], 'ㄶ': ['ㄴ', 'ㅎ'], 'ㄺ': ['ㄹ', 'ㄱ'], 'ㄻ': ['ㄹ', 'ㅁ'], 'ㄼ': ['ㄹ', 'ㅂ'],
    'ㄽ': ['ㄹ', 'ㅅ'], 'ㄾ': ['ㄹ', 'ㅌ'], 'ㄿ': ['ㄹ', 'ㅍ'], 'ㅀ': ['ㄹ', 'ㅎ'], 'ㅄ': ['ㅂ', 'ㅅ'],
  };
  // 겹모음: [가로 모음, 세로 모음]
  const COMPOUND = { 'ㅘ': ['ㅗ', 'ㅏ'], 'ㅙ': ['ㅗ', 'ㅐ'], 'ㅚ': ['ㅗ', 'ㅣ'], 'ㅝ': ['ㅜ', 'ㅓ'], 'ㅞ': ['ㅜ', 'ㅔ'], 'ㅟ': ['ㅜ', 'ㅣ'], 'ㅢ': ['ㅡ', 'ㅣ'] };
  const HORIZ = ['ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ'];

  const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  const JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'];
  const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

  // 글자 모양별 자리 [x0, y0, x1, y1]. v: 세로 모음, h: 가로 모음, c: 겹모음. j 가 붙으면 받침 있음.
  const BOX = {
    v: { cho: [12, 20, 50, 80], v: [58, 10, 86, 90] },
    h: { cho: [24, 10, 76, 46], h: [10, 56, 90, 82] },
    c: { cho: [12, 12, 48, 44], h: [8, 54, 64, 80], v: [62, 8, 88, 92] },
    vj: { cho: [12, 10, 48, 50], v: [56, 6, 84, 60], jong: [22, 66, 78, 92] },
    hj: { cho: [26, 6, 74, 30], h: [12, 36, 88, 54], jong: [24, 64, 76, 92] },
    cj: { cho: [12, 6, 46, 30], h: [8, 36, 62, 54], v: [62, 4, 88, 62], jong: [24, 66, 76, 92] },
  };

  // 경계 상자는 브라우저가 그린 길이로 재서 기억해 둔다
  const bbCache = {};
  let probe = null;
  function bbox(paths) {
    const key = paths.join('|');
    if (bbCache[key]) return bbCache[key];
    if (!probe) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
      svg.style.cssText = 'position:absolute;visibility:hidden';
      probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      svg.appendChild(probe); document.body.appendChild(svg);
    }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    paths.forEach((d) => {
      probe.setAttribute('d', d);
      const len = probe.getTotalLength();
      for (let i = 0; i <= 24; i++) {
        const q = probe.getPointAtLength((len * i) / 24);
        x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y);
      }
    });
    return (bbCache[key] = [x0, y0, x1, y1]);
  }
  // 자모 그림의 경계 상자를 rect 에 맞추는 변환 [sx, tx, sy, ty]. 너무 얇은 쪽(ㅣ, ㅡ)은 가운데에 둔다.
  function fit(paths, r, opt = {}) {
    const [bx0, by0, bx1, by1] = bbox(paths);
    const bw = bx1 - bx0, bh = by1 - by0, rw = r[2] - r[0], rh = r[3] - r[1];
    let sx = bw > 4 ? rw / bw : 1, sy = bh > 4 ? rh / bh : 1;
    if (opt.uniform) { const s = Math.min(sx, sy, opt.max || 9); sx = s; sy = s; }
    const tx = bw > 4 && !opt.uniform ? r[0] - bx0 * sx : (r[0] + r[2]) / 2 - ((bx0 + bx1) / 2) * sx;
    const ty = bh > 4 && !opt.uniform ? r[1] - by0 * sy : (r[1] + r[3]) / 2 - ((by0 + by1) / 2) * sy;
    return [sx, tx, sy, ty];
  }
  function cons(jamo, r, out) {
    const pair = PAIR[jamo];
    if (pair) {
      const mid = (r[0] + r[2]) / 2, gap = (r[2] - r[0]) * 0.05;
      cons(pair[0], [r[0], r[1], mid - gap, r[3]], out);
      cons(pair[1], [mid + gap, r[1], r[2], r[3]], out);
      return;
    }
    const tf = fit(C[jamo], r);
    C[jamo].forEach((d) => out.push({ d, tf }));
  }
  function vowel(jamo, r, out) {
    const tf = fit(V[jamo], r);
    V[jamo].forEach((d) => out.push({ d, tf }));
  }

  /** 글자 하나를 획 목록으로 푼다. 한글 완성형이 아니면 null. */
  function compose(ch) {
    const n = ch.charCodeAt(0) - 0xac00;
    if (n < 0 || n > 11171) return null;
    const c = CHO[Math.floor(n / 588)], v = JUNG[Math.floor((n % 588) / 28)], j = JONG[n % 28];
    const kind = COMPOUND[v] ? 'c' : HORIZ.includes(v) ? 'h' : 'v';
    const B = BOX[kind + (j ? 'j' : '')];
    const out = [];
    cons(c, B.cho, out);
    if (kind === 'c') { vowel(COMPOUND[v][0], B.h, out); vowel(COMPOUND[v][1], B.v, out); }
    else vowel(v, kind === 'h' ? B.h : B.v, out);
    if (j) cons(j, B.jong, out);
    return out;
  }

  /** 낱자(ㄱ, ㅏ …) 하나를 판 가운데에 크게 놓은 획 목록. 기초 공부(study.js)에서 쓴다. */
  function jamo(ch) {
    const paths = C[ch] || V[ch];
    if (!paths) return null;
    const tf = fit(paths, [20, 16, 80, 84], { uniform: true, max: 1.15 });
    return paths.map((d) => ({ d, tf }));
  }

  window.HANGUL = { compose, jamo, fit, canWrite: (word) => [...word].every((ch) => !!compose(ch)), CHO, JUNG, JONG };
})();
