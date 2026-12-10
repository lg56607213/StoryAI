import { useEffect, useState } from 'react'
import { apiUrl, createReview, getReviews, loginUrl } from './api'
import type { Me, Review } from './api'
import LegalModal, { COMPANY, type LegalDoc } from './Legal'

/** 한글·영어·수학 게임(히어로 탐험대). 별도 Cloudflare Worker 로 운영. */
const GAME_URL = 'https://game.todayhero.co.kr'

/**
 * "히어로 친구들" — 투데이히어로 고유 마스코트.
 * 주제에 맞는 친구가 아이의 단짝으로 동화 내내 함께 등장한다(백엔드 Mascot 과 동일 구성).
 */
const HERO_FRIENDS = [
  {
    code: 'byeol',
    name: '별이',
    species: '유니콘',
    desc: '다정한 길잡이. 아이가 망설일 때 용기를 북돋아 줘요.',
    themes: '공주 · 왕자 · 우주',
  },
  {
    code: 'buri',
    name: '부리',
    species: '아기 드래곤',
    desc: '겁은 조금 많지만, 결정적인 순간에 가장 용감해져요.',
    themes: '용사 · 모험 · 공룡',
  },
  {
    code: 'kkamnyang',
    name: '부기',
    species: '아기 부엉이',
    desc: '아는 게 많은 조언자. 수수께끼로 길을 알려줘요.',
    themes: '숲속 · 동물친구',
  },
  {
    code: 'pado',
    name: '파도',
    species: '아기 돌고래',
    desc: '명랑하게 앞장서서 길을 안내해 줘요.',
    themes: '바닷속 · 해적',
  },
  {
    code: 'choco',
    name: '초코',
    species: '아기 원숭이',
    desc: '장난기 많은 단짝. 숨은 길과 먹을 것을 잘 찾아요.',
    themes: '정글 · 모험',
  },
]

/**
 * 상용 홈페이지(랜딩). 서비스 두 개를 소개한다: 1) 동화책 만들기, 2) 게임으로 배우는 한글·영어·수학.
 * onStart: "아이책 만들기" CTA → 로그인/생성 흐름으로 이동. 게임은 GAME_URL 로 연결.
 */
