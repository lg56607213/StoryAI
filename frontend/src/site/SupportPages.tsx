import { useEffect, useState, type FormEvent } from 'react'
import {
  createQna,
  createRefund,
  getMyRefunds,
  getNotice,
  getNotices,
  getQna,
  getQnaList,
  getRefundOrders,
  loginUrl,
  type Me,
  type RefundItem,
  type RefundOrder,
  type SupportListItem,
  type SupportPage,
  type SupportPost,
} from '../api'
import { COMPANY } from '../Legal'
import { Link, navigate } from './router'
import { PageHead } from './Site'

// ───────── 고객센터 첫 화면 ─────────

export function SupportHome() {
  const cards = [
    { to: '/support/notice', title: '공지사항', text: '서비스 소식, 배송·휴무 안내를 알려드려요.' },
    { to: '/support/faq', title: '자주 묻는 질문', text: '사진, 제작, 배송, 게임 이용까지 먼저 확인해 보세요.' },
    { to: '/support/qna', title: 'Q&A 묻고 답하기', text: '궁금한 점을 남기면 담당자가 답변을 달아드려요.' },
    { to: '/support/refund', title: '환불 요청', text: '주문을 고르고 사유를 남기면 확인 후 연락드려요.' },
  ]
  return (
    <>
      <PageHead title="고객센터" lead="궁금한 점이 있으면 먼저 자주 묻는 질문을 확인하고, 없으면 Q&A로 남겨 주세요." />
      <div className="site-wrap">
        <div className="site-cs-grid">
          {cards.map((c) => (
            <Link key={c.to} to={c.to} className="site-cs-card">
              <b>{c.title}</b>
              <span>{c.text}</span>
              <em>바로가기 →</em>
            </Link>
          ))}
        </div>
        <ContactBox />
      </div>
    </>
  )
}

function ContactBox() {
  return (
    <div className="site-contact">
      <div>
        <b>전화 상담</b>
        <p className="site-contact-big">{COMPANY.tel}</p>
        <p className="muted small">평일 09:00 ~ 17:00 · 주말·공휴일 휴무</p>
      </div>
      <div>
        <b>이메일 문의</b>
        <p className="site-contact-big small-big">{COMPANY.email}</p>
        <p className="muted small">답변까지 영업일 기준 1~2일 걸릴 수 있어요.</p>
      </div>
    </div>
  )
}

// ───────── 공통 ─────────

function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null
  const pages = Array.from({ length: totalPages }, (_, i) => i).filter((i) => Math.abs(i - page) <= 3)
  return (
    <nav className="site-pager" aria-label="페이지">
      <button disabled={page === 0} onClick={() => onPage(page - 1)} aria-label="이전 페이지">‹</button>
      {pages.map((i) => (
        <button key={i} className={i === page ? 'on' : ''} onClick={() => onPage(i)} aria-current={i === page ? 'page' : undefined}>
          {i + 1}
        </button>
      ))}
      <button disabled={page >= totalPages - 1} onClick={() => onPage(page + 1)} aria-label="다음 페이지">›</button>
    </nav>
  )
}

/** 로그인하고 돌아오면 홈(/)으로 오므로, 보던 고객센터 페이지를 기억해 두었다가 되돌린다(Site 에서 처리). */
function rememberReturn() {
  try {
    sessionStorage.setItem('th_return', window.location.pathname)
  } catch {
    // 무시
  }
}

function LoginNeeded({ me, what }: { me: Me | null; what: string }) {
  return (
    <div className="site-login-box">
      <p>{what}은 로그인 후 이용할 수 있어요.</p>
      {me?.loginEnabled ? (
        <div className="lp-modal-login-btns">
          <a className="btn login-kakao" href={loginUrl('kakao')} onClick={rememberReturn}>카카오로 로그인</a>
          <a className="btn login-google" href={loginUrl('google')} onClick={rememberReturn}>구글로 로그인</a>
        </div>
      ) : (
        <p className="muted small">지금은 로그인이 준비 중이에요. {COMPANY.tel} 로 연락 주세요.</p>
      )}
    </div>
  )
}

