import { GAME_URL, PARENT_URL } from './menu'
import { PageHead, PageNav } from './Site'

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

/** 생태계의 여섯 기둥: 아이가 무엇을 배우는지(목표) → 게임 안에서 무엇으로(수단). */
const PILLARS = [
  {
    id: 'learn', num: '01', title: '한글·영어·수학을 이야기로', img: '/game/write_h1.webp',
    lead: '공부라고 느끼기 전에, 이야기를 따라가다 보면 글자를 쓰고 수를 세고 있어요.',
    items: [
      ['기초 공부', '자음·모음·알파벳부터 받침 낱말까지. 소리를 듣고 손가락으로 따라 써요.'],
      ['이야기 모험 5화 · 영어 이야기 3화', '다친 토끼를 구하려면 가방·약·밴드를 써야 다음 장면이 열려요. 영어는 54단원, 낱말 284개를 간격을 두고 복습해요.'],
      ['수학 4장 · 역사 6시대 · 세계 여행 6나라', '도토리로 덧셈, 아기 고래의 간식으로 뺄셈. 고조선 고인돌 마을부터 광복까지, 만리장성부터 에펠탑까지 모두 이야기로 가요.'],
    ],
  },
  {
    id: 'society', num: '02', title: '사회·경제·예의를 마을에서', img: '/game/village.webp',
    lead: '마을은 걸어 다니는 열린 세계예요. 주민에게 먼저 인사하고, 부탁을 들어주고, 회의에 참여해요.',
    items: [
      ['인사와 마음 이야기', '주민을 만나면 먼저 인사해요. 마음 이야기 10가지로 미안해·고마워·괜찮아를 배워요.'],
      ['마을 회관', '회의에서 손을 들고, 마을 기금에 별을 내고, 봉사하고, 청원을 올리고, 마을 신문을 읽어요.'],
      ['직업 체험과 시장', '일터 9곳에서 일을 배우고, 농장에서 거둔 것을 시장에 팔면서 값을 셈해요. 마트에서는 필요한 것을 사 와요.'],
    ],
  },
  {
    id: 'sequence', num: '03', title: '농사·낚시·숲·건설, 차례대로 하는 힘', img: '/game/farm.webp',
    lead: '모든 일은 차례가 있어요. 한 단계를 건너뛰면 다음이 열리지 않고, 기다려야 하는 때도 있어요.',
    items: [
      ['농사', '밭 갈기 → 씨앗 심기 → 물 주기 → 기다리기 → 거두기 → 창고 → 시장. 물이 마르면 자라기를 멈추고 기다릴 뿐, 시들거나 잃지 않아요.'],
      ['낚시', '미끼를 고르고(지렁이·떡밥·새우) → 던지고 → 기다리고 → 입질을 보고 → 챔질 → 물고기가 달아나려 할 때는 쉬면서 감아요.'],
      ['숲과 건설', '큰 숲길을 걸으며 모으고, 저금한 별로 마을 건물을 짓고 집을 고쳐요(이층·다락방). 단짝 마을의 빈터 12곳도 하나씩 채워요.'],
    ],
  },
  {
    id: 'pet', num: '04', title: '나만의 단짝과 애착', img: '/game/pet.webp',
    lead: '알에서 깨운 단짝에게 이름을 지어 주고, 한 주에 한 단계씩 키워요. 돌봐야 자라고, 자라면 이웃이 돼요.',
    items: [
      ['키우기', '유아 → 어린이 → 청소년 → 성인. 3주에서 한 달쯤 걸려요. 성인이 되면 떠나지 않고 마을에 집을 짓는 이웃이 돼요.'],
      ['돌보기', '단짝의 바람 27가지(배고파·심심해·씻고 싶어…)를 알아채고 방에서 놀아 줘요. 선물 25종, 옷 12가지.'],
      ['함께 모험', '키운 단짝은 모험에 따라와요. 동물 친구 11마리도 마을에서 만나요.'],
    ],
  },
  {
    id: 'money', num: '05', title: '별로 배우는 저축·이자·투자', img: '/game/bank.webp',
    lead: '별은 게임 안의 돈이에요. 놀아서 모으고, 쓸 곳을 고르고, 모으고, 맡기고, 투자해요.',
    items: [
      ['저금통', '갖고 싶은 것(마을 건물)을 먼저 정하고 조금씩 모아요. 다 모으면 직접 지어요. 넣고 빼는 것은 언제든 괜찮아요.'],
      ['맡기기(정기 예금)', '1일·3일·5일 중 골라 맡기면 만기에 이자가 붙어요(5%·10%·15%). 날짜가 지나도 더 쌓이지 않으니 때맞춰 찾아가야 하고, 날짜 전에 찾으면 이자가 없어요. 기다림과 약속을 배워요.'],
      ['투자와 내 가게', '마을기업에 별을 넣어 함께 키우고, 상점 거리에 내 가게를 열어요. 뽑기·순위·광고는 없고, 아이 화면에는 돈(원) 값이 나오지 않아요.'],
    ],
  },
  {
    id: 'parent', num: '06', title: '보호자는 관리자로', img: '/game/parent.webp',
    lead: '아이가 무엇을 배우고 어떻게 놀았는지 보호자가 관리자처럼 봅니다. 게임 안에서도, 이메일로도, 보호자 페이지에서도.',
    items: [
      ['게임 안 보호자 화면', '설정 단추를 길게 눌러 열어요. 아이 나이대, 교육 목표(셋까지), 하루 놀이 시간을 정하고, 이번 주 기록과 "오늘 아이와 나눌 이야기"를 봐요.'],
      ['이메일 · 카톡으로 내역 받기', '보호자 화면의 "보호자에게 내역 보내기"에서 이메일로 바로 보내거나, 기록 링크를 카카오톡으로 공유해요. 매주 월요일 아침 이메일도 켤 수 있어요.'],
      ['보호자 페이지', '게임 계정으로 로그인하면 모든 캐릭터의 기록을 한곳에서 봐요. 놀이 기록이며 학습 능력을 판정한 점수는 아니에요.'],
    ],
  },
]

