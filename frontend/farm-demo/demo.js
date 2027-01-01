/* 시험판 전용(운영 게임에는 들어가지 않는다): 단짝이 있는 아이로 바로 시작하고, 하룻밤을 기다리지 않고 넘겨 본다 */
(function () {
  'use strict';
  const D = 86400000, now = Date.now(), K = 'gd-demo';
  const f0 = window.fetch.bind(window); window.fetch = (u, o) => (/(^|\/)api\//.test(String(u && u.url || u)) ? Promise.reject(new TypeError('demo')) : f0(u, o)); // 시험판은 서버(로그인 · 방문 기록)에 아무것도 보내지 않는다
  try { Object.defineProperty(navigator, 'sendBeacon', { value: () => true }); } catch (e) { /* 괜찮다 */ }
  const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const base = (baby) => ({ hero: { mode: 'make', name: '하늘', skin: 0, hair: 2, hairColor: 0, outfit: 0, hat: 0 }, stars: 60,
    pet: { kind: baby ? 'byeol' : 'choco', name: baby ? '별이' : '초코', born: now - (baby ? 2.5 : 6) * D, crack: 3, stage: 1, stageAt: now - (baby ? 2 : 5) * D, walked: baby ? 0 : now - D, care: 10, st: { food: 60, fun: 80, clean: 80, rest: 90 }, last: now, seen: now, poop: 0, poopAt: now, found: 0, findAt: now, ev: null, evAt: now, evN: 0, asleep: 0, gifts: 0, meals: 3 } });
  function fresh(baby) { try { Object.keys(localStorage).filter((k) => k.startsWith('hero-')).forEach((k) => localStorage.removeItem(k)); localStorage.setItem('hero-adventure-v1', JSON.stringify(base(baby))); localStorage.setItem('hero-adventure-fold', '1'); localStorage.setItem(K, baby ? 'baby' : 'kid'); } catch (e) { /* 저장을 못 하는 창 */ } }
  if (!read(K)) fresh(false);
  const isBaby = read(K) === 'baby';
  window.addEventListener('load', () => {
    const st = document.createElement('style');
    st.textContent = '#gdDemo{position:fixed;right:8px;top:50%;transform:translateY(-50%);z-index:9999;display:flex;flex-direction:column;gap:6px;align-items:flex-end;font-family:inherit}#gdDemo button{min-height:40px;padding:0 12px;border:2px solid #fff;border-radius:14px;background:#5b3fa8;color:#fff;font:inherit;font-size:15px;box-shadow:0 3px 0 rgba(0,0,0,.25);cursor:pointer}#gdDemo.off button:not(:first-child){display:none}#gdDemo.hide{display:none}';
    document.head.appendChild(st);
    const box = document.createElement('div'); box.id = 'gdDemo'; box.className = 'off';
    const add = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.addEventListener('click', f); box.appendChild(b); return b; };
    add('🧪 시험 단추', () => box.classList.toggle('off'));
    const G = (f) => () => { if (window.Garden && window.Village) { box.classList.add('off'); f(window.Garden); } };
    add('⏩ 하룻밤 지난 셈 치기', G((g) => g._next()));
    add('🌼 3시간 지난 셈 치기', G((g) => g._min(180)));
    add(isBaby ? '🐵 걷는 단짝으로 처음부터' : '🦄 아기 단짝으로 처음부터', () => { fresh(!isBaby); location.reload(); });
    add('🔄 처음부터 다시', () => { fresh(isBaby); location.reload(); });
    document.body.appendChild(box);
    setInterval(() => box.classList.toggle('hide', !!document.querySelector('#town .teeth, #town .vl-over') || !!(window.Buddy && window.Buddy.busy)), 300); // 놀이 중에는 비켜 준다
    const go = () => { if (window.Village && document.querySelector('#btnPlay')) { window.Village.open(); } };
    const start = document.createElement('div');
    start.style.cssText = 'position:fixed;inset:0;z-index:10000;display:grid;place-items:center;align-content:center;gap:14px;padding:20px;text-align:center;background:#8fce63;color:#23411a;font:20px/1.4 inherit';
    start.innerHTML = '<b style="font-size:28px;font-weight:400">단짝이랑 나의 토마토밭 시험판</b><span>마을에서 가만히 몇 초 기다리면 단짝이 먼저 말을 걸어요.</span>';
    const b = document.createElement('button'); b.className = 'big-btn go'; b.id = 'gdStart'; b.textContent = '▶ 시작하기'; b.addEventListener('click', () => { start.remove(); go(); }); start.appendChild(b);
    document.body.appendChild(start);
  });
})();