function LockIcon() {
  return (
    <svg className="site-lock" width="14" height="14" viewBox="0 0 16 16" role="img" aria-label="비밀글">
      <rect x="3" y="7" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function Paragraphs({ text }: { text: string }) {
  return <div className="site-post-body">{text}</div>
}

// ───────── 공지사항 ─────────

export function NoticePage({ id }: { id?: number }) {
  return (
    <>
      <PageHead title="공지사항" lead="TodayHero 의 새 소식과 안내예요." />
      <div className="site-wrap">{id ? <NoticeDetail id={id} /> : <BoardList kind="notice" />}</div>
    </>
  )
}

function NoticeDetail({ id }: { id: number }) {
  const [post, setPost] = useState<SupportPost | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    getNotice(id).then(setPost).catch((e) => setError(e.message))
  }, [id])
  if (error) return <p className="lp-error">{error}</p>
  if (!post) return <p className="muted">불러오는 중…</p>
  return (
    <article className="site-post">
      <header className="site-post-head">
        {post.category && <span className="site-tag">{post.category}</span>}
        <h2>{post.title}</h2>
        <p className="muted small">{post.authorName} · {post.createdAt} · 조회 {post.views}</p>
      </header>
      <Paragraphs text={post.content} />
      <div className="site-post-foot">
        <Link className="btn ghost small" to="/support/notice">목록</Link>
      </div>
    </article>
  )
}

