/* 영어 글자 획 데이터 — 100x100, 획 순서대로. 소문자는 기준선 y=78, 소문자 높이 y=42, 위로 솟는 획 y=14, 아래로 y=96.
   compose(ch) 는 소문자를, upper(ch) 는 대문자를 판 가운데에 알맞은 크기로 키워 넣는다.
   sentence(문장) 은 대문자로 시작해 띄어쓰기와 문장 부호까지 네 줄 공책에 놓는다. 길면 두 줄로 나눈다.
   word(낱말) 은 소문자를 크기 그대로 네 줄 공책 위에 나란히 놓는다(키 큰 글자·아래로 내려가는 글자가 줄에 맞는다). */
(function () {
  const L = {
    a: ['M66 50 Q52 38 39 48 Q31 60 39 72 Q52 84 66 72', 'M66 42 V78'],
    b: ['M36 14 V78', 'M36 56 Q48 40 61 48 Q70 60 61 72 Q48 84 36 72'],
    c: ['M66 48 Q52 38 40 48 Q32 60 40 72 Q52 84 66 74'],
    d: ['M64 50 Q50 38 38 48 Q30 60 38 72 Q50 84 64 72', 'M64 14 V78'],
    e: ['M35 60 H66 Q66 42 51 42 Q34 42 34 60 Q34 78 52 78 Q62 78 67 71'],
    f: ['M63 18 Q50 8 46 24 V78', 'M34 44 H60'],
    g: ['M64 50 Q50 38 38 48 Q30 59 38 68 Q50 78 64 68', 'M64 42 V86 Q62 98 48 96 Q40 95 35 90'],
    h: ['M36 14 V78', 'M36 54 Q48 40 60 46 Q64 50 64 58 V78'],
    i: ['M50 44 V78', 'M50 27 V30'],
    j: ['M55 44 V86 Q53 98 40 94', 'M55 27 V30'],
    k: ['M38 14 V78', 'M64 42 L38 64', 'M47 57 L66 78'],
    l: ['M50 14 V78'],
    m: ['M28 44 V78', 'M28 52 Q36 42 44 45 Q49 49 49 56 V78', 'M49 52 Q57 42 65 45 Q71 49 71 56 V78'],
    n: ['M36 44 V78', 'M36 54 Q48 40 60 46 Q64 50 64 58 V78'],
    o: ['M50 42 A16 18 0 1 0 50 78 A16 18 0 1 0 50 42'],
    p: ['M38 44 V96', 'M38 52 Q52 38 62 48 Q70 60 62 72 Q50 82 38 72'],
    q: ['M62 50 Q50 38 38 48 Q30 60 38 72 Q50 82 62 72', 'M62 44 V96'],
    r: ['M40 44 V78', 'M40 57 Q48 42 63 46'],
    s: ['M62 48 Q52 40 42 44 Q34 50 42 58 L58 64 Q66 70 58 76 Q46 82 36 74'],
    t: ['M47 22 V71 Q49 80 62 76', 'M35 44 H61'],
    u: ['M36 44 V66 Q38 80 52 78 Q62 76 64 66', 'M64 44 V78'],
    v: ['M34 44 L50 78 L66 44'],
    w: ['M27 44 L38 78 L50 50 L62 78 L73 44'],
    x: ['M36 44 L64 78', 'M64 44 L36 78'],
    y: ['M36 44 L50 74', 'M64 44 L44 96'],
    z: ['M36 44 H64 L36 78 H64'],
  };
  // 대문자 — 윗선 y=16, 기준선 y=84. 기초 공부의 알파벳에서 쓴다.
  const U = {
    A: ['M50 16 L26 84', 'M50 16 L74 84', 'M35 60 H65'],
    B: ['M30 16 V84', 'M30 16 H50 Q70 16 70 33 Q70 50 50 50 H30', 'M30 50 H52 Q74 50 74 67 Q74 84 52 84 H30'],
    C: ['M72 30 Q62 14 46 16 Q26 20 26 50 Q26 80 46 84 Q62 86 72 70'],
    D: ['M30 16 V84', 'M30 16 H44 Q74 18 74 50 Q74 82 44 84 H30'],
    E: ['M30 16 V84', 'M30 16 H70', 'M30 50 H62', 'M30 84 H70'],
    F: ['M30 16 V84', 'M30 16 H70', 'M30 50 H62'],
    G: ['M72 30 Q62 14 46 16 Q26 20 26 50 Q26 80 46 84 Q66 86 72 68 V54 H52'],
    H: ['M28 16 V84', 'M72 16 V84', 'M28 50 H72'],
    I: ['M50 16 V84', 'M36 16 H64', 'M36 84 H64'],
    J: ['M60 16 V66 Q58 84 44 84 Q32 84 30 70'],
    K: ['M30 16 V84', 'M72 16 L30 54', 'M44 42 L74 84'],
    L: ['M32 16 V84 H72'],
    M: ['M24 16 V84', 'M24 16 L50 62 L76 16 V84'],
    N: ['M28 16 V84', 'M28 16 L72 84', 'M72 16 V84'],
    O: ['M50 16 A26 34 0 1 0 50 84 A26 34 0 1 0 50 16'],
    P: ['M30 16 V84', 'M30 16 H50 Q72 16 72 34 Q72 52 50 52 H30'],
    Q: ['M50 16 A26 34 0 1 0 50 84 A26 34 0 1 0 50 16', 'M58 66 L76 88'],
    R: ['M30 16 V84', 'M30 16 H50 Q72 16 72 34 Q72 52 50 52 H30', 'M48 52 L74 84'],
    S: ['M70 28 Q60 14 46 16 Q28 18 30 34 Q32 46 50 50 Q70 56 70 68 Q70 84 50 84 Q34 84 28 72'],
    T: ['M26 16 H74', 'M50 16 V84'],
    U: ['M28 16 V60 Q28 84 50 84 Q72 84 72 60 V16'],
    V: ['M26 16 L50 84 L74 16'],
    W: ['M18 16 L34 84 L50 30 L66 84 L82 16'],
    X: ['M28 16 L72 84', 'M72 16 L28 84'],
    Y: ['M26 16 L50 50', 'M74 16 L50 50 V84'],
    Z: ['M28 16 H72 L28 84 H72'],
  };
  function upper(ch) {
    const k = ch.toUpperCase();
    if (!U[k]) return null;
    const tf = window.HANGUL.fit(U[k], [14, 14, 86, 86], { uniform: true, max: 1.05 });
    return U[k].map((d) => ({ d, tf }));
  }
  function compose(ch) {
    const k = ch.toLowerCase();
    if (!L[k]) return null;
    const tf = window.HANGUL.fit(L[k], [14, 12, 86, 88], { uniform: true, max: 1.7 });
    return L[k].map((d) => ({ d, tf }));
  }
  // 글자마다 왼쪽 끝과 오른쪽 끝 — 낱말로 늘어놓을 때 글자 사이를 고르게 띄운다
  const SPAN = { a: [33, 66], b: [36, 67], c: [33, 66], d: [32, 64], e: [34, 67], f: [34, 63], g: [32, 64], h: [36, 64], i: [48, 52], j: [40, 55], k: [38, 66], l: [48, 52], m: [28, 71], n: [36, 64], o: [34, 66], p: [38, 67], q: [32, 62], r: [40, 63], s: [36, 64], t: [35, 62], u: [36, 64], v: [34, 66], w: [27, 73], x: [36, 64], y: [36, 64], z: [36, 64] };
  const GAP = 17, SIDE = 18;
  /** 낱말 하나 → { w 너비, strokes 획들, groups 획마다 몇째 글자인지 }. 높이는 네 줄(위 14 · 가운데 44 · 기준선 78 · 아래 96)이 드는 110 */
  function word(en) {
    const strokes = [], groups = [];
    let x = SIDE;
    [...en.toLowerCase()].forEach((k, i) => {
      if (!L[k]) return;
      const [a, b] = SPAN[k], tf = [1, x - a, 1, 0];
      L[k].forEach((d) => { strokes.push({ d, tf }); groups.push(i); });
      x += b - a + GAP;
    });
    return { w: x - GAP + SIDE, h: 110, lines: 1, strokes, groups };
  }
  // ── 문장: 대문자 · 문장 부호 · 띄어쓰기 ──────────────────
  const USPAN = { A: [26, 74], B: [30, 74], C: [26, 72], D: [30, 74], E: [30, 70], F: [30, 70], G: [26, 72], H: [28, 72], I: [36, 64], J: [30, 60], K: [30, 74], L: [32, 72], M: [24, 76], N: [28, 72], O: [24, 76], P: [30, 72], Q: [24, 76], R: [30, 74], S: [28, 70], T: [26, 74], U: [28, 72], V: [26, 74], W: [18, 82], X: [28, 72], Y: [26, 74], Z: [28, 72] };
  const MARK = { '.': ['M50 75 V78'], ',': ['M51 74 L46 86'], "'": ['M51 14 L48 27'], '!': ['M50 14 V60', 'M50 75 V78'], '?': ['M37 27 Q38 14 50 14 Q64 15 62 30 Q60 41 50 46 V60', 'M50 75 V78'] };
  const MSPAN = { '.': [48, 52], ',': [46, 51], "'": [48, 51], '!': [48, 52], '?': [37, 63] };
  const UY = 64 / 68, UX = 0.86, LINE = 104, SPACE = 38, ONE_LINE = 430; // 대문자(16~84)를 맨 위 줄(14)과 기준선(78) 사이로 줄인다
  /** 글자 하나의 획 · 왼쪽 끝 · 오른쪽 끝 · 크기 */
  const glyph = (c) => (MARK[c] ? { d: MARK[c], s: MSPAN[c], sx: 1, sy: 1, ty: 0 } : U[c] ? { d: U[c], s: USPAN[c], sx: UX, sy: UY, ty: 14 - 16 * UY } : L[c] ? { d: L[c], s: SPAN[c], sx: 1, sy: 1, ty: 0 } : null);
  const glyphW = (c) => { const g = glyph(c); return (g.s[1] - g.s[0]) * g.sx; };
  const tokenW = (t) => [...t].reduce((n, c) => n + glyphW(c) + GAP, -GAP);
  const lineW = (ts) => ts.reduce((n, t) => n + tokenW(t) + SPACE, -SPACE);
  /** 문장 → { w, h, lines 줄 수, strokes, groups 획마다 몇째 글자인지(띄어쓰기는 세지 않는다), words [{ t, x, y, w, from, to }] } */
  function sentence(text) {
    const ts = text.split(' ');
    let rows = [ts];
    if (lineW(ts) > ONE_LINE && ts.length > 1) { // 두 줄의 길이가 가장 비슷한 곳에서 나눈다
      const cuts = ts.slice(1).map((_, i) => [ts.slice(0, i + 1), ts.slice(i + 1)]), long = (r) => Math.max(...r.map(lineW));
      rows = cuts.reduce((a, b) => (long(b) < long(a) ? b : a));
    }
    const strokes = [], groups = [], ws = [];
    let n = 0;
    rows.forEach((row, r) => {
      let x = SIDE;
      row.forEach((t) => {
        const from = n, x0 = x;
        [...t].forEach((c) => {
          const g = glyph(c), tf = [g.sx, x - g.s[0] * g.sx, g.sy, g.ty + r * LINE];
          g.d.forEach((d) => { strokes.push({ d, tf }); groups.push(n); });
          x += glyphW(c) + GAP; n++;
        });
        ws.push({ t, x: x0, y: r * LINE, w: x - GAP - x0, from, to: n - 1 });
        x += SPACE - GAP;
      });
    });
    return { w: Math.max(...rows.map(lineW)) + SIDE * 2, h: 110 + (rows.length - 1) * LINE, lines: rows.length, strokes, groups, words: ws };
  }
  window.LATIN = { compose, upper, word, sentence, LINES: [14, 44, 78, 96], LINE, has: (ch) => !!L[ch.toLowerCase()], canWrite: (t) => t.split(' ').every((w) => w && [...w].every(glyph)) };
})();