/** 보호자가 "어디서 봐야 하나"를 차례대로. */
const HOWTO = [
  ['게임을 열고 설정 단추를 길게 눌러요', '아이가 실수로 열지 않도록 길게 눌러야 보호자 화면이 열려요.'],
  ['나이대 · 교육 목표 · 놀이 시간을 정해요', '고른 목표 쪽 부탁이 더 자주 나오고, 시간이 되면 끊지 않고 쉬자고 알려 줘요.'],
  ['"보호자에게 내역 보내기"를 눌러요', '지금까지의 모험·공부·마을·별 기록을 글로 모아 계정에 올리고 링크를 받아요.'],
  ['이메일로 보내거나 카톡으로 공유해요', '보호자 이메일을 적고 "지금 이메일로 보내기". 카톡은 공유 창에서 카카오톡을 고르거나 링크를 붙여 넣어요.'],
  ['보호자 페이지에서 언제든 다시 봐요', `${PARENT_URL.replace('https://', '')} — 게임 계정으로 로그인하면 모든 캐릭터의 기록과 매주 받기 설정이 있어요.`],
]

function PlayCta() {
  return (
    <section className="site-cta">
      <h2>오늘 첫 모험을 시작해요</h2>
      <p className="muted">지금은 기초 공부와 모든 모험, 마을, 사진 캐릭터 1명까지 무료예요.</p>
      <a className="btn primary lp-cta" href={GAME_URL} target="_blank" rel="noopener">게임 하러 가기 →</a>
    </section>
  )
}