/** 공지·Q&A 공용 게시판 목록. */
function BoardList({ kind, me }: { kind: 'notice' | 'qna'; me?: Me | null }) {
  const [page, setPage] = useState(0)
  const [data, setData] = useState<SupportPage<SupportListItem> | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    setData(null)
    setError(null)
    ;(kind === 'notice' ? getNotices(page) : getQnaList(page)).then(setData).catch((e) => setError(e.message))
  }, [kind, page])

  const base = kind === 'notice' ? '/support/notice' : '/support/qna'
  return (
    <div className="site-board">
      <div className="site-board-top">
        <span className="muted small">{data ? `전체 ${data.total}건` : ''}</span>
        {kind === 'qna' && (
          <Link className="btn primary small" to="/support/qna/new">
            질문 쓰기
          </Link>
        )}
      </div>
      <table className="site-table">
        <thead>
          <tr>
            <th className="c-num">번호</th>
            {kind === 'qna' && <th className="c-cat">분류</th>}
            <th>제목</th>
            {kind === 'qna' && <th className="c-state">답변</th>}
            <th className="c-who">작성자</th>
            <th className="c-date">날짜</th>
          </tr>
        </thead>
        <tbody>
          {error ? (
            <tr><td colSpan={6} className="site-table-empty lp-error">{error}</td></tr>
          ) : !data ? (
            <tr><td colSpan={6} className="site-table-empty muted">불러오는 중…</td></tr>
          ) : data.items.length === 0 ? (
            <tr>
              <td colSpan={6} className="site-table-empty muted">
                {kind === 'notice' ? '아직 올라온 공지가 없어요.' : '아직 올라온 질문이 없어요. 첫 질문을 남겨 보세요.'}
              </td>
            </tr>
          ) : (
            data.items.map((x, i) => (
              <tr key={x.id} className={x.pinned ? 'pinned' : ''}>
                <td className="c-num">{x.pinned ? <span className="site-tag">고정</span> : data.total - data.page * 15 - i}</td>
                {kind === 'qna' && <td className="c-cat">{x.category}</td>}
                <td className="c-title">
                  {x.readable ? (
                    <Link to={`${base}/${x.id}`}>{x.title}</Link>
                  ) : (
                    <span className="muted">{x.title}</span>
                  )}
                  {x.secret && <LockIcon />}
                </td>
                {kind === 'qna' && (
                  <td className="c-state">
                    <span className={`site-state ${x.answered ? 'done' : 'wait'}`}>{x.answered ? '답변완료' : '답변대기'}</span>
                  </td>
                )}
                <td className="c-who">{x.authorName}</td>
                <td className="c-date">{x.createdAt}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
      {kind === 'qna' && !me?.authenticated && (
        <p className="muted small center">비밀글은 작성자 본인만 볼 수 있어요. 로그인하면 내가 쓴 비밀글을 열 수 있어요.</p>
      )}
    </div>
  )
}

// ───────── 자주 묻는 질문 ─────────

const FAQ: { cat: string; q: string; a: string }[] = [
  { cat: '동화책', q: '사진은 몇 장 필요한가요?', a: '정면 얼굴이 잘 보이는 사진 1장이면 돼요. 여러 장이면 더 정확하게 표현됩니다.' },
  { cat: '동화책', q: '우리 아이랑 안 닮으면요?', a: '완성 전 미리보기로 먼저 확인하실 수 있어요. 마음에 들지 않으면 다시 만들어드립니다.' },
  { cat: '동화책', q: '영어로도 만들 수 있나요?', a: '네. 만들 때 "영어도 함께"를 고르면 펼친 면의 왼쪽은 한글, 오른쪽은 같은 그림의 영어가 돼요. 쪽수는 2배예요(24페이지 → 48쪽). 읽어주는 영상은 한국어로만 읽거나, 한국어와 영어 둘 다로 읽게 고를 수 있어요. 고르지 않으면 한글 책으로 만들어요.' },
  { cat: '동화책', q: '형제·자매도 함께 넣을 수 있나요?', a: '네, 여러 명을 주인공·친구로 함께 등장시킬 수 있어요.' },
  { cat: '동화책', q: '사진은 안전하게 관리되나요?', a: '동화 제작 목적으로만 사용하며 안전하게 관리합니다. 개인정보처리방침을 따릅니다.' },
  { cat: '결제·환불', q: '표시된 가격에 부가세가 포함돼 있나요?', a: '네. 홈페이지와 결제 화면의 금액은 모두 VAT 포함가예요.' },
  { cat: '결제·환불', q: '결제한 뒤에 취소·환불할 수 있나요?', a: '동화책은 주문마다 따로 만드는 상품이라, 전체 제작에 들어간 뒤에는 청약철회가 제한될 수 있어요(전자상거래법 제17조 제2항 제5호). 제작 전이거나, 책에 하자가 있거나 안내한 내용과 다른 경우에는 환불이나 재제작을 요청하실 수 있어요. 자세한 내용은 이용약관 제7조를 확인해 주세요.' },
  { cat: '결제·환불', q: '환불은 어떻게 요청하나요?', a: '고객센터 > 환불 요청에서 로그인 후 주문을 고르고 사유를 남겨 주세요. 담당자가 확인해 남겨 주신 연락처로 안내드리고, 처리 상황은 같은 화면에서 확인할 수 있어요.' },
  { cat: '배송', q: '하드커버 배송은 얼마나 걸려요?', a: '주문 확정 후 제작·배송됩니다(예상 약 7~10일). 정확한 일정은 주문 시 안내드려요.' },
  { cat: '배송', q: 'PDF와 영상은 어떻게 받나요?', a: '완성되면 주문 때 적은 이메일로 보내드리고, 로그인 후 "내 동화책"에서도 다시 받을 수 있어요.' },
  { cat: '게임', q: '게임은 어떤 기기에서 하나요?', a: '태블릿이나 휴대폰 브라우저에서 화면을 가로로 놓고 해요. 앱을 따로 깔 필요가 없어요. 손가락으로 글자를 쓰는 놀이라 화면이 큰 태블릿을 추천해요.' },
  { cat: '게임', q: '글자를 전혀 모르는 아이도 할 수 있나요?', a: '네. 기초 공부에서 자음, 모음, 알파벳을 한 획씩 따라 쓰고, 가갸거겨와 쉬운 낱말, 받침 있는 낱말로 넘어가요. 다 쓰면 소리 내어 읽어 주고 별을 하나씩 받아요.' },
  { cat: '게임', q: '게임은 무료인가요?', a: '지금은 기초 공부와 모든 모험이 무료예요. 아이 사진으로 만드는 캐릭터도 1명까지 무료예요.' },
  { cat: '게임', q: '별은 돈으로 사야 하나요?', a: '아니요. 별은 놀아서 모으는 것이 기본이고, 저금통과 맡기기에는 모은 별만 넣을 수 있어요. 별 충전과 이야기 이용권은 보호자가 덧셈 문제를 풀어 확인한 뒤에만 열리고, 아이 화면에는 값이 나오지 않아요.' },
  { cat: '게임', q: '며칠 안 들어가면 손해를 보나요?', a: '없어요. 밭은 자라기를 멈출 뿐 시들지 않고, 단짝은 떠나지 않아요. 맡긴 별도 날짜가 지나면 이자가 더 붙지 않을 뿐, 원금과 이자는 그대로 기다려요.' },
  { cat: '게임', q: '어떤 나이에 맞나요?', a: '6~12세. 보호자 화면에서 나이대를 고르면 부탁과 셈, 안전 약속이 유아 수준과 초등 수준으로 바뀌어요.' },
  { cat: '계정', q: '동화책 계정으로 게임도 할 수 있나요?', a: '지금은 게임 회원가입을 따로 해요. 게임 화면에서 아이디와 비밀번호로 가입하거나 구글·카카오 간편가입으로 바로 시작할 수 있어요.' },
  { cat: '계정', q: '게임 기록은 누가 볼 수 있나요?', a: '기록 링크를 아는 사람과, 게임 계정으로 로그인한 보호자만 봐요. 검색에 나오지 않고, 캐릭터를 지우면 기록도 함께 지워져요.' },
]
const FAQ_CATS = ['전체', '동화책', '결제·환불', '배송', '게임', '계정']

export function FaqPage() {
  const [cat, setCat] = useState('전체')
  const [q, setQ] = useState('')
  const list = FAQ.filter((f) => (cat === '전체' || f.cat === cat) && (!q.trim() || (f.q + f.a).includes(q.trim())))
  return (
    <>
      <PageHead title="자주 묻는 질문" lead="많이 물어보시는 내용을 모았어요. 찾는 답이 없으면 Q&A로 남겨 주세요." />
      <div className="site-wrap">
        <div className="site-faq-bar">
          <div className="site-chips" role="tablist" aria-label="질문 분류">
            {FAQ_CATS.map((c) => (
              <button key={c} role="tab" aria-selected={cat === c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>
                {c}
              </button>
            ))}
          </div>
          <label className="site-search">
            <span className="sr-only">질문 검색</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="궁금한 단어로 찾기 (예: 배송)" />
          </label>
        </div>
        <div className="lp-faq site-faq">
          {list.map((f) => (
            <details key={f.q}>
              <summary><span className="site-faq-cat">{f.cat}</span>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
          {list.length === 0 && <p className="muted center">찾는 질문이 없어요.</p>}
        </div>
        <div className="site-faq-more">
          <p>찾는 답이 없나요?</p>
          <Link className="btn primary" to="/support/qna/new">Q&A에 질문 남기기</Link>
        </div>
      </div>
    </>
  )
}

// ───────── Q&A 묻고 답하기 ─────────

export function QnaPage({ me, id, writing }: { me: Me | null; id?: number; writing?: boolean }) {
  return (
    <>
      <PageHead title="Q&A 묻고 답하기" lead="궁금한 점을 남기면 담당자가 답변을 달아드려요. 기본은 비밀글이라 나와 담당자만 볼 수 있어요." />
      <div className="site-wrap">
        {writing ? <QnaForm me={me} /> : id ? <QnaDetail id={id} /> : <BoardList kind="qna" me={me} />}
      </div>
    </>
  )
}

function QnaDetail({ id }: { id: number }) {
  const [post, setPost] = useState<SupportPost | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    getQna(id).then(setPost).catch((e) => setError(e.message))
  }, [id])
  if (error)
    return (
      <div className="site-post">
        <p className="lp-error">{error}</p>
        <Link className="btn ghost small" to="/support/qna">목록</Link>
      </div>
    )
  if (!post) return <p className="muted">불러오는 중…</p>
  return (
    <article className="site-post">
      <header className="site-post-head">
        <span className="site-tag">{post.category}</span>
        <h2>{post.title}{post.secret && <LockIcon />}</h2>
        <p className="muted small">{post.authorName} · {post.createdAt}</p>
      </header>
      <Paragraphs text={post.content} />
      <section className={`site-answer ${post.answer ? '' : 'wait'}`}>
        <b>TodayHero 답변</b>
        {post.answer ? (
          <>
            <Paragraphs text={post.answer} />
            <p className="muted small">{post.answeredAt}</p>
          </>
        ) : (
          <p className="muted">담당자가 확인하고 있어요. 영업일 기준 1~2일 안에 답변드릴게요.</p>
        )}
      </section>
      <div className="site-post-foot">
        <Link className="btn ghost small" to="/support/qna">목록</Link>
      </div>
    </article>
  )
}

const QNA_CATS = ['동화책', '게임', '결제', '배송', '계정', '기타']

function QnaForm({ me }: { me: Me | null }) {
  const [category, setCategory] = useState('동화책')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [secret, setSecret] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!me?.authenticated) return <LoginNeeded me={me} what="질문 쓰기" />

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !content.trim()) {
      setError('제목과 내용을 입력해 주세요.')
      return
    }
    setBusy(true)
    setError(null)
    createQna({ category, title: title.trim(), content: content.trim(), secret })
      .then((p) => navigate(`/support/qna/${p.id}`, { replace: true }))
      .catch((err) => setError(err.message))
      .finally(() => setBusy(false))
  }

  return (
    <form className="site-form" onSubmit={submit}>
      <div className="site-field">
        <label htmlFor="qna-cat">분류</label>
        <select id="qna-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
          {QNA_CATS.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div className="site-field">
        <label htmlFor="qna-title">제목</label>
        <input id="qna-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="무엇이 궁금하신가요?" />
      </div>
      <div className="site-field">
        <label htmlFor="qna-body">내용</label>
        <textarea
          id="qna-body"
          value={content}
          maxLength={5000}
          rows={9}
          onChange={(e) => setContent(e.target.value)}
          placeholder="주문 관련 문의라면 동화책 제목이나 주문 날짜를 함께 적어 주시면 빨리 확인할 수 있어요."
        />
      </div>
      <label className="site-check">
        <input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} />
        비밀글로 쓰기 (나와 담당자만 볼 수 있어요)
      </label>
      {error && <p className="lp-error">{error}</p>}
      <div className="site-form-actions">
        <Link className="btn ghost" to="/support/qna">취소</Link>
        <button className="btn primary" disabled={busy}>{busy ? '올리는 중…' : '질문 등록'}</button>
      </div>
      <p className="muted small">{me.name ?? '회원'}님 이름은 목록에서 가운데 글자를 가려서 보여요.</p>
    </form>
  )
}

// ───────── 환불 요청 ─────────

const REFUND_REASONS = ['단순 변심', '그림·내용 불만족', '제작 오류', '배송 문제', '중복 결제', '기타']
const STATUS_LABEL: Record<string, string> = { RECEIVED: '접수', REVIEWING: '확인 중', DONE: '처리 완료', REJECTED: '환불 불가' }

export function RefundPage({ me }: { me: Me | null }) {
  const [mine, setMine] = useState<RefundItem[] | null>(null)
  const load = () => getMyRefunds().then(setMine).catch(() => setMine([]))
  useEffect(() => {
    if (me?.authenticated) load()
  }, [me?.authenticated])

  return (
    <>
      <PageHead title="환불 요청" lead="주문을 고르고 사유를 남겨 주세요. 담당자가 확인해 남겨 주신 연락처로 안내드려요." />
      <div className="site-wrap site-refund">
        <aside className="site-policy">
          <h2>환불 안내</h2>
          <ol>
            <li><b>제작 전</b>에는 환불을 요청할 수 있어요.</li>
            <li>동화책은 주문마다 따로 만드는 상품이라, <b>전체 제작에 들어간 뒤</b>에는 청약철회가 제한될 수 있어요(전자상거래법 제17조 제2항 제5호).</li>
            <li>책에 <b>하자가 있거나 안내한 내용과 다른 경우</b>에는 환불이나 재제작을 요청할 수 있어요.</li>
            <li>요청을 받으면 영업일 기준 1~2일 안에 확인해 연락드리고, 처리 상황은 아래 "내 환불 요청"에서 볼 수 있어요.</li>
          </ol>
          <p className="muted small">자세한 기준은 이용약관 제7조(결제 및 청약철회·환불)를 따릅니다. 급한 건은 {COMPANY.tel} 로 전화 주세요.</p>
        </aside>

        <div className="site-refund-main">
          {!me?.authenticated ? (
            <LoginNeeded me={me} what="환불 요청" />
          ) : (
            <>
              <RefundForm me={me} onDone={load} />
              <section className="site-myrefunds">
                <h2>내 환불 요청</h2>
                {mine === null ? (
                  <p className="muted small">불러오는 중…</p>
                ) : mine.length === 0 ? (
                  <p className="muted small">접수한 환불 요청이 없어요.</p>
                ) : (
                  <ul>
                    {mine.map((r) => (
                      <li key={r.id}>
                        <div className="site-myrefund-top">
                          <span className={`site-state s-${r.status.toLowerCase()}`}>{STATUS_LABEL[r.status]}</span>
                          <b>{r.orderSummary}</b>
                        </div>
                        <p className="muted small">#{r.id} · {r.reason} · 접수 {r.createdAt}</p>
                        {r.reply && <p className="site-myrefund-reply"><b>답변</b> {r.reply}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </>
  )
}

function RefundForm({ me, onDone }: { me: Me; onDone: () => void }) {
  const [orders, setOrders] = useState<RefundOrder[] | null>(null)
  const [jobId, setJobId] = useState<string>('')
  const [orderNote, setOrderNote] = useState('')
  const [reason, setReason] = useState('')
  const [detail, setDetail] = useState('')
  const [email, setEmail] = useState(me.email ?? '')
  const [phone, setPhone] = useState('')
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<RefundItem | null>(null)

  useEffect(() => {
    getRefundOrders().then(setOrders).catch(() => setOrders([]))
  }, [])

  if (done)
    return (
      <div className="site-done">
        <b>환불 요청을 접수했어요 (#{done.id})</b>
        <p>담당자가 확인하고 남겨 주신 연락처로 안내드릴게요. 처리 상황은 아래에서 볼 수 있어요.</p>
        <button className="btn ghost small" onClick={() => setDone(null)}>다른 주문도 요청하기</button>
      </div>
    )

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!jobId) return setError('환불할 주문을 골라 주세요.')
    if (jobId === 'other' && !orderNote.trim()) return setError('주문 내용을 적어 주세요.')
    if (!reason) return setError('환불 사유를 골라 주세요.')
    if (!detail.trim()) return setError('자세한 내용을 적어 주세요.')
    if (!email.trim() && !phone.trim()) return setError('연락받을 이메일이나 전화번호를 남겨 주세요.')
    if (!agree) return setError('환불 안내를 확인하고 동의해 주세요.')
    setBusy(true)
    createRefund({
      jobId: jobId === 'other' ? null : Number(jobId),
      orderNote: orderNote.trim(),
      reason,
      detail: detail.trim(),
      contactEmail: email.trim(),
      contactPhone: phone.trim(),
      agree,
    })
      .then((r) => {
        setDone(r)
        setJobId('')
        setOrderNote('')
        setReason('')
        setDetail('')
        setAgree(false)
        onDone()
      })
      .catch((err) => setError(err.message))
      .finally(() => setBusy(false))
  }

  return (
    <form className="site-form" onSubmit={submit}>
      <div className="site-field">
        <label htmlFor="rf-order">환불할 주문</label>
        <select id="rf-order" value={jobId} onChange={(e) => setJobId(e.target.value)}>
          <option value="">{orders === null ? '주문을 불러오는 중…' : '주문을 골라 주세요'}</option>
          {(orders ?? []).map((o) => (
            <option key={o.id} value={o.id}>{o.confirmedAt} · {o.label}</option>
          ))}
          <option value="other">목록에 없는 주문(게임 결제 등)</option>
        </select>
        {jobId === 'other' && (
          <input
            value={orderNote}
            maxLength={300}
            onChange={(e) => setOrderNote(e.target.value)}
            placeholder="결제 날짜, 상품, 금액, 게임 아이디 등을 적어 주세요"
          />
        )}
      </div>
      <div className="site-field">
        <span className="site-label">환불 사유</span>
        <div className="site-chips">
          {REFUND_REASONS.map((r) => (
            <button type="button" key={r} className={reason === r ? 'on' : ''} aria-pressed={reason === r} onClick={() => setReason(r)}>
              {r}
            </button>
          ))}
        </div>
      </div>
      <div className="site-field">
        <label htmlFor="rf-detail">자세한 내용</label>
        <textarea
          id="rf-detail"
          rows={6}
          maxLength={2000}
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          placeholder="어떤 점이 문제였는지 적어 주세요. 하자가 있다면 어느 페이지인지 알려 주시면 빨리 확인할 수 있어요."
        />
      </div>
      <div className="site-field-row">
        <div className="site-field">
          <label htmlFor="rf-email">이메일</label>
          <input id="rf-email" type="email" value={email} maxLength={120} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="site-field">
          <label htmlFor="rf-phone">전화번호</label>
          <input id="rf-phone" type="tel" value={phone} maxLength={30} onChange={(e) => setPhone(e.target.value)} placeholder="010-0000-0000" />
        </div>
      </div>
      <label className="site-check">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        환불 안내를 확인했어요. 제작에 들어간 주문은 환불이 제한될 수 있다는 점에 동의해요.
      </label>
      {error && <p className="lp-error">{error}</p>}
      <div className="site-form-actions">
        <button className="btn primary" disabled={busy}>{busy ? '접수하는 중…' : '환불 요청하기'}</button>
      </div>
    </form>
  )
}
