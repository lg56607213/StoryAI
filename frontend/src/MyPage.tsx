import { useEffect, useMemo, useState } from 'react'
import { apiUrl, deleteAccount, getMyBooks, getMyQuota, hideMyBook } from './api'
import type { Me, MyBook, MyQuota } from './api'

type Tab = 'books' | 'orders' | 'account'
const FILTERS = ['전체', '제작 중', '미리보기', '제작 완료'] as const
type Filter = (typeof FILTERS)[number]

/**
 * 고객 마이페이지 — 본인이 만든 동화책 이력과 주문 내역을 관리한다.
 * 좌측 프로필·메뉴 + 우측 상태 필터 목록 구성.
 */
export default function MyPage({
  me,
  onHome,
  onOpenBook,
  onStart,
  onLogout,
}: {
  me: Me
  onHome: () => void
  onOpenBook: (id: number) => void
  /** 새 동화 만들기. 새 주문을 쉬는 동안에는 없다. */
  onStart?: () => void
  onLogout: () => void
}) {
  const [tab, setTab] = useState<Tab>('books')
  const [filter, setFilter] = useState<Filter>('전체')
  const [books, setBooks] = useState<MyBook[]>([])
  const [quota, setQuota] = useState<MyQuota | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    Promise.all([getMyBooks(), getMyQuota()])
      .then(([b, q]) => {
        setBooks(b)
        setQuota(q)
        setError(null)
      })
      .catch((e) => setError(e?.message ?? '불러오기 실패'))
      .finally(() => setLoading(false))
  }, [])

  const orders = useMemo(() => books.filter((b) => b.confirmedAt), [books])
  const source = tab === 'orders' ? orders : books
  const shown = useMemo(
    () => (filter === '전체' ? source : source.filter((b) => b.stage === filter)),
    [source, filter],
  )

  async function onDelete(id: number) {
    if (!confirm('내 목록에서 삭제할까요? (주문 기록은 보관됩니다)')) return
    try {
      await hideMyBook(id)
      setBooks((prev) => prev.filter((b) => b.id !== id))
    } catch (e) {
      alert(String((e as Error).message ?? e))
    }
  }

  const initial = (me.name ?? me.email ?? '나').trim().charAt(0)
  const fmt = (s: string | null) =>
    s ? new Date(s).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' }) : ''

  return (
    <main className="app mypage">
      <div className="login-bar">
        <button className="btn ghost small" onClick={onHome}>← 홈</button>
        <span className="login-bar-spacer" />
        {onStart && <button className="btn ghost small" onClick={onStart}>+ 새 동화 만들기</button>}
      </div>

      <div className="mp-layout">
        {/* 좌측: 프로필 + 메뉴 */}
        <aside className="mp-side">
          <div className="mp-profile">
            <div className="mp-avatar">{initial}</div>
            <div className="mp-name">{me.name ?? me.email}</div>
            {me.email && <div className="mp-email">{me.email}</div>}
          </div>
          <nav className="mp-nav">
            <button className={tab === 'books' ? 'on' : ''} onClick={() => { setTab('books'); setFilter('전체') }}>
              내 동화책
            </button>
            <button className={tab === 'orders' ? 'on' : ''} onClick={() => { setTab('orders'); setFilter('전체') }}>
              주문 · 배송
            </button>
            <button className={tab === 'account' ? 'on' : ''} onClick={() => setTab('account')}>
              회원 탈퇴
            </button>
          </nav>
          <div className="mp-nav-foot">
            <button onClick={onLogout}>로그아웃</button>
          </div>
        </aside>

        {/* 우측: 목록 (회원 탈퇴 탭이면 탈퇴 안내) */}
        {tab === 'account' ? (
          <section className="mp-main">
            <AccountDelete onDone={onLogout} />
          </section>
        ) : (
        <section className="mp-main">
          {onStart && quota && quota.remaining >= 0 && (
            <div className="mp-quota">
              오늘 만들 수 있는 동화 <b>{quota.remaining}권</b> 남았어요
              <span className="muted small"> (하루 {quota.limit}권까지)</span>
            </div>
          )}

          <div className="mp-filters">
            {FILTERS.map((f) => (
              <button key={f} className={`chip ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
                {f}
              </button>
            ))}
          </div>

          {loading && <p className="muted center">불러오는 중…</p>}
          {error && <p className="error-text center">{error}</p>}

          {!loading && !error && shown.length === 0 && (
            <div className="mp-empty">
              <p className="muted">
                {tab === 'orders' ? '아직 주문한 동화책이 없어요.' : '아직 만든 동화책이 없어요.'}
              </p>
              {onStart && <button className="btn primary" onClick={onStart}>첫 동화 만들기</button>}
            </div>
          )}

          <ul className="mp-list">
            {shown.map((b) => (
              <li className="mp-item" key={b.id}>
                <button className="mp-item-main" onClick={() => onOpenBook(b.id)}>
                  <span className="mp-thumb">
                    {b.thumbnailUrl
                      ? <img src={apiUrl(b.thumbnailUrl)} alt="" loading="lazy" />
                      : <span className="mp-thumb-ph">📖</span>}
                  </span>
                  <span className="mp-info">
                    <span className="mp-title">{b.title ?? `${b.theme} 이야기`}</span>
                    <span className="mp-meta">
                      <span className={`mp-badge ${badgeClass(b.stage)}`}>{b.stage}</span>
                      {b.videoIncluded && <span className="mp-badge video">영상</span>}
                      {b.physicalBookRequested && <span className="mp-badge book">실물책</span>}
                      <span className="muted small">{fmt(b.createdAt)}</span>
                    </span>
                  </span>
                </button>
                <button className="mp-del" onClick={() => onDelete(b.id)} aria-label="삭제">🗑</button>
              </li>
            ))}
          </ul>
        </section>
        )}
      </div>
    </main>
  )
}

/** 회원 탈퇴: 지워지는 것·남는 것을 알려 주고, '탈퇴'를 직접 적어야 진행한다. */
function AccountDelete({ onDone }: { onDone: () => void }) {
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function submit() {
    if (word.trim() !== '탈퇴') {
      setErr("확인란에 '탈퇴'라고 적어 주세요.")
      return
    }
    setBusy(true)
    setErr(null)
    try {
      await deleteAccount(word.trim())
      setDone(true)
    } catch (e) {
      setErr(String((e as Error).message ?? e))
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="mp-delete">
        <h2>탈퇴가 끝났어요</h2>
        <p>그동안 투데이히어로를 이용해 주셔서 고맙습니다. 계정과 만든 동화책 자료를 지웠어요.</p>
        <button className="btn primary" onClick={onDone}>홈으로</button>
      </div>
    )
  }

  return (
    <div className="mp-delete">
      <h2>회원 탈퇴</h2>
      <p>탈퇴하면 아래 정보가 바로 지워지고 되살릴 수 없어요.</p>
      <ul>
        <li>계정 정보(이름, 이메일, 로그인 연결)</li>
        <li>올린 아이 사진, 아이 이름·이야기 내용, 만든 그림·PDF·영상, 녹음한 목소리</li>
        <li>구매하지 않은 미리보기 전부, 작성한 후기와 Q&amp;A 글, 본인인증 기록</li>
      </ul>
      <p className="muted small">
        구매한 주문은 「전자상거래 등에서의 소비자보호에 관한 법률」에 따라 주문번호·금액·결제일·받는 분·연락처·주소만
        5년 동안 따로 보관한 뒤 지워요. 환불 요청 기록은 3년 보관해요. 받은 PDF·영상은 탈퇴 전에 내려받아 두세요.
      </p>
      <p className="muted small">
        히어로 탐험대(게임) 계정은 따로예요. 게임의 계정 화면이나 보호자 페이지에서 지울 수 있어요.
      </p>
      <label className="mp-delete-confirm">
        계속하려면 <b>탈퇴</b>라고 적어 주세요
        <input value={word} onChange={(e) => setWord(e.target.value)} placeholder="탈퇴" autoComplete="off" />
      </label>
      {err && <p className="error-text">{err}</p>}
      <button className="btn danger" disabled={busy || word.trim() !== '탈퇴'} onClick={submit}>
        {busy ? '지우는 중…' : '탈퇴하기'}
      </button>
    </div>
  )
}

function badgeClass(stage: string) {
  if (stage === '제작 완료') return 'done'
  if (stage === '미리보기') return 'preview'
  if (stage === '실패') return 'fail'
  return 'running'
}
