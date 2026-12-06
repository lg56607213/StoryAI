/* 자라는 마을 — 나이대(3~12세)에 따라 배우는 단계의 깊이를 바꾸고, 초등 나이대에게 할 일 수첩과 여러 날 프로젝트를 준다.
   나이대 번호(village_data.js AGES): 0~3 은 유아(단계 0), 4 '8~9세'(단계 1), 5 '10~12세'(단계 2).
   깊이는 자료로 정한다:
     · 단계에 up:[8~9세용, 10~12세용] 이 달려 있으면 그것으로 바꾼다(직업 체험·마음 이야기는 아래 JOB_UP·STORY_UP)
     · up 이 없으면 정해진 규칙으로 바꾼다 — 세기(N) → 곱셈, 낱말 고르기(W) → 초성 퀴즈, 약속(안전·예절) → 까닭 고르기
     · 셈(calc) 단계는 CALC 가 그날의 숫자로 문제와 답을 만든다(답은 식으로 계산한다)
   저장: save.town.gw = { lv:{단계:[스스로, 도움]}, kind:{셈 종류:[스스로, 도움]}, plan:{k, picks[], base{}, paid{}}, proj:{id:{i, d}}, planN, planDone }
   글자를 직접 쓰게 하지 않는다. 뽑기·순위·내기·주식 사고팔기는 없다. */