export default function Landing({
  me,
  onStart,
  onLogout,
  onAdmin,
  onMyPage,
}: {
  me: Me | null
  onStart: () => void
  onLogout: () => void
  onAdmin?: () => void
  onMyPage?: () => void
}) {
  const [legal, setLegal] = useState<LegalDoc | null>(null)
  return (
    <div className="landing">
      {/* 상단 바 */}
      <div className="lp-nav">
        <a className="lp-logo" href="/" aria-label="TodayHero 홈">
          <img className="lp-logo-rainbow" src="/brand/rainbow.svg" alt="" aria-hidden="true" />
          <span className="lp-brand">TodayHero</span>
        </a>
        <nav className="lp-nav-links">
          <a href="#book">동화책</a>
          <a href="#game">한글·영어·수학 게임</a>
          <a href="/game">게임 자세히</a>
        </nav>
        <span className="lp-nav-spacer" />
        {me?.authenticated ? (
          <>
            {onAdmin && (
              <button className="btn ghost small" onClick={onAdmin}>📊 관리자</button>
            )}
            {onMyPage && (
              <button className="btn ghost small" onClick={onMyPage}>내 동화책</button>
            )}
            <span className="muted small lp-nav-name">{me.name ?? '회원'}님</span>
            <button className="btn ghost small" onClick={onLogout}>로그아웃</button>
          </>
        ) : null}
        <button className="btn primary small" onClick={onStart}>아이책 만들기</button>
      </div>

      {/* 첫 화면: 두 가지 서비스 */}
      <section className="lp-hub">
        <div className="lp-hub-copy">
          <h1>우리 아이가 주인공이 되는 곳</h1>
          <p className="lp-lead">사진 한 장으로 만드는 동화책, 놀면서 익히는 한글·영어·수학 게임. 어느 쪽이든 주인공은 우리 아이예요.</p>
        </div>
        <div className="lp-hub-cards">
          <article className="lp-hub-card book">
            <a href="#book" className="lp-hub-img" aria-label="동화책 만들기 소개 보기">
              <img src="/hero-book.jpg" alt="아이가 주인공인 하드커버 동화책" />
            </a>
            <div className="lp-hub-body">
              <span className="lp-hub-num">1</span>
              <h2>동화책 만들기</h2>
              <p>아이를 닮은 캐릭터가 모든 페이지에 나오는 동화책. PDF, 읽어주는 영상, 실물 하드커버로 받아요.</p>
              <div className="lp-hub-actions">
                <button className="btn primary" onClick={onStart}>아이책 만들기</button>
                <a className="lp-more" href="#book">자세히 보기</a>
              </div>
            </div>
          </article>
          <article className="lp-hub-card game">
            <a href="#game" className="lp-hub-img" aria-label="한글·영어·수학 게임 소개 보기">
              <img src="/game/story.webp" alt="게임 속 주인공이 단짝 유니콘과 함께 토끼를 구한 장면" />
            </a>
            <div className="lp-hub-body">
              <span className="lp-hub-num">2</span>
              <h2>게임으로 배우는 한글·영어·수학</h2>
              <p>주인공이 되어 숲과 바다, 공룡 나라를 모험하며 이야기 속에서 낱말을 따라 쓰고 수를 세요.</p>
              <div className="lp-hub-actions">
                <a className="btn primary" href={GAME_URL} target="_blank" rel="noopener">게임 하러 가기</a>
                <a className="lp-more" href="#game">자세히 보기</a>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* ===== 1. 동화책 만들기 ===== */}
      <header className="lp-band" id="book">
        <span className="lp-band-num">1</span>
        <div>
          <h2>우리 아이 동화책</h2>
          <p>아이 사진 한 장이면, 우리 아이가 주인공인 동화책이 완성돼요.</p>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-hero-copy">
          <h2 className="lp-hero-title">세상에 하나뿐인<br />우리 아이 동화책</h2>
          <p className="lp-lead">
            AI가 우리 아이를 닮은 캐릭터로 정성스러운 동화책을 만들어드려요.
            <b> 실물 하드커버</b>로 소장하고, 선물하세요.
          </p>
          <div className="lp-hero-cta">
            <button className="btn primary lp-cta" onClick={onStart}>아이책 만들기 →</button>
            <span className="muted small">미리보기 무료 · 마음에 들 때만 주문</span>
          </div>
        </div>
        <div className="lp-hero-img">
          <img src="/book-open.jpg" alt="펼친 동화책 내지" />
        </div>
      </section>

      {/* 실물 하드커버 */}
      <section className="lp-section lp-hardcover">
        <div className="lp-section-head">
          <p className="lp-eyebrow">진짜 손에 잡히는</p>
          <h2>실물 하드커버 책으로 받아보세요</h2>
          <p className="muted">화면 속 파일이 아니라, 튼튼한 양장 하드커버로 제작해 배송해드려요. 아이가 몇 번이고 펼쳐보는 진짜 책이 됩니다.</p>
        </div>
        <div className="lp-hardcover-imgs">
          <figure className="lp-hc-cover">
            <img src="/hero-book.jpg" alt="하드커버 표지" />
            <figcaption>양장 하드커버 표지</figcaption>
          </figure>
          <figure className="lp-hc-open">
            <img src="/book-open.jpg" alt="펼친 내지 — 실제 인쇄 예시" />
            <figcaption>펼치면 이렇게 — 실제 받아보는 페이지 그대로예요</figcaption>
          </figure>
        </div>
        <div className="lp-badges">
          <div className="lp-badge"><b>양장 하드커버</b><span>튼튼하고 고급스러운 제본</span></div>
          <div className="lp-badge"><b>가로 대형 판형</b><span>그림이 시원하게 꽉 차게</span></div>
          <div className="lp-badge"><b>안전한 인쇄</b><span>아이가 봐도 안심되는 마감</span></div>
        </div>
      </section>

      {/* 이렇게 만들어져요 */}
      <section className="lp-section">
        <div className="lp-section-head">
          <p className="lp-eyebrow">3단계면 끝</p>
          <h2>이렇게 만들어져요</h2>
        </div>
        <div className="lp-steps">
          <div className="lp-step"><span className="lp-step-n">1</span><b>사진 올리기</b><p>우리 아이 사진을 올려요. 형제·친구도 함께 넣을 수 있어요.</p></div>
          <div className="lp-step"><span className="lp-step-n">2</span><b>주제·스타일 고르기</b><p>공주·용사·바다 등 주제와 그림체, 아이 연령을 선택해요.</p></div>
          <div className="lp-step"><span className="lp-step-n">3</span><b>미리보기 후 완성</b><p>앞부분을 미리 보고, 마음에 들면 전체를 완성해 받아요.</p></div>
        </div>
      </section>

      {/* 왜 TodayHero */}
      <section className="lp-section lp-why">
        <div className="lp-section-head">
          <p className="lp-eyebrow">왜 TodayHero</p>
          <h2>여기서만 되는 것들</h2>
        </div>
        <div className="lp-feature-grid">
          <div className="lp-feature"><h3>우리 아이 얼굴 그대로</h3><p>사진 속 아이를 닮은 캐릭터가 모든 페이지에 일관되게 등장해요.</p></div>
          <div className="lp-feature"><h3>실물 하드커버</h3><p>파일뿐 아니라 진짜 양장 책으로 제작·배송.</p></div>
          <div className="lp-feature"><h3>연령별 맞춤 글</h3><p>3~10세, 나이에 맞춰 문장 길이와 의성어까지 조절.</p></div>
          <div className="lp-feature"><h3>헌정 가족사진</h3><p>첫 장에 부모님의 메시지와 가족사진을 그대로 담아요.</p></div>
          <div className="lp-feature"><h3>우리 아이 이름으로</h3><p>표지와 이야기에 아이 이름이 들어가 더 특별해요.</p></div>
          <div className="lp-feature"><h3>안 닮으면 다시</h3><p>미리보기로 먼저 확인, 마음에 안 들면 다시 만들어드려요.</p></div>
        </div>
      </section>

      {/* 갤러리 — 실제 아이가 주인공이 된 예시 */}
      <section className="lp-section">
        <div className="lp-section-head">
          <p className="lp-eyebrow">작품 갤러리</p>
          <h2>이런 그림이 나와요</h2>
          <p className="muted">실제 아이 사진으로 만든 예시예요. 우리 아이가 동화의 주인공이 됩니다.</p>
        </div>
        <div className="lp-gallery-ba">
          <figure className="lp-ba-item">
            <img src="/example-girl.jpg" alt="공주가 된 우리 아이 — 실제 사진에서 변형" />
            <figcaption>공주가 된 우리 아이</figcaption>
          </figure>
          <figure className="lp-ba-item">
            <img src="/example-boy.jpg" alt="용사가 된 우리 아이 — 실제 사진에서 변형" />
            <figcaption>용사가 된 우리 아이</figcaption>
          </figure>
        </div>
      </section>

      {/* 후기 */}
      {/* 히어로 친구들 — 투데이히어로 고유 마스코트 */}
      <section className="lp-section lp-friends">
        <div className="lp-section-head">
          <p className="lp-eyebrow">히어로 친구들</p>
          <h2>우리 아이의 단짝이 되어줄 친구들</h2>
        </div>
        <p className="muted small center lp-friends-sub">
          주제에 맞는 친구가 <b>이야기 내내 아이 곁에서</b> 함께해요. 읽어주는 영상에서는 친구마다 목소리도 달라요.
        </p>
        <div className="lp-friend-grid">
          {HERO_FRIENDS.map((f) => (
            <figure className="lp-friend" key={f.code}>
              <img src={`/mascots/${f.code}.jpg`} alt={`${f.name} — ${f.species}`} loading="lazy" />
              <figcaption>
                <b className="lp-friend-name">{f.name}</b>
                <span className="lp-friend-species">{f.species}</span>
                <p>{f.desc}</p>
                <span className="lp-friend-themes">{f.themes}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <ReviewsSection me={me} />

      {/* 상품·가격 */}
      <section className="lp-section lp-pricing">
        <div className="lp-section-head">
          <p className="lp-eyebrow">상품 · 가격</p>
          <h2>원하는 방식으로</h2>
        </div>
        <div className="lp-price-grid">
          <div className="lp-price">
            <h3>PDF 소장</h3>
            <div className="lp-price-num">9,900원~</div>
            <ul>
              <li>24페이지 9,900원</li>
              <li>36페이지 13,200원</li>
              <li>이메일로 바로 발송 · 미리보기 무료</li>
            </ul>
            <button className="btn ghost" onClick={onStart}>만들기</button>
          </div>
          <div className="lp-price featured">
            <div className="lp-price-tag">추천</div>
            <h3>PDF + 읽어주는 영상</h3>
            <div className="lp-price-num">15,400원~</div>
            <ul>
              <li>24페이지 15,400원</li>
              <li>36페이지 20,900원</li>
              <li>인물마다 목소리가 다른 <b>낭독 영상</b></li>
              <li>PDF 파일도 함께 제공</li>
            </ul>
            <button className="btn primary" onClick={onStart}>만들기</button>
          </div>
          <div className="lp-price">
            <h3>실물책 (PDF+영상 포함)</h3>
            <div className="lp-price-num">48,400원~</div>
            <ul>
              <li>24페이지 48,400원</li>
              <li>36페이지 53,900원</li>
              <li>양장 하드커버 실물 배송</li>
              <li><b>PDF·영상도 함께 제공</b></li>
            </ul>
            <button className="btn ghost" onClick={onStart}>만들기</button>
          </div>
        </div>
        <p className="muted small center">* 만들 때 <b>영어도 함께</b>를 고르면 왼쪽은 한글, 오른쪽은 영어인 책이 돼요(쪽수 2배).</p>
        <p className="muted small center">* 표시된 금액은 모두 <b>VAT 포함가</b>예요. 미리보기 이후 결제 단계에서 확인됩니다.</p>
      </section>

      <GameSection />

      {/* FAQ */}
      <section className="lp-section">
        <div className="lp-section-head">
          <p className="lp-eyebrow">자주 묻는 질문</p>
          <h2>궁금해요</h2>
        </div>
        <div className="lp-faq">
          <details><summary>사진은 몇 장 필요한가요?</summary><p>정면 얼굴이 잘 보이는 사진 1장이면 돼요. 여러 장이면 더 정확하게 표현됩니다.</p></details>
          <details><summary>우리 아이랑 안 닮으면요?</summary><p>완성 전 미리보기로 먼저 확인하실 수 있어요. 마음에 들지 않으면 다시 만들어드립니다.</p></details>
          <details><summary>영어로도 만들 수 있나요?</summary><p>네. 만들 때 "영어도 함께"를 고르면 펼친 면의 왼쪽은 한글, 오른쪽은 같은 그림의 영어가 돼요. 쪽수는 2배예요(24페이지 → 48쪽). 읽어주는 영상은 한국어로만 읽거나, 한국어와 영어 둘 다로 읽게 고를 수 있어요. 고르지 않으면 한글 책으로 만들어요.</p></details>
          <details><summary>하드커버 배송은 얼마나 걸려요?</summary><p>주문 확정 후 제작·배송됩니다(예상 약 7~10일). 정확한 일정은 주문 시 안내드려요.</p></details>
          <details><summary>형제·자매도 함께 넣을 수 있나요?</summary><p>네, 여러 명을 주인공·친구로 함께 등장시킬 수 있어요.</p></details>
          <details><summary>사진은 안전하게 관리되나요?</summary><p>동화 제작 목적으로만 사용하며 안전하게 관리합니다. 개인정보처리방침을 따릅니다.</p></details>
          <details><summary>게임은 어떤 기기에서 하나요?</summary><p>태블릿이나 휴대폰 브라우저에서 화면을 가로로 놓고 해요. 앱을 따로 깔 필요가 없어요. 손가락으로 글자를 쓰는 놀이라 화면이 큰 태블릿을 추천해요.</p></details>
          <details><summary>글자를 전혀 모르는 아이도 할 수 있나요?</summary><p>네. 기초 공부에서 자음, 모음, 알파벳을 한 획씩 따라 쓰고, 가갸거겨와 쉬운 낱말, 받침 있는 낱말로 넘어가요. 다 쓰면 소리 내어 읽어 주고 별을 하나씩 받아요.</p></details>
          <details><summary>게임은 무료인가요?</summary><p>지금은 기초 공부와 모든 모험이 무료예요. 아이 사진으로 만드는 캐릭터도 1명까지 무료예요. 이용권은 준비 중이에요.</p></details>
          <details><summary>동화책 계정으로 게임도 할 수 있나요?</summary><p>지금은 게임 회원가입을 따로 해요. 게임 화면에서 아이디와 비밀번호로 가입하면 바로 시작할 수 있어요.</p></details>
        </div>
      </section>

      {/* 최종 CTA */}
      <section className="lp-final">
        <h2>지금, 우리 아이를 주인공으로</h2>
        <p className="muted">동화책 미리보기도, 게임의 모든 모험도 지금은 무료예요.</p>
        <div className="lp-final-cta">
          <button className="btn primary lp-cta" onClick={onStart}>아이책 만들기 →</button>
          <a className="btn ghost lp-cta" href={GAME_URL} target="_blank" rel="noopener">게임 하러 가기 →</a>
        </div>
      </section>

      {/* 푸터 */}
      <footer className="lp-footer">
        <div className="lp-footer-brand lp-logo">
          <img className="lp-logo-rainbow" src="/brand/rainbow.svg" alt="" aria-hidden="true" />
          <span className="lp-brand">TodayHero</span>
        </div>
        <div className="lp-footer-links">
          <a href="#" onClick={(e) => { e.preventDefault(); setLegal('terms') }}>이용약관</a>
          <a href="#" onClick={(e) => { e.preventDefault(); setLegal('privacy') }}>개인정보처리방침</a>
        </div>
        <div className="lp-footer-biz muted small">
          <p>{COMPANY.name} | 대표 {COMPANY.ceo} | 사업자등록번호 {COMPANY.bizNo}</p>
          <p>사업장 소재지 : {COMPANY.addr}</p>
          <p>고객센터 : {COMPANY.tel} | 문의 : {COMPANY.email}</p>
          <p>운영시간 : 09:00 ~ 17:00 (월 ~ 금)</p>
        </div>
      </footer>

      {legal && <LegalModal doc={legal} onClose={() => setLegal(null)} />}
    </div>
  )
}

/** 게임에서 하는 놀이. 그림은 실제 게임 화면(public/game). */
const GAME_TILES = [
  { cls: 'hangul', img: '/game/write_h1.webp', title: '한글 따라 쓰기', text: '이야기에 필요한 낱말을 한 글자씩 따라 써요. 가방, 약, 밴드를 써야 다음 장면이 열려요.' },
  { cls: 'english', img: '/game/write_en.webp', title: '영어 이야기', text: '호랑이의 생일 케이크를 만들며 egg, milk, cake 를 알파벳 하나씩 쓰고, 소리와 뜻을 함께 들어요.' },
  { cls: 'math', img: '/game/math.webp', title: '수학 탐험', text: '다람쥐의 도토리로 덧셈, 아기 고래의 간식으로 뺄셈, 바나나 잔치로 곱셈, 별 사탕 나누기로 나눗셈. 하나씩 골라서 해요.' },
  { cls: 'story', img: '/game/story.webp', title: '이야기 모험', text: '1화 “토끼를 구해라!”부터 5화까지. 단짝과 함께 다친 토끼를 구하고, 아기 용과 꼬마 문어, 하늘에서 떨어진 아기 별을 도와요.' },
  { cls: 'pet', img: '/game/pet.webp', title: '단짝 키우기', text: '알에서 깨운 단짝에게 이름을 지어 주고 4단계로 키워요. 키운 단짝은 모험에도 따라와요.' },
  { cls: 'history', img: '/game/history.webp', title: '역사 탐험', text: '포탈을 타고 고조선의 고인돌 마을로 가요. 족장님께 인사하고, 아픈 아이에게 약초로 약을 지어 줘요. 신라 첨성대, 고려청자, 세종대왕의 한글, 광복의 날까지 여섯 시대를 만나요.' },
  { cls: 'travel', img: '/game/travel.webp', title: '세계 여행', text: '지도 위로 비행기가 대한민국에서 날아가요. 중국 만리장성과 만두, 일본 후지산과 초밥, 프랑스 에펠탑과 바게트까지. 여섯 나라의 볼거리와 먹거리를 한글로 써요.' },
  { cls: 'hero', img: '/game/hero.webp', title: '아이를 닮은 주인공', text: '사진 한 장으로 우리 아이를 닮은 캐릭터를 그려 줘요.' },
  { cls: 'world', img: '/game/world_sea.webp', title: '걷고 뛰는 모험 세계', text: '숲, 바닷속, 공룡 나라, 정글, 별이 뜬 언덕까지. 직접 걸어가 친구를 만나면 이야기가 이어져요.' },
]

/** 타일로 보여 주지 않은 나머지 기능. */
const GAME_EXTRAS = [
  { title: '옷장', text: '모은 별로 소방관, 공룡, 한복, 우주복 등 옷 10벌을 사서 갈아입어요.' },
  { title: '스티커 도감', text: '쓴 낱말이 스티커로 모이고, 몬스터가 떨어뜨린 글자 조각도 모아요.' },
  { title: '히어로 마을', text: '걸어 다니는 마을에서 농사·낚시·직업 체험·마을 회의를 하고, 거둔 것을 시장에 팔아 별을 받아요.' },
  { title: '저금통과 맡기기', text: '갖고 싶은 건물을 정해 별을 모아 짓고, 1일·3일·5일 맡기기로 만기 이자(5·10·15%)를 배워요.' },
  { title: '보호자에게 내역 보내기', text: '보호자 화면에서 모험·공부·마을·별 기록을 이메일로 보내거나 카톡 링크로 공유해요. 매주 월요일 메일도 돼요.' },
]

/** 2번 서비스: 게임으로 배우는 한글·영어·수학(히어로 탐험대). */
function GameSection() {
  return (
    <>
      <header className="lp-band game" id="game">
        <span className="lp-band-num">2</span>
        <div>
          <h2>게임으로 배우는 한글·영어·수학</h2>
          <p>공부라고 느끼기 전에, 이야기를 따라가다 보면 글자를 쓰고 수를 세고 있어요.</p>
        </div>
      </header>

      <section className="lp-game-intro">
        <div className="lp-game-copy">
          <h3>히어로 탐험대</h3>
          <p>
            아이가 주인공이 되어 이야기 속을 모험해요. 길에서 만난 친구를 도우려면 손가락으로 낱말을 따라
            쓰고, 도토리와 바나나를 세어 덧셈과 뺄셈을 해요. 모든 대사를 목소리로 들려줘서 글을 몰라도 혼자
            놀 수 있어요. 글자가 처음인 아이는 기초 공부에서 ㄱ, ㅏ, A 같은 낱자부터 시작해요.
          </p>
          <ul className="lp-game-facts">
            <li><b>기초 공부</b><span>자음·모음·알파벳부터 받침 낱말까지 260가지</span></li>
            <li><b>이야기 모험</b><span>1화부터 5화까지, 이야기 속 한글 낱말 쓰기</span></li>
            <li><b>영어 이야기</b><span>3화, 이야기 속 영어 낱말 9개</span></li>
            <li><b>수학 탐험</b><span>덧셈·뺄셈·곱셈·나눗셈을 하나씩 골라서</span></li>
            <li><b>역사 탐험</b><span>포탈을 타고 고조선부터 광복까지 6개 시대 이야기</span></li>
            <li><b>세계 여행</b><span>비행기를 타고 6개 나라의 볼거리와 먹거리</span></li>
          </ul>
          <div className="lp-hero-cta gp-cta">
            <a className="btn primary lp-cta" href={GAME_URL} target="_blank" rel="noopener">게임 하러 가기 →</a>
            <a className="btn ghost lp-cta" href="/game">히어로 생태계 전체 소개</a>
          </div>
        </div>
        <figure className="lp-device">
          <img src="/game/modes.webp" alt="게임의 모험 고르기 화면: 이야기 모험, 영어 이야기, 수학 탐험, 역사 탐험, 세계 여행, 단짝 키우기" />
        </figure>
      </section>

      <section className="lp-section">
        <div className="lp-section-head">
          <h2>이렇게 놀면서 배워요</h2>
        </div>
        <div className="lp-game-grid">
          {GAME_TILES.map((t) => (
            <figure className={`lp-game-tile ${t.cls}`} key={t.cls}>
              <div className="lp-game-tile-img"><img src={t.img} alt={`${t.title} 게임 화면`} loading="lazy" /></div>
              <figcaption>
                <b>{t.title}</b>
                <p>{t.text}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="lp-section lp-game-more">
        <h3>그 밖에도</h3>
        <div className="lp-more-grid">
          {GAME_EXTRAS.map((x) => (
            <div key={x.title}><b>{x.title}</b><p>{x.text}</p></div>
          ))}
        </div>
      </section>

      <section className="lp-section lp-game-safe">
        <div className="lp-section-head">
          <h2>부모님이 안심할 수 있게</h2>
        </div>
        <div className="lp-safe-grid">
          <div><b>회원만 이용해요</b><p>가입한 아이만 들어올 수 있고, 아이 한 명의 캐릭터를 계속 키워요.</p></div>
          <div><b>사진은 남기지 않아요</b><p>캐릭터를 그리는 데만 쓰고 서버에 저장하지 않아요.</p></div>
          <div><b>보호자 화면은 따로</b><p>설정 단추를 길게 눌러야 열려서 아이가 실수로 바꾸지 않아요.</p></div>
          <div><b>지금은 모두 무료</b><p>기초 공부와 모든 모험, 사진 캐릭터 1명까지 무료로 해 볼 수 있어요.</p></div>
        </div>
      </section>
    </>
  )
}

/** 별점 문자열(채운 별 + 빈 별). */
function stars(n: number) {
  const f = Math.max(0, Math.min(5, Math.round(n)))
  return '★★★★★'.slice(0, f) + '☆☆☆☆☆'.slice(0, 5 - f)
}

/** 예시 후기(실제 후기가 하나도 없을 때만 노출, "예시" 배지 표시). */
const EXAMPLE_REVIEWS = [
  { rating: 5, content: '아이가 자기 얼굴이 나온 책이라고 매일 밤 가져와요. 하드커버라 선물로도 좋았어요.', who: '5세 아이 엄마', photo: null as string | null },
  { rating: 5, content: '펼쳐진 그림이 정말 예뻐요. 미리보기로 확인하고 주문해서 안심됐어요.', who: '7세 아이 아빠', photo: '/book-open.jpg' },
  { rating: 4, content: '책 퀄리티가 생각보다 좋네요. 둘째 것도 만들려고요.', who: '4세·6세 남매 엄마', photo: '/hero-book.jpg' },
]

/**
 * 고객 후기 섹션: 실제 후기를 불러와 표시하고, 로그인 사용자는 별점·글·사진으로 후기를 남긴다.
 * 실제 후기가 없으면 예시 후기를 "예시" 배지와 함께 보여준다.
 */
function ReviewsSection({ me }: { me: Me | null }) {
  const [reviews, setReviews] = useState<Review[]>([])
  const [count, setCount] = useState(0)
  const [average, setAverage] = useState(0)
  const [open, setOpen] = useState(false)

  const load = () =>
    getReviews()
      .then((d) => {
        setReviews(d.items)
        setCount(d.count)
        setAverage(d.average)
      })
      .catch(() => undefined)

  useEffect(() => {
    load()
  }, [])

  const hasReal = reviews.length > 0

  return (
    <section className="lp-section lp-reviews">
      <div className="lp-section-head">
        <p className="lp-eyebrow">고객 후기 · 포토리뷰</p>
        <h2>먼저 만난 부모님들</h2>
        {hasReal ? (
          <p className="muted small">
            <b className="lp-avg">{stars(average)} {average.toFixed(1)}</b> · 후기 {count}개
          </p>
        ) : (
          <p className="muted small">아래는 예시 후기예요. 실제 후기가 쌓이면 이 자리에 보여집니다.</p>
        )}
      </div>

      <div className="lp-review-grid">
        {hasReal
          ? reviews.map((r) => (
              <div key={r.id} className={r.photoUrl ? 'lp-review has-photo' : 'lp-review'}>
                {r.photoUrl && <img src={apiUrl(r.photoUrl)} alt="포토리뷰" loading="lazy" />}
                <div className="lp-stars">{stars(r.rating)}</div>
                <p>{r.content}</p>
                <div className="lp-review-meta">{r.authorName}{r.createdAt ? ` · ${r.createdAt}` : ''}</div>
              </div>
            ))
          : EXAMPLE_REVIEWS.map((r, i) => (
              <div key={i} className={r.photo ? 'lp-review has-photo' : 'lp-review'}>
                {r.photo && <img src={r.photo} alt="포토리뷰" />}
                <div className="lp-stars">{stars(r.rating)}</div>
                <p>“{r.content}”</p>
                <div className="lp-review-meta"><span className="lp-example">예시</span> {r.who}</div>
              </div>
            ))}
      </div>

      <div className="center">
        <button className="btn primary" onClick={() => setOpen(true)}>후기 남기기</button>
      </div>

      {open && (
        <ReviewModal
          me={me}
          onClose={() => setOpen(false)}
          onSubmitted={() => {
            setOpen(false)
            load()
          }}
        />
      )}
    </section>
  )
}

/** 후기 작성 모달. 비로그인 시 로그인 안내, 로그인 시 별점·글·사진 폼. */
function ReviewModal({
  me,
  onClose,
  onSubmitted,
}: {
  me: Me | null
  onClose: () => void
  onSubmitted: () => void
}) {
  const [rating, setRating] = useState(5)
  const [content, setContent] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    if (!content.trim()) {
      setError('후기 내용을 입력해 주세요.')
      return
    }
    setSending(true)
    setError(null)
    createReview({ rating, content: content.trim(), photo })
      .then(() => onSubmitted())
      .catch((e) => setError(e?.message ?? '전송에 실패했어요.'))
      .finally(() => setSending(false))
  }

  return (
    <div className="lp-modal-backdrop" onClick={onClose}>
      <div className="lp-modal" onClick={(e) => e.stopPropagation()}>
        <button className="lp-modal-x" onClick={onClose} aria-label="닫기">✕</button>
        <h3>후기 남기기</h3>

        {!me?.authenticated ? (
          <div className="lp-modal-login">
            <p className="muted">후기는 로그인 후 남길 수 있어요.</p>
            {me?.loginEnabled ? (
              <div className="lp-modal-login-btns">
                <a className="btn login-kakao" href={loginUrl('kakao')}>카카오로 로그인</a>
                <a className="btn login-google" href={loginUrl('google')}>구글로 로그인</a>
              </div>
            ) : (
              <p className="muted small">지금은 로그인이 준비 중이에요.</p>
            )}
          </div>
        ) : (
          <>
            <label className="lp-field-label">별점</label>
            <div className="lp-star-pick">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={n <= rating ? 'on' : ''}
                  onClick={() => setRating(n)}
                  aria-label={`${n}점`}
                >
                  ★
                </button>
              ))}
            </div>

            <label className="lp-field-label">후기</label>
            <textarea
              className="lp-textarea"
              value={content}
              maxLength={1000}
              placeholder="아이 반응, 그림·책 퀄리티 등 솔직한 후기를 남겨 주세요."
              onChange={(e) => setContent(e.target.value)}
            />

            <label className="lp-field-label">사진 (선택)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
            />
            {photo && <p className="muted small">{photo.name}</p>}

            {error && <p className="lp-error">{error}</p>}

            <button className="btn primary lp-modal-submit" onClick={submit} disabled={sending}>
              {sending ? '올리는 중…' : '후기 등록'}
            </button>
            <p className="muted small center">{me.name ?? '회원'}님 이름으로 등록돼요.</p>
          </>
        )}
      </div>
    </div>
  )
}
