import { PageHead, PageNav } from './Site'
import { Link } from './router'

/** "히어로 친구들" — 투데이히어로 고유 마스코트(백엔드 Mascot 과 동일 구성). */
const HERO_FRIENDS = [
  { code: 'byeol', name: '별이', species: '유니콘', desc: '다정한 길잡이. 아이가 망설일 때 용기를 북돋아 줘요.', themes: '공주 · 왕자 · 우주' },
  { code: 'buri', name: '부리', species: '아기 드래곤', desc: '겁은 조금 많지만, 결정적인 순간에 가장 용감해져요.', themes: '용사 · 모험 · 공룡' },
  { code: 'kkamnyang', name: '부기', species: '아기 부엉이', desc: '아는 게 많은 조언자. 수수께끼로 길을 알려줘요.', themes: '숲속 · 동물친구' },
  { code: 'pado', name: '파도', species: '아기 돌고래', desc: '명랑하게 앞장서서 길을 안내해 줘요.', themes: '바닷속 · 해적' },
  { code: 'choco', name: '초코', species: '아기 원숭이', desc: '장난기 많은 단짝. 숨은 길과 먹을 것을 잘 찾아요.', themes: '정글 · 모험' },
]

type P = { onStart: () => void }

function Cta({ onStart, text = '지금, 우리 아이를 주인공으로' }: P & { text?: string }) {
  return (
    <section className="site-cta">
      <h2>{text}</h2>
      <p className="muted">미리보기는 무료예요. 마음에 들 때만 주문하세요.</p>
      <button className="btn primary lp-cta" onClick={onStart}>아이책 만들기 →</button>
    </section>
  )
}

export function BookIntro({ onStart }: P) {
  return (
    <>
      <PageHead title="우리 아이 동화책" lead="아이 사진 한 장이면, 우리 아이가 주인공인 동화책이 완성돼요." />
      <section className="lp-hero site-wrap">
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
      <PageNav next={{ to: '/book/how', label: '만드는 과정' }} />
    </>
  )
}

export function BookHow({ onStart }: P) {
  return (
    <>
      <PageHead title="만드는 과정" lead="사진 올리기부터 받아보기까지, 3단계면 끝나요." />
      <section className="lp-section">
        <div className="lp-steps">
          <div className="lp-step"><span className="lp-step-n">1</span><b>사진 올리기</b><p>우리 아이 사진을 올려요. 형제·친구도 함께 넣을 수 있어요.</p></div>
          <div className="lp-step"><span className="lp-step-n">2</span><b>주제·스타일 고르기</b><p>공주·용사·바다 등 주제와 그림체, 아이 연령을 선택해요.</p></div>
          <div className="lp-step"><span className="lp-step-n">3</span><b>미리보기 후 완성</b><p>앞부분을 미리 보고, 마음에 들면 전체를 완성해 받아요.</p></div>
        </div>
      </section>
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
      <Cta onStart={onStart} />
      <PageNav prev={{ to: '/book', label: '동화책 소개' }} next={{ to: '/book/gallery', label: '작품 갤러리' }} />
    </>
  )
}

export function BookGallery({ onStart }: P) {
  return (
    <>
      <PageHead title="작품 갤러리" lead="실제 아이 사진으로 만든 예시와, 이야기 내내 함께하는 히어로 친구들이에요." />
      <section className="lp-section">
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
      <Cta onStart={onStart} />
      <PageNav prev={{ to: '/book/how', label: '만드는 과정' }} next={{ to: '/book/pricing', label: '가격 안내' }} />
    </>
  )
}

export function BookPricing({ onStart }: P) {
  return (
    <>
      <PageHead title="가격 안내" lead="미리보기는 무료, 원하는 방식으로 골라서 받아요. 모든 금액은 VAT 포함가예요." />
      <section className="lp-section lp-pricing">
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
        <p className="muted small center">* 결제 후 취소·환불은 <Link to="/support/refund">환불 요청</Link>에서 접수할 수 있어요.</p>
      </section>
      <PageNav prev={{ to: '/book/gallery', label: '작품 갤러리' }} next={{ to: '/reviews', label: '고객 후기' }} />
    </>
  )
}