(function () {
  'use strict';
  const D = window.VillageData, L = window.VillageLife, { C: CH, O, K, RD } = D.H;
  let C = null;
  const $ = (s) => document.querySelector(s);
  const gw = () => { const t = C.T(); if (!t.gw || typeof t.gw !== 'object') t.gw = {}; const g = t.gw; ['lv', 'kind', 'plan', 'proj'].forEach((k) => { if (!g[k] || typeof g[k] !== 'object') g[k] = {}; }); return g; };
  const band = () => (C ? C.T().edu.age : 2);
  const tier = () => { const a = band(); return a >= 5 ? 2 : a >= 4 ? 1 : 0; };
  const TIER_NAME = ['유아(3~7세)', '초등 저학년(8~9세)', '초등 고학년(10~12세)'];

  // ── 셈 문제 만들기 ─────────────────────────────────────────
  function rng(seed) { return function () { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const ri = (R, lo, hi) => lo + Math.floor(R() * (hi - lo + 1));
  const of = (R, a) => a[Math.floor(R() * a.length)];
  const DAYS = ['월', '화', '수', '목', '금'];
  const clock = (h, m) => (m ? `${h}시 ${m}분` : `${h}시`);
  function graph(R) { const pool = [5, 10, 15, 20, 25, 30, 35, 40]; const vals = []; while (vals.length < 5) { const v = of(R, pool); if (!vals.includes(v)) vals.push(v); } return vals; }
  const graphHtml = (vals, what) => `<div class="gw-graph"><b>${what || ''}</b><div class="gw-plot"><div class="gw-axis">${[40, 30, 20, 10, 0].map((n) => `<span>${n}</span>`).join('')}</div><div class="gw-bars">${vals.map((v, i) => `<i><u style="height:${(v / 40) * 100}%"></u><em>${DAYS[i]}</em></i>`).join('')}</div></div></div>`;
  /** 종류마다: 숫자(v) · 답(ok) · 그럴듯한 틀린 답(bad) · 풀이(why) · 틀렸을 때 건네는 도움말(hint) */
  const CALC = {
    mul: (R) => { const a = ri(R, 2, 9), b = ri(R, 2, 9), ok = a * b; return { v: { a, b }, ok, bad: [ok + a, ok - b, a + b, ok + 10], why: `${a} × ${b} = ${ok}`, hint: `${a}씩 ${b}번 더하는 것과 같아요. ${a} × ${b}를 계산해요.` }; },
    mulbig: (R) => { const a = ri(R, 11, 24), b = ri(R, 3, 8), ok = a * b; return { v: { a, b }, ok, bad: [ok + 10, ok - a, ok + b, ok - 10], why: `${a} × ${b} = ${ok}`, hint: `${a}을 10과 ${a - 10}으로 갈라서 곱한 뒤 더해 봐요.` }; },
    div: (R) => { const b = ri(R, 2, 9), q = ri(R, 2, 9), a = b * q; return { v: { a, b }, ok: q, bad: [q + 1, q - 1, q + 2, b === q ? q + 3 : b], why: `${a} ÷ ${b} = ${q}`, hint: `${b}에 무엇을 곱하면 ${a}가 되는지 생각해요.` }; },
    change: (R) => { const p = ri(R, 12, 45), n = ri(R, 2, 4), tot = p * n; let pay = Math.ceil(tot / 50) * 50; if (pay === tot) pay += 50; const ok = pay - tot; return { v: { p, n, pay }, ok, bad: [ok + 10, ok - 10, pay - p, tot], why: `${p} × ${n} = ${tot}, ${pay} − ${tot} = ${ok}`, hint: `먼저 모두 얼마인지(${p} × ${n}) 구하고, 낸 별에서 빼요.` }; },
    time: (R) => { const h = ri(R, 1, 10), m = of(R, [0, 10, 15, 20, 30, 40, 45, 50]), d = of(R, [15, 20, 25, 30, 35, 40, 45, 50]); const at = (x) => clock(h + Math.floor((m + x) / 60), (m + x) % 60); return { v: { h, m, d }, ok: at(d), bad: [at(d + 10), at(d - 10), at(d + 60), at(d + 5)], why: `${clock(h, m)}에서 ${d}분 뒤는 ${at(d)}`, hint: '60분이 넘으면 한 시간이 올라가요.' }; },
    left: (R) => { const a = ri(R, 10, 40), b = ri(R, 10, 40), have = a + b + ri(R, 5, 60), ok = have - a - b; return { v: { have, a, b }, ok, bad: [have - a, have - b, ok + 10, ok + 5], why: `${have} − ${a} − ${b} = ${ok}`, hint: `쓴 것을 차례로 빼요. ${have} − ${a} − ${b}` }; },
    sum3: (R) => { const a = ri(R, 2, 9), b = ri(R, 2, 9), c = ri(R, 2, 9), ok = a + b + c; return { v: { a, b, c }, ok, bad: [ok + 1, ok - 1, ok + 2, a + b], why: `${a} + ${b} + ${c} = ${ok}`, hint: '세 가지 값을 모두 더해요.' }; },
    profit: (R) => { const s = ri(R, 5, 12), n = ri(R, 4, 9), c = ri(R, 10, s * n - 6), ok = s * n - c; return { v: { s, n, c }, ok, bad: [s * n, s * n + c, ok + 10, ok + 5], why: `${s} × ${n} = ${s * n}, ${s * n} − ${c} = ${ok}`, hint: `판 값(${s} × ${n})에서 든 값을 빼요.` }; },
    frac: (R) => { const d = of(R, [2, 3, 4, 5, 6, 8]), n = ri(R, 1, d - 1), t = d * ri(R, 2, 9), ok = (t * n) / d; return { v: { t, n, d }, ok, bad: [t / d === ok ? ok + d : t / d, t - ok === ok ? ok + 1 : t - ok, ok + d, ok + 1], why: `${t} ÷ ${d} × ${n} = ${ok}`, hint: `먼저 ${d}로 똑같이 나눈 다음, 그 가운데 ${n}묶음을 세어요.` }; },
    pct: (R) => { const r = of(R, [10, 20, 25, 50]), p = of(R, [40, 60, 80, 100, 120, 160, 200, 240, 300]), cut = (p * r) / 100, ok = p - cut; return { v: { p, r }, ok, bad: [cut === ok ? ok + 10 : cut, p - r === ok ? ok + 5 : p - r, ok + 10, ok - 5], why: `${p}의 ${r}%는 ${cut}, ${p} − ${cut} = ${ok}`, hint: `먼저 ${p}의 ${r}%가 얼마인지 구하고, 원래 값에서 빼요.` }; },
    pctof: (R) => { const r = of(R, [10, 20, 25, 50]), p = of(R, [40, 60, 80, 100, 120, 160, 200, 240, 300]), ok = (p * r) / 100; return { v: { p, r }, ok, bad: [p - ok === ok ? ok + 10 : p - ok, r === ok ? ok + 5 : r, ok * 2, ok + 5], why: `${p} × ${r} ÷ 100 = ${ok}`, hint: r === 50 ? '50%는 절반이에요.' : r === 25 ? '25%는 넷으로 나눈 하나예요.' : `10%는 10으로 나눈 것이에요. ${r}%는 그것의 ${r / 10}배예요.` }; },
    margin: (R) => { const rate = of(R, [10, 20, 25, 50, 100]), c = of(R, [20, 40, 80, 100, 200]), s = c + (c * rate) / 100; return { v: { c, s }, ok: rate, bad: [10, 20, 25, 50, 100, 75].filter((x) => x !== rate), why: `이익 ${s - c}, ${s - c} ÷ ${c} × 100 = ${rate}%`, hint: `이익(${s} − ${c})이 원가 ${c}의 얼마만큼인지 견주어요.` }; },
    interest: (R) => { const p = of(R, [100, 200, 300, 400, 500, 1000]), r = of(R, [2, 3, 5, 10]), ok = (p * r) / 100; return { v: { p, r }, ok, bad: [ok * 2, ok + r, ok * 10, ok + 5], why: `${p} × ${r} ÷ 100 = ${ok}`, hint: `100개마다 ${r}개씩 붙어요.` }; },
    avg: (R) => { for (;;) { const m = ri(R, 6, 20), x = ri(R, -4, 4), y = ri(R, -4, 4), z = ri(R, -4, 4), w = -(x + y + z); if (Math.abs(w) > 5) continue; const a = m + x, b = m + y, c = m + z, d = m + w, sum = a + b + c + d; return { v: { a, b, c, d }, ok: m, bad: [m + 1, m - 1, Math.max(a, b, c, d) === m ? m + 2 : Math.max(a, b, c, d), m + 3], why: `(${a} + ${b} + ${c} + ${d}) ÷ 4 = ${sum} ÷ 4 = ${m}`, hint: '모두 더한 다음 4로 나눠요.' }; } },
    graphmax: (R, o) => { const vals = graph(R), i = vals.indexOf(Math.max(...vals)); return { v: { vals }, ok: `${DAYS[i]}요일`, bad: DAYS.filter((_, k) => k !== i).map((d) => `${d}요일`), show: graphHtml(vals, o.what), why: `${DAYS[i]}요일의 막대가 ${vals[i]}으로 가장 높아요.`, hint: '막대가 가장 높은 요일을 찾아요.', str: 1 }; },
    graphdiff: (R, o) => { const vals = graph(R), mx = Math.max(...vals), mn = Math.min(...vals), ok = mx - mn; return { v: { vals }, ok, bad: [ok + 5, ok - 5, mx, ok + 10], show: graphHtml(vals, o.what), why: `${mx} − ${mn} = ${ok}`, hint: '가장 높은 막대와 가장 낮은 막대의 눈금을 읽고 빼요.' }; },
    graphsum: (R, o) => { const vals = graph(R), ok = vals.reduce((a, b) => a + b, 0); return { v: { vals }, ok, bad: [ok + 5, ok - 5, ok + 10, ok - 10], show: graphHtml(vals, o.what), why: `${vals.join(' + ')} = ${ok}`, hint: '막대마다 눈금을 읽고 모두 더해요.' }; },
    unit: (R) => { for (;;) { const n1 = ri(R, 2, 6), n2 = ri(R, 2, 6), u1 = ri(R, 2, 9), u2 = ri(R, 2, 9); if (n1 === n2 || u1 === u2) continue; return { v: { n1, p1: n1 * u1, n2, p2: n2 * u2 }, ok: u1 < u2 ? '첫째 가게' : '둘째 가게', bad: [u1 < u2 ? '둘째 가게' : '첫째 가게', '값이 같아요'], why: `첫째는 한 개에 ${u1}개, 둘째는 한 개에 ${u2}개예요.`, hint: '값을 개수로 나누어 한 개 값을 견주어요.', str: 1 }; } },
    share: (R) => { const n = of(R, [4, 5, 10]), k = ri(R, 1, 3), p = n * ri(R, 5, 30), ok = (p * k) / n; return { v: { p, k, n }, ok, bad: [p / n === ok ? ok + n : p / n, p - ok === ok ? ok + 5 : p - ok, ok + n, ok * 2], why: `${p} ÷ ${n} × ${k} = ${ok}`, hint: `먼저 한 주의 몫(${p} ÷ ${n})을 구하고 ${k}를 곱해요.` }; },
    ratio: (R) => { for (;;) { const a = ri(R, 1, 5), b = ri(R, 1, 5); if (a === b) continue; const x = b * ri(R, 2, 6), ok = (x * a) / b; return { v: { a, b, x }, ok, bad: [x + a, x * a === ok ? ok + b : x * a, ok + b, ok + 1], why: `${x} ÷ ${b} × ${a} = ${ok}`, hint: `원액 ${b}컵마다 물 ${a}컵이에요. 원액이 ${b}컵의 몇 배인지 먼저 구해요.` }; } },
    // 일터 · 학교 · 탈것에서 쓰는 문제
    post: (R) => { const w = of(R, [60, 90, 150, 250, 400, 480, 600, 750, 900]), n = ri(R, 2, 5), each = w <= 100 ? 3 : w <= 500 ? 5 : 8, ok = each * n; return { v: { w, n }, ok, bad: [each, ok + each, (each === 3 ? 5 : 3) * n, (each === 8 ? 5 : 8) * n], why: `${w}g은 한 개에 별 ${each}개, ${each} × ${n} = ${ok}`, hint: `먼저 요금표에서 ${w}g이 어느 칸인지 찾고, 개수를 곱해요.` }; },
    feed: (R) => { const kg = ri(R, 3, 12), per = of(R, [10, 15, 20, 25]), ok = kg * per; return { v: { kg, per }, ok, bad: [ok + per, ok - per, kg + per, ok + 10], why: `${kg} × ${per} = ${ok}`, hint: `몸무게 1kg마다 ${per}g이에요. ${kg}번 더하는 것과 같아요.` }; },
    tempdiff: (R) => { const lo = ri(R, -6, 14), d = ri(R, 5, 14), hi = lo + d; return { v: { lo: lo < 0 ? `영하 ${-lo}` : `${lo}`, hi: hi < 0 ? `영하 ${-hi}` : `${hi}` }, ok: d, bad: [d + 1, d - 1, d + 2, Math.abs(hi + lo) === d ? d + 3 : Math.abs(hi + lo)], why: `낮 기온에서 아침 기온을 빼면 ${d}도예요.`, hint: lo < 0 ? '영하는 0도보다 낮아요. 0도까지 올라간 만큼과 0도에서 더 올라간 만큼을 더해요.' : '높은 기온에서 낮은 기온을 빼요.' }; },
    elapsed: (R) => { const h = ri(R, 7, 16), m = of(R, [0, 10, 15, 20, 30, 40, 45, 50]), d = of(R, [25, 35, 40, 50, 55, 65, 70, 80, 95]), e = h * 60 + m + d; return { v: { from: clock(h, m), to: clock(Math.floor(e / 60), e % 60) }, ok: d, bad: [d + 10, d - 10, d + 60, d + 5], why: `${clock(h, m)}부터 ${clock(Math.floor(e / 60), e % 60)}까지는 ${d}분이에요.`, hint: '먼저 다음 정각까지 몇 분인지 세고, 나머지를 더해요.' }; },
    ttnext: (R) => { const h = ri(R, 8, 15), gap = of(R, [15, 20, 30]), first = of(R, [0, 5, 10]), now = ri(R, 1, 58); let nx = first; while (nx <= now) nx += gap; const ok = nx - now, list = []; for (let t = first; t < 60; t += gap) list.push(clock(h, t)); list.push(clock(h + 1, first)); return { v: { now: clock(h, now), list: list.join(' · ') }, ok, bad: [ok + 5, ok + gap, Math.abs(ok - 5) || 3, gap], why: `다음 차는 ${clock(h + Math.floor(nx / 60), nx % 60)}, ${ok}분 뒤예요.`, hint: '지금 시각보다 뒤에 있는 것 가운데 가장 이른 시각을 찾아요.' }; },
    fare: (R) => { const a = ri(R, 1, 3), c = ri(R, 1, 4), pa = of(R, [8, 10, 12]), pc = pa / 2, ok = a * pa + c * pc; return { v: { a, c, pa, pc }, ok, bad: [(a + c) * pa, (a + c) * pc, ok + pc, ok - pc], why: `${pa} × ${a} + ${pc} × ${c} = ${ok}`, hint: '어른 표 값과 어린이 표 값을 따로 구해서 더해요.' }; },
    trade: (R, o) => { const buy = o.buy != null ? o.buy : ri(R, 4, 12), sell = o.sell != null ? o.sell : buy + ri(R, 2, 8), fare = o.fare != null ? o.fare : of(R, [6, 8, 10]), n = o.n != null ? o.n : Math.max(ri(R, 3, 8), Math.floor(fare / (sell - buy)) + 1), ok = (sell - buy) * n - fare; return { v: { buy, sell, n, fare }, ok, bad: [(sell - buy) * n, sell * n - fare, ok + fare * 2, ok + n], why: `(${sell} − ${buy}) × ${n} = ${(sell - buy) * n}, 찻삯 ${fare}을 빼면 ${ok}`, hint: '한 개에 남는 값에 개수를 곱하고, 찻삯을 빼요.' }; },
    votes: (R) => { const n = ri(R, 18, 30), a = ri(R, 5, n - 10), b = ri(R, 3, n - a - 3), ok = n - a - b; return { v: { n, a, b }, ok, bad: [n - a, n - b, ok + 2, ok + 1], why: `${n} − ${a} − ${b} = ${ok}`, hint: '모두의 표에서 두 후보의 표를 차례로 빼요.' }; },
    // 농장·시장에서 진짜 값으로 내는 문제(숫자는 부르는 쪽이 준다)
    total: (R, o) => { const ok = o.n * o.each; return { v: { n: o.n, each: o.each }, ok, bad: [ok + o.each, ok - o.each, o.n + o.each, ok + 10], why: `${o.each} × ${o.n} = ${ok}`, hint: `${o.each}씩 ${o.n}번 더하는 것과 같아요.` }; },
    cropProfit: (R, o) => { const sell = o.n * o.price, ok = sell - o.seed; return { v: { n: o.n, price: o.price, seed: o.seed }, ok, bad: [sell, sell + o.seed, ok + 5, ok + 10], why: `${o.price} × ${o.n} = ${sell}, ${sell} − ${o.seed} = ${ok}`, hint: `판 값(${o.price} × ${o.n})에서 씨앗 값을 빼요.` }; },
  };
  /** 셈 단계 하나를 그날의 숫자로 만든다 → { ask, show, opts[글], ok(글), why, hint, kind, v } */
  function gen(st, seed) {
    const R = rng(seed >>> 0), g = CALC[st.kind](R, st), unit = g.str ? '' : st.unit || '';
    const fmt = (x) => (typeof x === 'number' ? `${x}${unit}` : x);
    const wrong = [];
    g.bad.forEach((x) => { if (wrong.length < 3 && x !== g.ok && !(typeof x === 'number' && (x <= 0 || !Number.isInteger(x))) && !wrong.includes(x)) wrong.push(x); });
    for (let k = 1; wrong.length < (g.str ? Math.min(2, g.bad.length) : 3) && typeof g.ok === 'number'; k++) { const x = g.ok + k * 3; if (!wrong.includes(x)) wrong.push(x); }
    const opts = [g.ok].concat(wrong).map(fmt);
    for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    const ask = (st.tpl || '').replace(/\{(\w+)\}/g, (_, k) => (g.v[k] != null ? g.v[k] : st[k] != null ? st[k] : ''));
    return { t: 'pickv', g: st.g, kind: st.kind, ask, show: g.show || '', opts, ok: fmt(g.ok), why: g.why, hint: g.hint, v: g.v, raw: g.ok };
  }

  // ── 단계 깊이 바꾸기 ───────────────────────────────────────
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const cho = (w) => [...w].map((c) => { const k = c.charCodeAt(0) - 0xac00; return k >= 0 && k < 11172 ? CHO[Math.floor(k / 588)] : c; }).join('');
  /** 지금 나이대에 맞는 단계를 돌려준다. seed 는 셈 문제의 숫자를 정한다(같은 날 같은 문제는 같은 숫자) */
  function step(st, seed) {
    const tr = tier();
    if (tr && st.up) st = st.up[tr - 1] || st.up[0] || st;
    else if (tr && st.t === 'num' && st.n) st = K('mul', `${st.icon} 한 묶음에 {a}개씩 {b}묶음이 있어요. 모두 몇 개일까요?`, { unit: '개' });
    else if (tr && st.t === 'word' && !st.en) { const c = cho(st.word); if (c !== st.word && !st.others.some((w) => cho(w) === c)) st = Object.assign({}, st, { ask: `초성이 '${c}'인 낱말은 무엇일까요?`, cho: 1 }); }
    if (st.t === 'calc') st = gen(st, seed);
    return st;
  }
  /** 약속(안전·예절·숲) 하나를 나이대에 맞게: 정해 둔 것이 있으면 그것, 없으면 '왜 지켜야 할까요'로 까닭을 고른다 */
  function z(q, pool, key) {
    const tr = tier();
    if (!tr) return q;
    const up = ZUP[`${key}:${q.id}`], v = up && (up[tr - 1] || up[0]);
    if (v) return Object.assign({}, q, v, { opts: v.opts || [v.ok, v.no] });
    const others = pool.filter((x) => x.id !== q.id && x.why !== q.why), h = C.hash(`${C.today()}|${q.id}`);
    const a = others[h % others.length], b = others[(h + 1 + (h >>> 8) % (others.length - 1)) % others.length];
    return Object.assign({}, q, { q: `"${q.name}" — 왜 지켜야 할까요?`, opts: [['💡', q.why], ['❔', a.why], ['❔', b === a ? others[(others.indexOf(a) + 1) % others.length].why : b.why]] });
  }
  /** 농장·시장의 고르기 판(pick)을 나이대에 맞게: 초등 나이대는 진짜 값으로 셈을 한다 */
  function pickUp(o) {
    if (!tier() || !o.up) return o;
    const s = gen(Object.assign({ unit: '개' }, o.up), C.hash(`${C.today()}|${o.title}|${o.up.n}`));
    return Object.assign({}, o, { ask: s.ask, voice: s.ask, items: null, count: 0, pic: o.pic, choices: s.opts, ok: s.ok, num: true, g: 'math', hint: () => s.hint, kind: s.kind });
  }
  const readHtml = (txt) => `<div class="gw-read">${String(txt).split('\n').map((l) => `<span>${l}</span>`).join('')}</div>`;
  /** 셈 단계를 그린다(village.js drawStep 이 부른다) */
  function drawPick(b, st, dots, bad, next) {
    b.innerHTML = `<div class="vl-step gw-calc">${dots}${st.show ? `<div class="gw-show">${st.show}</div>` : ''}<p>${st.ask}</p>
      <div class="vl-choices gw-ch">${st.opts.map((o) => `<button class="vl-choice gw-v" data-v="${o}">${o}</button>`).join('')}</div><p class="vl-whyp" hidden></p></div>`;
    C.later(350, () => C.say(st.ask));
    b.querySelector('.vl-step').onclick = (e) => {
      const c = e.target.closest('[data-v]');
      if (!c || b.querySelector('.vl-choice.ok')) return;
      const w = b.querySelector('.vl-whyp'); w.hidden = false;
      if (c.dataset.v === st.ok) { c.classList.add('ok'); w.textContent = st.why; C.say('맞아요!'); return next(); }
      bad(); c.classList.add('no'); C.sfx('nope'); C.FX().shake(c); w.textContent = st.hint; C.say(['천천히 다시 생각해 봐요.', st.hint]);
    };
  }
  /** 한 단계를 마칠 때마다 적는다: 이 나이대 문제를 스스로 해냈는지(보호자 기록) */
  function mark(st, miss) {
    const g = gw(), tr = tier(), a = g.lv[tr] || (g.lv[tr] = [0, 0]);
    a[miss ? 1 : 0]++;
    if (st && st.kind) { const k = g.kind[st.kind] || (g.kind[st.kind] = [0, 0]); k[miss ? 1 : 0]++; }
  }

  // ── 직업 체험 · 마음 이야기의 초등 나이대 단계(물음 차례대로. 10~12세용이 비어 있으면 8~9세용을 쓴다) ──
  const JOB_UP = {
    post: [[CH('받는 분이 집에 안 계세요. 편지를 어떻게 할까요?', [['📬', '우편함에 넣고 가요'], ['🚪', '문 앞 바닥에 두어요'], ['👜', '도로 가져가서 읽어 봐요']], '편지는 받는 사람만 볼 수 있게 우편함에 넣어요.'), CH('남의 편지를 몰래 뜯어 보면 왜 안 될까요?', [['🔏', '편지 내용은 그 사람의 사생활이라 지켜 줘야 해요'], ['📄', '종이가 찢어져서요']], '편지의 비밀은 누구나 보호받아야 하는 권리예요.')],
      [K('left', '편지 {have}통을 가지고 나와 윗마을에 {a}통, 아랫마을에 {b}통을 전했어요. 남은 편지는 몇 통일까요?', { unit: '통' }), K('avg', '나흘 동안 편지를 {a}통, {b}통, {c}통, {d}통 배달했어요. 하루 평균 몇 통일까요?', { unit: '통' })]],
    librarian: [[O('책을 가나다 차례로 꽂아요. 차례대로 눌러요.', [['📕', '강아지'], ['📗', '고양이'], ['📘', '나무'], ['📙', '노래']]), CH('"별과 우주" 책은 어느 칸에 꽂을까요?', [['🔭', '과학'], ['📜', '역사'], ['🎨', '예술']], '도서관은 주제에 따라 책을 나누어 꽂아요.')],
      [CH('빌린 책을 돌려줄 날이 지났어요. 어떻게 할까요?', [['🙇', '늦어서 죄송하다고 말하고 바로 돌려줘요'], ['🙈', '모른 척 책꽂이에 꽂아 놓아요']], '함께 보는 책은 약속한 날에 돌려줘요.'), CH('찾는 책이 없다는 손님께 어떻게 안내할까요?', [['🔎', '제목으로 찾아보고, 없으면 예약하는 법을 알려 드려요'], ['🤷', '없다고만 말해요']], '사서는 사람과 책을 이어 주는 일을 해요.')]],
    shop: [[CH('손님이 물건을 찾지 못하고 두리번거려요. 어떻게 할까요?', [['🙋', '무엇을 찾으세요? 하고 먼저 여쭤봐요'], ['📱', '모른 척 기다려요']], '먼저 살피고 묻는 것이 좋은 가게예요.'), CH('값을 깎아 달라는 손님께 어떻게 할까요?', [['💬', '깎기 어려운 까닭을 정중히 설명해요'], ['😠', '안 된다고 화를 내요'], ['🏷️', '원가보다 싸게 줘요']], '정중하게 설명하면 손님도 이해해요.')],
      [K('change', '별 {p}개짜리 사과 {n}개를 사고 별 {pay}개를 내셨어요. 얼마를 돌려드릴까요?', { unit: '개' }), K('pct', '별 {p}개짜리 과일 바구니를 {r}% 깎아 드리기로 했어요. 얼마를 받을까요?', { unit: '개' })],
      [CH('저울 눈금을 살짝 속이면 더 벌 수 있어요. 어떻게 할까요?', [['⚖️', '정확하게 달아서 팔아요'], ['🤫', '조금만 속여요']], '속여서 번 것은 믿음을 잃게 해요.'), CH('어제 산 과일이 상해 있었다는 손님이 왔어요. 어떻게 할까요?', [['🔁', '사과하고 바꿔 드리거나 돌려드려요'], ['🙅', '이미 판 것이라 모른다고 해요']], '판 뒤에도 책임지는 가게가 오래가요.')]],
    fire: [[CH('불이 나서 119에 전화했어요. 무엇을 말해야 할까요?', [['📍', '어디에서, 무엇이 타는지, 다친 사람이 있는지'], ['😱', '무서워요만 말해요']], '위치와 상황을 또박또박 말해야 빨리 올 수 있어요.'), CH('연기가 가득한 복도를 지나야 해요. 어떻게 할까요?', [['🧎', '젖은 수건으로 코와 입을 막고 몸을 낮춰 가요'], ['🏃', '서서 빨리 뛰어요'], ['🛗', '엘리베이터를 타요']], '연기는 위로 올라가서 아래쪽 공기가 더 맑아요.')],
      [CH('소화기를 쓰는 차례로 알맞은 것은 무엇일까요?', [['🧯', '안전핀을 뽑고, 불 쪽을 겨누고, 손잡이를 쥐어요'], ['🔥', '불에 소화기를 던져요']], '핀을 뽑고, 겨누고, 쥐고, 쓸듯이 뿌려요.'), CH('장난으로 소방차를 부르면 왜 안 될까요?', [['🚒', '정말 위급한 사람에게 가는 것이 늦어져요'], ['📞', '전화비가 많이 나와요']], '소방차는 생명을 구하는 데 써야 해요.')]],
    doctor: [[CH('열이 나는 친구가 왔어요. 가장 먼저 무엇을 할까요?', [['🌡️', '체온을 재고 어디가 아픈지 물어요'], ['💊', '아무 약이나 줘요']], '진찰을 먼저 해야 알맞게 치료할 수 있어요.'), CH('환자가 아픈 곳을 다른 사람에게 말해도 될까요?', [['🤐', '안 돼요, 환자의 비밀을 지켜야 해요'], ['🗣️', '재미있으면 말해도 돼요']], '의사는 환자의 비밀을 지킬 책임이 있어요.')],
      [O('상처를 치료하는 차례예요.', [['🧼', '손을 씻어요'], ['💧', '상처를 깨끗한 물로 씻어요'], ['🧴', '소독약을 발라요'], ['🩹', '밴드를 붙여요']])],
      [CH('약은 어떻게 먹어야 할까요?', [['📋', '정해진 양을 정해진 때에 먹어요'], ['💊', '빨리 나으려고 많이 먹어요']], '약은 많이 먹는다고 빨리 낫지 않아요.'), CH('감기를 옮기지 않으려면 무엇이 가장 중요할까요?', [['🧼', '손 씻기와 기침 예절'], ['🧥', '두꺼운 옷']], '감염병은 손과 침방울로 옮아요.')]],
    vet: [[O('아픈 동물을 살피는 차례예요.', [['👀', '멀리서 모습을 살펴요'], ['🤲', '놀라지 않게 천천히 다가가요'], ['🩺', '아픈 곳을 살펴요'], ['📝', '돌보는 법을 알려 줘요']])],
      [CH('동물을 키우기 전에 무엇을 생각해야 할까요?', [['📆', '끝까지 돌볼 수 있는지, 시간과 돈이 드는지'], ['😍', '귀여운지만 생각해요']], '동물은 장난감이 아니라 끝까지 돌봐야 하는 가족이에요.')],
      [CH('길에서 다친 새를 봤어요. 어떻게 할까요?', [['📞', '만지지 말고 어른과 함께 구조 센터에 알려요'], ['🏠', '집에 데려가 혼자 키워요']], '야생 동물은 전문가가 돌봐야 해요.')]],
    farmer: [[O('농사의 한 해 차례예요.', [['🌱', '봄에 씨를 뿌려요'], ['💧', '여름에 물을 주고 풀을 뽑아요'], ['🌾', '가을에 거둬요'], ['📦', '겨울을 위해 갈무리해요']]), K('profit', '채소를 별 {s}개씩 {n}개 팔았고, 씨앗과 거름 값으로 별 {c}개를 썼어요. 농부의 이익은 얼마일까요?', { unit: '개' })],
      [CH('비가 오래 안 오면 농부는 어떻게 할까요?', [['🚿', '물길을 내거나 물을 길어 와 밭에 줘요'], ['🙏', '기다리기만 해요']], '농부는 날씨를 살피며 미리 준비해요.'), CH('같은 밭에 해마다 다른 작물을 심는 까닭은 무엇일까요?', [['🔄', '흙의 양분이 고르게 쓰이게 하려고'], ['🎨', '밭이 예뻐 보이려고']], '돌려짓기는 흙을 건강하게 해요.')]],
    baker: [[CH('빵을 만들기 전에 가장 먼저 할 일은 무엇일까요?', [['🧼', '손을 씻고 앞치마와 모자를 써요'], ['🍞', '바로 반죽을 만져요']], '먹을 것을 만들 때는 깨끗함이 첫째예요.')],
      [O('빵을 굽는 차례예요.', [['⚖️', '재료의 무게를 재요'], ['🥣', '반죽해요'], ['⏳', '부풀기를 기다려요'], ['🔥', '오븐에 구워요']])],
      [K('mul', '한 판에 빵이 {a}개씩 구워져요. {b}판을 구우면 모두 몇 개일까요?', { unit: '개' }), K('profit', '빵을 별 {s}개씩 {n}개 팔았고 재료값은 모두 별 {c}개예요. 이익은 얼마일까요?', { unit: '개' })]],
  };
  const STORY_UP = {
    elder: [[CH('무거운 짐을 든 어르신을 도우려는데 괜찮다고 하세요. 어떻게 할까요?', [['🙇', '네, 조심히 가세요 하고 인사해요'], ['💪', '그래도 짐을 빼앗아 들어요']], '돕는 것도 상대의 뜻을 존중해야 해요.')]],
    share: [[CH('간식이 세 개인데 친구는 넷이에요. 어떻게 할까요?', [['✂️', '똑같이 나눌 방법을 함께 찾아요'], ['🤫', '한 명 몰래 셋이서 먹어요']], '모자랄 때일수록 공평하게 나눠요.')]],
    sorry: [[CH('내 잘못도 있고 친구 잘못도 있어요. 어떻게 할까요?', [['🙇', '내 잘못부터 먼저 사과해요'], ['⏳', '친구가 사과할 때까지 기다려요']], '먼저 사과하는 사람이 지는 것이 아니에요.')]],
    found: [[CH('길에서 별 주머니를 주웠는데 아무도 못 봤어요. 어떻게 할까요?', [['👮', '주인을 찾을 수 있게 어른이나 가게에 맡겨요'], ['👛', '내가 가져요']], '보는 사람이 없어도 남의 것은 남의 것이에요.')]],
    promise: [[CH('친구와 한 약속과 더 재미있는 일이 겹쳤어요. 어떻게 할까요?', [['🤝', '먼저 한 약속을 지켜요'], ['🎮', '더 재미있는 쪽으로 가요']], '약속은 지키려고 하는 것이에요.')]],
    honest: [[K('change', '별 {p}개짜리 물건 {n}개를 사고 별 {pay}개를 냈어요. 받아야 할 거스름돈은 얼마일까요?', { unit: '개' })],
      [CH('가게 주인이 거스름돈을 더 줬어요. 어떻게 할까요?', [['↩️', '더 받았다고 말하고 돌려드려요'], ['🤐', '주인 실수니까 가져요']], '남의 실수로 얻은 것도 내 것이 아니에요.'), CH('정직하게 말하면 내가 손해를 봐요. 그래도 정직해야 하는 까닭은 무엇일까요?', [['🤝', '믿음을 잃으면 더 큰 것을 잃기 때문이에요'], ['👀', '누가 볼지도 몰라서요']], '정직은 들킬까 봐가 아니라 믿음을 지키려고 하는 것이에요.')]],
    nature: [[CH('소풍 뒤에 쓰레기통이 꽉 찼어요. 내 쓰레기는 어떻게 할까요?', [['🎒', '가방에 담아 집에 가져가요'], ['🗑️', '쓰레기통 옆에 쌓아 둬요']], '되가져가는 것이 가장 깨끗한 방법이에요.')]],
    queue: [[CH('친구가 내 앞에 끼워 달라고 해요. 어떻게 할까요?', [['🙅', '뒤에 선 사람들이 있으니 뒤로 가서 서자고 해요'], ['👍', '친구니까 끼워 줘요']], '끼워 주면 뒤에 선 모든 사람이 손해를 봐요.')],
      [CH('줄이 너무 길어 지쳤어요. 어떻게 할까요?', [['⏳', '차례를 기다리거나 다음에 다시 와요'], ['😤', '앞사람을 재촉해요']], '기다림도 함께 사는 약속이에요.')]],
    cross: [[CH('초록불이 깜빡이기 시작했어요. 어떻게 할까요?', [['🛑', '건너지 않고 다음 신호를 기다려요'], ['🏃', '빨리 뛰어서 건너요']], '깜빡이는 초록불은 곧 바뀐다는 신호예요.')]],
    needs: [[CH('별이 30개 있어요. 꼭 필요한 공책(20개)과 갖고 싶은 딱지(25개) 가운데 무엇을 살까요?', [['📓', '공책을 사고 남은 별은 모아요'], ['🃏', '딱지를 사요']], '필요한 것을 먼저 사요.')],
      [K('left', '별 {have}개가 있어요. 공책에 {a}개, 연필에 {b}개를 썼어요. 남은 별은 몇 개일까요?', { unit: '개' })],
      [CH('갖고 싶은 것을 사려면 어떻게 할까요?', [['🐷', '남은 별을 모아서 다음에 사요'], ['🤝', '갚을 계획 없이 빌려요']], '계획을 세워 모으면 살 수 있어요.')]],
  };
  const putUp = (list, map) => list.forEach((d) => { const ups = map[d.id]; if (!ups) return; d.stages.filter((s) => s.k === 'ask').forEach((s, i) => { if (ups[i]) s.step.up = ups[i]; }); });
  putUp(L.JOBS, JOB_UP); putUp(L.STORIES, STORY_UP);
  // 약속(놀이터 pg · 숲 fr · 집 hm)의 초등 나이대 물음. 없는 약속은 '왜 지켜야 할까요'로 묻는다
  const ZUP = {
    'pg:stranger': [{ q: '모르는 어른이 "엄마가 다쳐서 데리러 왔어" 하고 말해요. 어떻게 할까요?', ok: ['📞', '따라가지 않고 선생님이나 부모님께 먼저 확인해요'], no: ['🚗', '급하니까 얼른 따라가요'], why: '아는 이름을 대도 따라가지 않아요. 믿을 수 있는 어른에게 먼저 확인해요.' },
      { q: '온라인에서 친해진 사람이 둘이서만 만나자고 해요. 어떻게 할까요?', opts: [['🙅', '만나지 않고 부모님께 알려요'], ['🤫', '비밀로 하고 나가 봐요'], ['👫', '친구 한 명만 데리고 나가요']], why: '온라인에서 만난 사람은 말한 것과 다른 사람일 수 있어요. 꼭 부모님께 알려요.' }],
    'pg:hurt': [{ q: '친구가 높은 데서 떨어져 못 일어나요. 어떻게 할까요?', opts: [['🧑‍🏫', '함부로 일으키지 않고 어른을 불러요'], ['🤲', '얼른 일으켜 세워요'], ['🏃', '무서워서 도망가요']], why: '크게 다쳤을 때 움직이면 더 다칠 수 있어요. 그대로 두고 어른을 불러요.' },
      { q: '친구가 쓰러져서 불러도 대답이 없어요. 가장 먼저 할 일은 무엇일까요?', opts: [['📞', '큰 소리로 어른을 부르고 119에 알려요'], ['💧', '물을 먹여요'], ['🤳', '사진을 찍어요']], why: '의식이 없으면 바로 어른과 119에 알려요. 의식 없는 사람에게 물을 먹이면 위험해요.' }],
    'pg:turn': [{ q: '줄을 섰는데 누가 새치기를 했어요. 어떻게 할까요?', opts: [['💬', '줄이 여기부터예요 하고 차분히 말해요'], ['👊', '밀쳐 내요'], ['😤', '나도 앞으로 끼어들어요']], why: '화내지 않고 말로 알리면 대부분 풀려요. 안 되면 어른께 도움을 구해요.' }],
    'pg:include': [{ q: '친구들이 한 아이만 빼고 놀자고 해요. 어떻게 할까요?', opts: [['🙋', '같이 하자, 사람이 많으면 더 재미있어 하고 말해요'], ['😶', '나도 빠질까 봐 가만히 있어요'], ['👉', '그 아이에게 저리 가라고 해요']], why: '일부러 한 사람을 빼는 것은 따돌림이에요. 한 명만 나서도 분위기가 바뀌어요.' },
      { q: '따돌림을 말렸더니 "너도 빼 버린다"고 해요. 어떻게 할까요?', opts: [['🧑‍🏫', '혼자 맞서지 않고 선생님이나 부모님께 알려요'], ['🙊', '무서우니 다시는 말하지 않아요'], ['👊', '싸워서 이겨요']], why: '따돌림은 혼자 해결하기 어려워요. 어른에게 알리는 것은 고자질이 아니라 모두를 지키는 일이에요.' }],
    'pg:sorry': [{ q: '장난이었는데 친구가 많이 속상해해요. 어떻게 할까요?', opts: [['🙇', '장난이었어도 네가 속상했다면 미안해 하고 말해요'], ['😅', '장난인데 왜 그러냐고 해요'], ['🏃', '그냥 가요']], why: '나는 장난이어도 상대가 아프면 사과해야 해요. 장난은 둘 다 즐거울 때만 장난이에요.' }],
    'pg:share': [{ q: '내가 먼저 맡은 그네를 30분째 타고 있고, 기다리는 친구가 많아요. 어떻게 할까요?', opts: [['🔁', '몇 번만 더 타고 다음 친구에게 넘겨줘요'], ['🪑', '먼저 맡았으니 계속 타요']], why: '함께 쓰는 것은 먼저 맡았어도 나누어 써요.' }],
    'fr:weather': [{ q: '산에서 천둥이 치기 시작했어요. 가장 위험한 행동은 무엇일까요?', opts: [['🌳', '혼자 서 있는 큰 나무 밑에 숨기'], ['⬇️', '낮은 곳으로 내려가기'], ['🧎', '몸을 낮추기']], ok: null, why: '번개는 높이 솟은 것에 잘 떨어져요. 큰 나무 밑이 가장 위험하고, 낮은 곳으로 내려가야 해요.' }],
    'fr:fireout': [{ q: '불이 다 꺼진 것처럼 보여요. 어떻게 확인할까요?', opts: [['🪣', '물을 붓고 재를 뒤적여 연기가 안 나는지 봐요'], ['👀', '불꽃이 안 보이면 된 거예요']], why: '재 속의 불씨는 몇 시간 뒤에도 다시 살아날 수 있어요.' }],
    'fr:litter': [{ q: '과일 껍질은 썩으니까 숲에 버려도 될까요?', opts: [['🎒', '아니요, 되가져가요'], ['🍌', '네, 거름이 되니까 괜찮아요']], why: '껍질이 썩는 데 오래 걸리고, 야생 동물이 사람 음식에 길들면 위험해져요.' }],
    'hm:fire': [{ q: '전자레인지에 넣으면 안 되는 것은 무엇일까요?', opts: [['🥄', '쇠숟가락과 은박지'], ['🍚', '전용 그릇에 담은 밥'], ['🥛', '컵에 담은 우유']], why: '쇠붙이는 전자레인지에서 불꽃이 튀어 불이 날 수 있어요.' }],
    'hm:guest': [{ q: '부모님 손님이 오셨는데 부모님은 통화 중이세요. 어떻게 할까요?', opts: [['🙇', '인사드리고 자리를 안내한 뒤 부모님께 알려요'], ['📺', '내 일이 아니니 하던 것을 해요']], why: '손님을 맞이하는 것은 온 식구의 일이에요.' }],
    'hm:night': [{ q: '자기 전 한 시간 동안 하면 좋은 것은 무엇일까요?', opts: [['📖', '불빛을 낮추고 책을 읽거나 내일 준비를 해요'], ['📱', '누워서 영상을 봐요'], ['🍜', '야식을 먹어요']], why: '밝은 화면과 늦은 음식은 깊은 잠을 방해해요.' }],
  };
  Object.keys(ZUP).forEach((k) => ZUP[k].forEach((v) => { if (v.opts && !v.ok) v.ok = v.opts[0]; }));

  // ── 할 일 수첩: 이번 주에 할 일을 스스로 셋까지 고른다. 해내면 별을 받는다(한 주에 한 번씩) ──
  const sumv = (o) => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
  const PLAN = [
    { id: 'req', icon: '💬', name: '주민의 부탁 5가지 들어주기', n: 5, m: (t) => t.reqN },
    { id: 'save', icon: '🐷', name: '저금통에 별 60개 넣기', n: 60, m: (t) => t.stat.eco.saved || 0 },
    { id: 'harvest', icon: '🧺', name: '농작물 20개 거두기', n: 20, m: (t) => sumv(t.stat.harvest) },
    { id: 'earn', icon: '🧾', name: '팔아서 별 100개 벌기', n: 100, m: (t) => (t.stat.earned || 0) + ((t.shop && t.shop.rev) || 0) },
    { id: 'job', icon: '👔', name: '직업 체험 2번 하기', n: 2, m: (t) => sumv(t.stat.jobs) },
    { id: 'col', icon: '📒', name: '도감에 새로 3가지 싣기', n: 3, m: (t) => Object.keys(t.col || {}).length },
    { id: 'solo', icon: '💡', name: '도움 없이 15문제 맞히기', n: 15, m: (t) => Object.values(t.stat.goal || {}).reduce((a, g) => a + (g.ok || 0), 0) },
    { id: 'proj', icon: '🏗️', name: '프로젝트 2단계 해내기', n: 2, m: (t) => sumv(Object.fromEntries(Object.entries((t.gw || {}).proj || {}).map(([k, v]) => [k, v.i || 0]))) },
    { id: 'shop', icon: '🏪', name: '내 가게 3일 열기', n: 3, m: (t) => (t.shop && t.shop.days) || 0 },
    { id: 'give', icon: '🎁', name: '마을에 한 번 기부하기', n: 1, m: (t) => (t.shop && t.shop.gaveN) || 0 },
    { id: 'greet', icon: '👋', name: '주민에게 먼저 인사 10번 하기', n: 10, m: (t) => t.stat.greet || 0 },
    { id: 'hw', icon: '✏️', name: '학교 숙제 3번 해 가기', n: 3, m: (t) => (t.sc && t.sc.hw) || 0 },
    { id: 'wkdays', icon: '💼', name: '일터에서 3일 일하기', n: 3, m: (t) => Object.values(t.wk || {}).reduce((x, r) => x + ((r && r.days) || 0), 0) },
  ];
  const PLAN_STARS = 15, PLAN_ALL = 20, PLAN_MAX = 3;
  function plan() { const g = gw(), k = C.weekKey(); if (g.plan.k !== k) g.plan = { k, picks: [], base: {}, paid: {} }; ['base', 'paid'].forEach((x) => { if (!g.plan[x]) g.plan[x] = {}; }); if (!Array.isArray(g.plan.picks)) g.plan.picks = []; return g.plan; }
  const planOf = (id) => PLAN.find((p) => p.id === id);
  const planNow = (id) => { const p = planOf(id), pl = plan(); return Math.max(0, Math.min(p.n, p.m(C.T()) - (pl.base[id] || 0))); };
  /** 다 해낸 것이 있으면 별을 준다(걸어 다니다가도 알려 준다) */
  function planCheck(quiet) {
    if (!tier()) return 0;
    const pl = plan(), g = gw();
    let got = 0;
    pl.picks.forEach((id) => { if (!pl.paid[id] && planNow(id) >= planOf(id).n) { pl.paid[id] = 1; got += PLAN_STARS; g.planDone = (g.planDone || 0) + 1; } });
    if (pl.picks.length === PLAN_MAX && pl.picks.every((id) => pl.paid[id]) && !pl.paid.all) { pl.paid.all = 1; got += PLAN_ALL; }
    if (got) { C.addCoins(got); C.api.persist(); C.hud(); if (!quiet) { C.sfx('win'); C.api.confetti(24); C.tell(`수첩에 적은 일을 해냈어요! 별 ${got}개를 받았어요.`); } }
    return got;
  }
  function planOpen() {
    const draw = () => {
      planCheck(true);
      const pl = plan(), full = pl.picks.length >= PLAN_MAX;
      const mine = pl.picks.map((id) => { const p = planOf(id), n = planNow(id); return `<div class="gw-goal${pl.paid[id] ? ' done' : ''}"><i>${p.icon}</i><div><b>${p.name}</b><span class="gw-bar"><u style="width:${(n / p.n) * 100}%"></u></span><em>${pl.paid[id] ? `✅ 해냈어요 · ⭐ ${PLAN_STARS}` : `${n} / ${p.n}`}</em></div>${pl.paid[id] || n > 0 ? '' : `<button class="gw-del" data-pdel="${id}" aria-label="빼기">✕</button>`}</div>`; }).join('');
      const rest = PLAN.filter((p) => !pl.picks.includes(p.id)).map((p) => `<button class="gw-pick${full ? ' off' : ''}" data-padd="${p.id}"><i>${p.icon}</i><b>${p.name}</b></button>`).join('');
      C.overlay(`<h2>📒 이번 주 할 일 수첩</h2><p class="vl-sub">이번 주에 해 보고 싶은 일을 스스로 골라요(셋까지). 해내면 하나에 ⭐ ${PLAN_STARS}, 셋을 다 해내면 ⭐ ${PLAN_ALL}을 더 받아요.</p>
        <div class="gw-goals">${mine || '<p class="gw-empty">아직 고른 일이 없어요. 아래에서 골라 봐요.</p>'}</div>
        ${full ? '<p class="vl-sub">셋을 다 골랐어요. 월요일에 새 수첩이 열려요.</p>' : `<h3 class="gw-h3">고를 수 있는 일</h3><div class="gw-picks">${rest}</div>`}`, (e) => {
        const a = e.target.closest('[data-padd]'), d = e.target.closest('[data-pdel]');
        if (a) { if (pl.picks.length >= PLAN_MAX) return C.sfx('nope'); const id = a.dataset.padd; pl.picks.push(id); pl.base[id] = planOf(id).m(C.T()); const g = gw(); g.planN = (g.planN || 0) + 1; C.sfx('good'); C.api.persist(); draw(); C.say(`${planOf(id).name}. 수첩에 적었어요.`); C.refresh(); return; }
        if (d) { const id = d.dataset.pdel; pl.picks = pl.picks.filter((x) => x !== id); delete pl.base[id]; C.sfx('tap'); C.api.persist(); draw(); C.refresh(); }
      });
    };
    draw();
    C.later(300, () => C.say(plan().picks.length ? '이번 주 수첩이에요. 얼마나 했는지 볼까요?' : '이번 주에 해 보고 싶은 일을 스스로 골라요.'));
  }
  const chips = () => { if (!tier()) return ''; const pl = plan(), n = pl.picks.filter((id) => pl.paid[id]).length; return `<button class="vw-chip${pl.picks.length ? '' : ' hot'}" data-wc="gwplan">📒 ${pl.picks.length ? `수첩 <b>${n}/${pl.picks.length}</b>` : '할 일 수첩'}</button>`; };
  function chipTap(k) { if (k === 'gwplan') planOpen(); }

  // ── 프로젝트: 며칠에 걸쳐 계획 → 모으기 → 짓기. 하루에 한 단계씩(내일 이어서 한다) ──
  const PROJECTS = [
    { id: 'festival', name: '마을 축제 준비', icon: '🎪', npc: 'gramp', g: 'manner', art: 'proj_stage', h: 250, at: [2046, 664], made: '축제 무대', plaque: '마을 축제 무대',
      ask: '허허, 올해는 우리 손으로 마을 축제를 열어 보자꾸나. 계획부터 차근차근 세워 주겠니?', done: '축제 무대가 다 됐어요! 마을 사람 모두가 함께 즐길 수 있어요.',
      phases: [
        { name: '계획 세우기', icon: '📝', steps: [O('축제를 준비하는 차례를 정해요.', [['📅', '날짜와 장소를 정해요'], ['🧩', '할 일을 나누어 맡아요'], ['🧺', '재료를 모아요'], ['📢', '마을에 알려요']]), K('left', '축제 예산은 별 {have}개예요. 무대에 {a}개, 먹거리에 {b}개를 쓰기로 했어요. 남는 별은 몇 개일까요?', { unit: '개' }), CH('축제 날 비가 올 수도 있어요. 어떻게 준비할까요?', [['⛱️', '비가 오면 옮길 곳과 천막을 미리 정해요'], ['🤞', '비가 안 오기를 바라기만 해요']], '좋은 계획에는 만약을 위한 준비가 들어 있어요.')] },
        { name: '재료 모으기', icon: '🧺', need: { wheat: 3, berry: 3 }, stars: 30, say: '먹거리 재료와 무대에 쓸 값을 모아요.' },
        { name: '무대 세우기', icon: '🔨', steps: [O('무대를 세우는 차례예요.', [['📐', '자리를 재고 표시해요'], ['🪵', '바닥 판을 깔아요'], ['🏛️', '기둥을 세워요'], ['🎏', '지붕 천과 깃발을 달아요']]), CH('무거운 기둥을 옮겨야 해요. 어떻게 할까요?', [['🤝', '어른과 여럿이 함께 들어요'], ['💪', '혼자 힘껏 들어요']], '무거운 것은 함께 들어야 다치지 않아요.')] },
        { name: '초대하고 열기', icon: '📢', steps: [CH('초대장으로 더 알맞은 것은 무엇일까요?', [['💌', '토요일 낮 2시, 광장 옆 무대에서 마을 축제를 엽니다. 누구나 오세요!'], ['💌', '축제를 합니다. 오세요!']], '초대장에는 언제, 어디서, 무엇을 하는지 꼭 써요.'), CH('축제가 끝난 뒤에는 무엇을 할까요?', [['🧹', '다 함께 치우고, 잘된 점과 고칠 점을 이야기해요'], ['🏃', '그대로 두고 집에 가요']], '마무리와 돌아보기까지가 축제예요.')] }] },
    { id: 'footbridge', name: '동쪽 다리 놓기', icon: '🌉', npc: 'farmer', g: 'math', made: '동쪽 다리', plaque: '동쪽 나무다리',
      ask: '개울 동쪽에도 다리가 있으면 강 건너 밭에 가기가 훨씬 쉬울 거예요. 같이 놓아 볼래요?', done: '동쪽 다리가 놓였어요! 이제 개울을 두 곳에서 건널 수 있어요.',
      phases: [
        { name: '계획 세우기', icon: '📝', steps: [CH('다리는 어디에 놓는 것이 좋을까요?', [['📏', '개울 폭이 좁고 땅이 단단한 곳'], ['🌊', '물살이 가장 센 곳'], ['🌳', '나무가 가장 많은 곳']], '폭이 좁고 땅이 단단해야 튼튼하고 재료도 덜 들어요.'), K('mul', '다리 한 칸에 나무판이 {a}장 들어가요. {b}칸짜리 다리에는 모두 몇 장이 필요할까요?', { unit: '장' }), O('다리를 놓는 차례예요.', [['📐', '길이를 재요'], ['🪨', '양쪽에 받침돌을 놓아요'], ['🪵', '들보를 걸쳐요'], ['🔨', '판을 깔고 난간을 달아요']])] },
        { name: '재료 모으기', icon: '🧺', need: { potato: 3, carrot: 3 }, stars: 40, say: '나무 값을 모으고, 일하는 분들의 새참을 준비해요.' },
        { name: '받침과 들보 놓기', icon: '🪨', steps: [K('div', '받침돌 {a}개를 다리 양쪽과 가운데 {b}곳에 똑같이 나누어 놓아요. 한 곳에 몇 개씩일까요?', { unit: '개' }), CH('들보가 수평인지 어떻게 확인할까요?', [['📏', '수평계를 올려 놓고 확인해요'], ['👀', '눈대중으로만 봐요']], '기울어진 다리는 위험해요. 도구로 정확히 재요.')] },
        { name: '판 깔고 난간 달기', icon: '🔨', steps: [CH('난간은 왜 다는 걸까요?', [['🛡️', '건너는 사람이 떨어지지 않게 하려고'], ['🎨', '보기 좋으라고만']], '난간은 안전을 위한 것이에요.'), CH('다리가 다 되었어요. 처음 건너기 전에 무엇을 할까요?', [['🔍', '어른과 함께 흔들리는 곳이 없는지 살펴봐요'], ['🏃', '모두 한꺼번에 뛰어 건너요']], '쓰기 전에 안전을 확인하는 것이 마지막 단계예요.')] }] },
    { id: 'bookshare', name: '작은 도서관 채우기', icon: '📚', npc: 'owl', g: 'ko', art: 'proj_bookcase', h: 210, at: [1610, 668], made: '작은 도서관', plaque: '책 나눔 책장',
      ask: '부엉! 누구나 책을 빌려 갈 수 있는 작은 도서관을 만들고 싶어요. 책장을 채우는 일을 맡아 줄래요?', done: '작은 도서관이 문을 열었어요! 이제 누구나 책을 빌려 볼 수 있어요.',
      phases: [
        { name: '계획 세우기', icon: '📝', steps: [CH('어떤 책을 모으는 것이 좋을까요?', [['📚', '여러 나이가 볼 수 있게 골고루'], ['🦖', '내가 좋아하는 공룡 책만']], '모두가 쓰는 곳은 여러 사람을 생각해서 채워요.'), O('작은 도서관을 여는 차례예요.', [['📦', '책을 모아요'], ['🗂️', '주제별로 나눠요'], ['🏷️', '이름표를 붙여요'], ['📒', '빌림 장부를 만들어요']]), K('mul', '책장 한 칸에 책이 {a}권씩 들어가요. {b}칸을 채우려면 모두 몇 권이 필요할까요?', { unit: '권' })] },
        { name: '책 값 모으기', icon: '🧺', need: { wheat: 2, apple: 1 }, stars: 40, say: '새 책을 살 값을 모으고, 책을 기증한 이웃에게 드릴 감사 선물을 준비해요.' },
        { name: '책 나누어 꽂기', icon: '🗂️', steps: [CH('"개구리의 한살이" 책은 어느 칸에 꽂을까요?', [['🔬', '과학'], ['📖', '옛이야기'], ['🎵', '음악']], '책의 내용을 보고 주제를 정해요.'), O('가나다 차례로 꽂아요.', [['📕', '가을 소풍'], ['📗', '나의 하루'], ['📘', '달님 안녕'], ['📙', '마음 일기']])] },
        { name: '빌리는 규칙 정하기', icon: '📜', steps: [CH('빌리는 규칙으로 가장 알맞은 것은 무엇일까요?', [['📜', '한 번에 두 권, 일주일 안에 돌려주기, 장부에 적기'], ['🆓', '마음대로 가져가고 안 돌려줘도 되기'], ['🔒', '아무도 못 빌리게 잠가 두기']], '모두가 오래 쓰려면 지킬 수 있는 규칙이 필요해요.'), CH('책을 찢은 사람이 나오면 어떻게 할까요?', [['🩹', '솔직하게 알리고 함께 고쳐요'], ['🙈', '몰래 꽂아 놓아요']], '함께 쓰는 물건은 망가지면 알리고 고쳐요.')] }] },
  ];
  const PHASE_STARS = 10, PROJ_STARS = 50;
  const pj = (id) => { const g = gw(); if (!g.proj[id]) g.proj[id] = { i: 0, d: '' }; return g.proj[id]; };
  const projDone = (id) => { const p = PROJECTS.find((x) => x.id === id), s = (gw().proj || {})[id]; return !!(s && s.i >= p.phases.length); };
  const have = (id) => { const t = C.T(); return (t.bag[id] || 0) + (t.carry[id] || 0); };
  const take = (id, n) => { const t = C.T(); const c = Math.min(n, t.carry[id] || 0); if (c) { t.carry[id] -= c; if (!t.carry[id]) delete t.carry[id]; } const r = n - c; if (r) { t.bag[id] -= r; if (!t.bag[id]) delete t.bag[id]; } };
  function projOpen() {
    const active = PROJECTS.filter((p) => { const s = gw().proj[p.id]; return s && s.i > 0 && s.i < p.phases.length; });
    C.overlay(`<h2>🏗️ 마을 프로젝트</h2><p class="vl-sub">며칠에 걸쳐 마을에 필요한 것을 만들어요. 하루에 한 단계씩, 계획하고 → 모으고 → 지어요.</p>
      <div class="gw-projs">${PROJECTS.map((p) => { const s = pj(p.id), fin = s.i >= p.phases.length, lock = !fin && !s.i && active.length && !active.includes(p); return `<button class="gw-proj${fin ? ' done' : ''}${lock ? ' off' : ''}" data-proj="${p.id}"><i>${p.icon}</i><b>${p.name}</b><span class="gw-steps">${p.phases.map((ph, i) => `<u class="${i < s.i ? 'ok' : i === s.i ? 'now' : ''}">${ph.icon}</u>`).join('')}</span><em>${fin ? '✅ 다 만들었어요' : lock ? '하던 프로젝트를 먼저 끝내요' : s.d === C.today() ? '오늘 몫은 끝! 내일 이어서 해요' : `${s.i + 1}단계 · ${p.phases[s.i].name}`}</em></button>`; }).join('')}</div>`, (e) => {
      const b = e.target.closest('[data-proj]');
      if (!b) return;
      const p = PROJECTS.find((x) => x.id === b.dataset.proj), s = pj(p.id);
      if (s.i >= p.phases.length) { C.sfx('pop'); return C.say(p.done); }
      if (b.classList.contains('off')) { C.sfx('pop'); return C.say('하던 프로젝트를 먼저 끝내요. 한 번에 하나씩 해요.'); }
      if (s.d === C.today()) { C.sfx('pop'); return C.say('오늘 몫은 다 했어요. 큰일은 며칠에 걸쳐 조금씩 해요. 내일 이어서 해요.'); }
      C.sfx('good'); C.closeOverlay(); phaseStart(p);
    });
    C.later(300, () => C.say('며칠에 걸쳐 마을에 필요한 것을 만들어요. 어떤 프로젝트를 할까요?'));
  }
  function phaseStart(p) {
    const s = pj(p.id), ph = p.phases[s.i];
    if (ph.need) return gatherSheet(p);
    C.runSteps({ id: `${p.id}${s.i}`, title: `${p.icon} ${p.name} · ${ph.name}`, g: p.g, npc: p.npc, ask: s.i === 0 ? p.ask : `오늘은 "${ph.name}" 차례예요. 준비됐나요?`, steps: ph.steps, end: () => phaseEnd(p) });
  }
  function gatherSheet(p) {
    const s = pj(p.id), ph = p.phases[s.i], t = C.T();
    const rows = Object.keys(ph.need).map((id) => { const it = C.item(id), n = have(id); return `<div class="gw-need${n >= ph.need[id] ? ' ok' : ''}"><i>${C.ipic(it)}</i><b>${it.name}</b><em>${Math.min(n, ph.need[id])} / ${ph.need[id]}</em></div>`; }).join('');
    const okItems = Object.keys(ph.need).every((id) => have(id) >= ph.need[id]), okStars = C.stars() >= ph.stars;
    C.overlay(`<h2>${p.icon} ${p.name}</h2><p><b>${s.i + 1}단계 · ${ph.name}</b></p><p class="vl-sub">${ph.say}</p><div class="gw-needs">${rows}<div class="gw-need${okStars ? ' ok' : ''}"><i>⭐</i><b>별</b><em>${Math.min(C.stars(), ph.stars)} / ${ph.stars}</em></div></div>
      <p class="vl-sub">${okItems ? '' : '모자란 것은 농장에서 길러서 창고나 바구니에 담아 와요. '}${okStars ? '' : '별은 부탁과 시장에서 모아요.'}</p>
      <button class="big-btn go${okItems && okStars ? '' : ' off'}" data-give>${okItems && okStars ? '모은 것을 내놓기' : '아직 모으는 중이에요'}</button>`, (e) => {
      const b = e.target.closest('[data-give]');
      if (!b) return;
      if (!(okItems && okStars)) { C.sfx('nope'); return C.say('아직 모자라요. 서두르지 않아도 돼요. 다 모이면 다시 와요.'); }
      C.pay(ph.stars, `proj:${p.id}`, (ok) => {
        if (!ok) return C.payFail(b);
        Object.keys(ph.need).forEach((id) => take(id, ph.need[id]));
        t.stat.eco.shared = (t.stat.eco.shared || 0) + 1;
        C.closeOverlay(); phaseEnd(p, true);
      });
    });
    C.later(300, () => C.say(ph.say));
  }
  function phaseEnd(p, sheet) {
    const s = pj(p.id), ph = p.phases[s.i], t = C.T();
    s.i++; s.d = C.today();
    const fin = s.i >= p.phases.length, got = PHASE_STARS + (fin ? PROJ_STARS : 0);
    C.addCoins(got);
    if (fin) { t.helped[p.npc] = (t.helped[p.npc] || 0) + 1; }
    C.api.persist();
    C.sfx(fin ? 'fanfare' : 'win'); C.api.confetti(fin ? 50 : 24);
    const html = `<span class="vl-npc">${C.npic(p.npc)}</span><b class="vl-who">${C.NPCS[p.npc].name}</b><p>${fin ? p.done : `"${ph.name}"${C.batchim(ph.name) ? '을' : '를'} 마쳤어요! 큰일은 이렇게 하루에 한 단계씩 해요.`}</p>
      <p class="vl-prize">⭐ 별 ${got}개를 받았어요!</p>${fin ? `<p class="vl-sub">마을에 가면 ${p.made}${C.batchim(p.made) ? '이' : '가'} 서 있어요.</p>` : `<p class="vl-sub">다음은 ${s.i + 1}단계 · ${p.phases[s.i].name}. 내일 이어서 해요.</p>`}`;
    if (sheet) { C.overlay(`${html}<button class="big-btn go" data-x>좋아요!</button>`); C.refresh(); } else { C.body().innerHTML = `<div class="vl-talk">${html}<button class="big-btn go" data-vgo="home">마을로 돌아가요 ▶</button></div>`; C.hud(); }
    C.later(300, () => C.say(fin ? p.done : '오늘 몫을 해냈어요. 내일 이어서 해요.'));
    planCheck(true);
    if (fin) C.checkLevel();
  }
  /** 마을에 세울 것: 프로젝트 게시판(초등 나이대) · 다 만든 것(이름표가 붙는다) */
  function ents(area) {
    if (area !== 'village') return [];
    const out = [], name = C.api.name ? C.api.name() : '';
    if (tier()) { const hot = PROJECTS.some((p) => { const s = gw().proj[p.id]; return !(s && s.i >= p.phases.length) && (!s || s.d !== C.today()); }); out.push(C.art('prop_board', 2292, 866, 150, { id: 'gwboard', name: '마을 프로젝트', nameBg: 'rgba(226,240,214,.95)', col: { box: [100, 26] }, label: '🏗️ 마을 프로젝트 보기', badge: hot ? '🏗️' : null, act: () => { C.sfx('good'); projOpen(); } })); }
    PROJECTS.forEach((p) => {
      if (!p.at || !projDone(p.id)) return;
      const e = C.art(p.art, p.at[0], p.at[1], p.h, { id: `gw_${p.id}`, name: `${p.plaque}${name ? ` · ${name}` : ''}`, nameBg: 'rgba(255,244,214,.95)', emoji: p.icon, label: `${p.icon} ${p.made} 보기`, act: () => { C.sfx('magic'); C.W().cheer(1); C.tell(`${p.made}${C.batchim(p.made) ? '이에요' : '예요'}. 친구가 계획하고, 모으고, 지어서 만들었어요.`); } });
      e.col = { box: [Math.round(e.w * 0.7), Math.round(e.h * 0.2)] };
      out.push(e);
    });
    return out;
  }
  /** 동쪽 다리를 놓았으면 개울 동쪽을 건널 수 있게 땅을 고친다 */
  function patchArea(id, a) {
    if (id !== 'village' || !projDone('footbridge')) return a;
    a.rev = `${a.rev}f`;
    a.blocks = a.blocks.filter((b) => !(b[2] > 2816 && b[0] < 2984));
    a.deco = a.deco.filter((e) => e.glow || !(Math.abs(e.x - 2900) < 120 && e.y > 1590 && e.y < 2340));
    a.ground.bridges = a.ground.bridges.concat([{ x: 2835, y: 1808, w: 130, h: 218, broken: false }]);
    a.ground.paths = a.ground.paths.concat([{ pts: [[2900, 1570], [2900, 1826]], w: 92 }, { pts: [[2900, 2010], [2900, 2316]], w: 92 }]);
    return a;
  }
  const sig = () => (C ? `${tier()}${PROJECTS.map((p) => (projDone(p.id) ? 1 : 0)).join('')}` : '');

  // ── 보호자 기록 ────────────────────────────────────────────
  const KIND_NAME = { mul: '곱셈', mulbig: '두 자리 곱셈', div: '나눗셈', change: '거스름돈', time: '시간', left: '남은 돈', sum3: '원가 더하기', profit: '이익', frac: '분수', pct: '할인(%)', pctof: '비율(%)', margin: '이익률', interest: '이자', avg: '평균', graphmax: '그래프 읽기', graphdiff: '그래프 견주기', graphsum: '그래프 더하기', unit: '단가 견주기', share: '배당 나누기', ratio: '비율 섞기', total: '판 값 셈', cropProfit: '농사 이익' };
  function parentHtml() {
    const g = gw(), tr = tier(), a = g.lv[tr] || [0, 0], all = a[0] + a[1], pct = all ? Math.round((a[0] / all) * 100) : 0, pl = plan();
    const kinds = Object.keys(g.kind).map((k) => { const v = g.kind[k], n = v[0] + v[1]; return `<tr><th>${KIND_NAME[k] || k}</th><td>${n}</td><td>${v[0]}</td><td>${v[1]}</td><td>${n ? `${Math.round((v[0] / n) * 100)}%` : '–'}</td></tr>`; }).join('');
    const solo = Object.keys(g.kind).filter((k) => { const v = g.kind[k]; return v[0] + v[1] >= 3 && v[0] / (v[0] + v[1]) >= 0.8; }).map((k) => KIND_NAME[k] || k);
    const advice = all < 20 ? '아직 기록이 적습니다. 스무 단계쯤 해 보면 알맞은 나이대인지 가늠할 수 있습니다.' : pct >= 90 && tr < 2 ? '스스로 맞히는 비율이 높습니다. 한 단계 위 나이대로 올려 보셔도 좋습니다.' : pct < 50 ? '도움을 받는 단계가 많습니다. 한 단계 아래 나이대가 더 즐거울 수 있습니다.' : '지금 나이대가 알맞아 보입니다.';
    const projs = PROJECTS.map((p) => { const s = g.proj[p.id]; return `${p.icon} ${p.name} ${s && s.i >= p.phases.length ? '완성' : `${(s && s.i) || 0}/${p.phases.length}단계`}`; }).join(' · ');
    return `<section><h3>나이대와 해내는 수준</h3><dl class="vp-facts"><div><dt>지금 나이대</dt><dd>${D.AGES[band()]} · ${TIER_NAME[tr]}</dd></div><div><dt>이 나이대 단계를 스스로 맞힘</dt><dd>${all ? `${pct}% (${a[0]}/${all})` : '기록 없음'}</dd></div><div><dt>도움 없이 해내는 셈</dt><dd>${solo.join(', ') || '아직 없음'}</dd></div><div><dt>이번 주 수첩</dt><dd>${pl.picks.length ? pl.picks.map((id) => `${planOf(id).name}${pl.paid[id] ? ' ✅' : ` ${planNow(id)}/${planOf(id).n}`}`).join(' · ') : tr ? '아직 고르지 않음' : '8세부터 열립니다'}</dd></div><div><dt>수첩에 적은 일 · 해낸 일</dt><dd>${g.planN || 0}가지 · ${g.planDone || 0}가지</dd></div><div><dt>프로젝트</dt><dd>${projs}</dd></div></dl>
      ${kinds ? `<table class="vp-table"><thead><tr><th>셈 종류</th><th>푼 수</th><th>한 번에</th><th>도움 받고</th><th>스스로</th></tr></thead><tbody>${kinds}</tbody></table>` : ''}
      <p class="vp-note">${advice} 나이대는 위의 '아이 나이'에서 바꿉니다. 8~9세는 문장·안내문 읽기, 곱셈·나눗셈·거스름돈·시간, 원가·이익·예산을, 10~12세는 기사 짜임·사실과 의견, 분수·비율·그래프, 이자·세금·주식과 배당의 뜻(설명만, 사고파는 놀이 없음), 온라인 예절·속임수 가려내기를 다룹니다. 답은 모두 고르기·차례 맞추기이며 글자를 직접 쓰지 않습니다.</p></section>`;
  }
  /** 성우가 읽을 글(바뀌지 않는 글만) */
  function lines() {
    const out = [];
    const st = (s) => { if (!s) return; out.push(s.ask, s.why); (s.cards || []).forEach((c) => out.push(c[1])); };
    [JOB_UP, STORY_UP].forEach((m) => Object.values(m).forEach((asks) => asks.forEach((v) => v.forEach(st))));
    Object.values(ZUP).forEach((vs) => vs.forEach((v) => { out.push(v.q, v.why); }));
    PROJECTS.forEach((p) => { out.push(p.ask, p.done); p.phases.forEach((ph) => { out.push(ph.say); (ph.steps || []).forEach(st); }); });
    PLAN.forEach((p) => out.push(`${p.name}. 수첩에 적었어요.`));
    out.push('이번 주 수첩이에요. 얼마나 했는지 볼까요?', '이번 주에 해 보고 싶은 일을 스스로 골라요.', '하던 프로젝트를 먼저 끝내요. 한 번에 하나씩 해요.', '오늘 몫은 다 했어요. 큰일은 며칠에 걸쳐 조금씩 해요. 내일 이어서 해요.', '며칠에 걸쳐 마을에 필요한 것을 만들어요. 어떤 프로젝트를 할까요?', '아직 모자라요. 서두르지 않아도 돼요. 다 모이면 다시 와요.', '오늘 몫을 해냈어요. 내일 이어서 해요.');
    return out.filter((s) => s && typeof s === 'string' && !/\{\w+\}/.test(s));
  }
  function init(ctx) { C = ctx; }

  window.Grow = { init, tier, band, step, z, pickUp, gen, drawPick, readHtml, mark, chips, chipTap, planOpen, planCheck, projOpen, ents, patchArea, sig, parentHtml, lines, CALC, PLAN, PROJECTS, JOB_UP, STORY_UP, ZUP, TIER_NAME, cho,
    _gw: () => gw(), _plan: () => plan(), _phase: (id) => phaseStart(PROJECTS.find((p) => p.id === id)) };
})();