export function GameIntro() {
  return (
    <>
      <PageHead title="게임으로 배우는 한글·영어·수학" lead="공부라고 느끼기 전에, 이야기를 따라가다 보면 글자를 쓰고 수를 세고 있어요." />
      <section className="lp-game-intro site-wrap">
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
      <PageNav next={{ to: '/game/ecosystem', label: '히어로 생태계' }} />
    </>
  )
}

export function GameEcosystem() {
  return (
    <>
      <PageHead title="히어로 생태계" lead="배우고, 일하고, 모으고, 키우는 마을. 하나를 하면 다음이 열리고, 번 별은 다시 마을로 돌아가요." />
      <section className="lp-section gp-map">
        <ol className="gp-flow">
          <li><b>배우기</b><span>이야기 속 한글·영어·수학</span></li>
          <li><b>일하기</b><span>농사·낚시·직업 체험</span></li>
          <li><b>별 받기</b><span>시장에 팔고 부탁을 들어주고</span></li>
          <li><b>모으기</b><span>저금통 · 맡기기(이자)</span></li>
          <li><b>쓰기</b><span>마을 짓기 · 투자 · 단짝 선물</span></li>
          <li><b>돌아보기</b><span>보호자 기록 · 함께 나눌 이야기</span></li>
        </ol>
      </section>
      {PILLARS.map((p, i) => (
        <section className={`gp-pillar${i % 2 ? ' flip' : ''}`} id={p.id} key={p.id}>
          <figure className="gp-pillar-img"><img src={p.img} alt={`${p.title} 게임 화면`} loading="lazy" /></figure>
          <div className="gp-pillar-copy">
            <span className="gp-num">{p.num}</span>
            <h2>{p.title}</h2>
            <p className="gp-pillar-lead">{p.lead}</p>
            <ul className="gp-items">
              {p.items.map(([t, d]) => <li key={t}><b>{t}</b><p>{d}</p></li>)}
            </ul>
          </div>
        </section>
      ))}
      <PlayCta />
      <PageNav prev={{ to: '/game', label: '게임 소개' }} next={{ to: '/game/parents', label: '보호자 안내' }} />
    </>
  )
}

export function GameParents() {
  return (
    <>
      <PageHead title="보호자 안내" lead="아이가 무엇을 하고 놀았는지, 보호자는 어디서 어떻게 보는지 차례대로 안내해요." />
      <section className="lp-section">
        <ol className="gp-steps">
          {HOWTO.map(([t, d], i) => (
            <li key={t}><span className="gp-step-num">{i + 1}</span><div><b>{t}</b><p>{d}</p></div></li>
          ))}
        </ol>
        <div className="gp-steps-cta">
          <a className="btn primary" href={PARENT_URL} target="_blank" rel="noopener">보호자 페이지 열기</a>
          <span className="muted small">게임에서 쓰는 계정으로 로그인해요.</span>
        </div>
      </section>
      <section className="lp-section gp-safe">
        <div className="lp-section-head"><h2>부모님이 안심할 수 있게</h2></div>
        <div className="lp-safe-grid">
          <div><b>회원만 이용해요</b><p>가입한 아이만 들어오고, 계정당 캐릭터 한 명을 계속 키워요. 구글·카카오 간편가입도 돼요.</p></div>
          <div><b>사진은 남기지 않아요</b><p>캐릭터를 그리는 데만 쓰고 서버에 저장하지 않아요. 게임 중 얼굴을 다시 그리지 않아요.</p></div>
          <div><b>보호자 화면은 따로</b><p>설정 단추를 길게 눌러야 열려요. 결제가 열리더라도 보호자 비밀번호 4자리 뒤에서만.</p></div>
          <div><b>놀이 기록이에요</b><p>기록은 아이가 무엇을 했는지 보여 주는 것이고 학습 능력을 판정한 점수가 아니에요.</p></div>
        </div>
      </section>
      <PlayCta />
      <PageNav prev={{ to: '/game/ecosystem', label: '히어로 생태계' }} next={{ to: '/support/faq', label: '자주 묻는 질문' }} />
    </>
  )
}
