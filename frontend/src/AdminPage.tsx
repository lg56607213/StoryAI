import { useCallback, useEffect, useState } from 'react'
import './App.css'
import './admin.css'
import AdminDashboard from './AdminDashboard'
import AdminSupport from './AdminSupport'
import GameAdmin from './GameAdmin'
import { BarChart, Tile } from './adminParts'
import { num, won } from './adminFormat'
import {
  adminLogin,
  getAdminDashboard,
  getAdminSupportSummary,
  getMe,
  logout,
  type AdminDashboardData,
} from './api'

type AdminTab = 'overview' | 'game' | 'orders' | 'support'
/** /admin/game 으로 바로 들어오면 '히어로 탐험대' 탭을 연다. */
const tabFromPath = (): AdminTab => (/^\/admin\/game(\/|$)/.test(window.location.pathname) ? 'game' : 'overview')

/** todayhero.co.kr/admin — 관리자 전용 화면. 관리자 아이디·비밀번호로 따로 로그인한다. */
export default function AdminPage() {
  const [state, setState] = useState<'checking' | 'out' | 'in'>('checking')
  const [tab, setTab] = useState<AdminTab>(tabFromPath)
  const [csCount, setCsCount] = useState(0)

  useEffect(() => {
    document.title = 'TodayHero 관리자'
    getMe()
      .then((me) => setState(me.isAdmin ? 'in' : 'out'))
      .catch(() => setState('out'))
  }, [])

  // 고객센터 탭 배지: 답변 안 한 질문 + 처리 안 한 환불 요청.
  useEffect(() => {
    if (state !== 'in') return
    getAdminSupportSummary()
      .then((s) => setCsCount(s.unansweredQna + s.openRefunds))
      .catch(() => setCsCount(0))
  }, [state, tab])

  const openTab = (t: AdminTab) => {
    setTab(t)
    window.history.replaceState(null, '', t === 'game' ? '/admin/game' : '/admin')
  }

  const onLogout = async () => {
    await logout().catch(() => {})
    setState('out')
  }

  if (state === 'checking') {
    return <main className="ad-root"><p className="ad-muted ad-center">확인하는 중…</p></main>
  }
  if (state === 'out') {
    return <AdminLogin onDone={() => setState('in')} />
  }
  return (
    <main className="ad-root">
      <header className="ad-top">
        <a className="ad-brand" href="/"><img className="ad-brand-rainbow" src="/brand/rainbow.svg" alt="" aria-hidden="true" />TodayHero <span>관리자</span></a>
        <nav className="ad-tabs" aria-label="관리자 메뉴">
          <button className={tab === 'overview' ? 'on' : ''} onClick={() => openTab('overview')}>현황판</button>
          <button className={tab === 'game' ? 'on' : ''} onClick={() => openTab('game')}>히어로 탐험대</button>
          <button className={tab === 'orders' ? 'on' : ''} onClick={() => openTab('orders')}>제작·주문 관리</button>
          <button className={tab === 'support' ? 'on' : ''} onClick={() => openTab('support')}>
            고객센터{csCount > 0 && <span className="ads-count">{csCount}</span>}
          </button>
        </nav>
        <button className="ad-link" onClick={onLogout}>로그아웃</button>
      </header>
      {tab === 'overview' ? <Overview onGame={() => openTab('game')} /> : tab === 'game' ? <GameAdmin /> : tab === 'support' ? <AdminSupport /> : <AdminDashboard onHome={() => openTab('overview')} />}
    </main>
  )
}

function AdminLogin({ onDone }: { onDone: () => void }) {
  const [id, setId] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await adminLogin(id, pw)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : '로그인하지 못했습니다.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="ad-root ad-login-wrap">
      <form className="ad-login" onSubmit={submit}>
        <img className="ad-login-logo" src="/brand/todayhero-logo.svg" alt="TodayHero" />
        <h1>관리자</h1>
        <p className="ad-muted">관리자 계정으로 로그인해 주세요.</p>
        <label htmlFor="ad-id">아이디</label>
        <input id="ad-id" autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} autoFocus />
        <label htmlFor="ad-pw">비밀번호</label>
        <input id="ad-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        {error && <p className="ad-error" role="alert">{error}</p>}
        <button className="ad-primary" disabled={busy || !id || !pw}>{busy ? '확인하는 중…' : '로그인'}</button>
      </form>
    </main>
  )
}

function Overview({ onGame }: { onGame: () => void }) {
  const [days, setDays] = useState(30)
  const [data, setData] = useState<AdminDashboardData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback((d: number) => {
    setLoading(true)
    setError(null)
    getAdminDashboard(d)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : '불러오지 못했습니다.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load(days) }, [days, load])

  if (!data) {
    return (
      <section className="ad-body">
        {error
          ? <div className="ad-panel ad-error">불러오지 못했습니다: {error} <button className="ad-link" onClick={() => load(days)}>다시 시도</button></div>
          : <p className="ad-muted ad-center">불러오는 중…</p>}
      </section>
    )
  }

  const g = data.game
  const period = `최근 ${data.days}일`
  const memberTotal = data.site.total + (g.total ?? 0)

  return (
    <section className={`ad-body ${loading ? 'ad-loading' : ''}`}>
      <div className="ad-filter">
        <div className="ad-seg" role="group" aria-label="기간">
          {[7, 30, 90, 365].map((d) => (
            <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>
              {d === 365 ? '1년' : `${d}일`}
            </button>
          ))}
        </div>
        <span className="ad-muted">{data.from} ~ {data.to} · {data.generatedAt} 기준</span>
        <button className="ad-link" onClick={() => load(days)}>새로 고침</button>
        <button className="ad-link" onClick={onGame}>게임 회원 · 결제 · 접속은 히어로 탐험대 탭에서 보기</button>
      </div>
      {error && <div className="ad-panel ad-error">불러오지 못했습니다: {error}</div>}
      {!g.available && (
        <div className="ad-panel ad-warn">게임 서버의 집계를 읽지 못했습니다({g.error}). 게임 회원·캐릭터 숫자는 빠져 있습니다.</div>
      )}

      <div className="ad-tiles">
        <Tile label="회원 가입" value={num(memberTotal)} unit="명"
          sub={`홈페이지 ${num(data.site.total)} · 게임 ${g.available ? num(g.total) : '-'}`}
          foot={`${period} +${num(data.site.period + (g.period ?? 0))} · 오늘 +${num(data.site.today + (g.today ?? 0))}`} />
        <Tile label="게임 캐릭터" value={g.available ? num(g.characters) : '-'} unit="명"
          sub={`사진으로 그린 캐릭터 ${g.available ? num(g.photoCharacters) : '-'}`}
          foot={`게임 결제 회원 ${g.available ? num(g.premium) : '-'}명`} />
        <Tile label="책 결제" value={won(data.payments.paidAmount)}
          sub={`${num(data.payments.paidCount)}건 결제 완료`}
          foot={`${period} ${num(data.payments.periodCount)}건 ${won(data.payments.periodAmount)} · 오늘 ${num(data.payments.todayCount)}건`} />
        <Tile label="책 생성" value={num(data.books.total)} unit="권"
          sub={`판매 ${num(data.books.soldCount)}권 · ${won(data.books.soldAmount)}`}
          foot={`${period} ${num(data.books.period)}권 · 오늘 ${num(data.books.today)}권 · 완성 ${num(data.books.completed)}`} />
      </div>

      <div className="ad-grid2">
        <div className="ad-panel">
          <h2>날짜별 회원 가입</h2>
          <BarChart
            daily={data.daily}
            series={[
              { key: 'siteSignups', label: '홈페이지', color: 'var(--ad-s1)' },
              { key: 'gameSignups', label: '게임', color: 'var(--ad-s2)' },
            ]}
            format={(n) => `${num(n)}명`}
          />
        </div>
        <div className="ad-panel">
          <h2>날짜별 책 결제 금액</h2>
          <BarChart
            daily={data.daily}
            series={[{ key: 'payAmount', label: '결제 금액', color: 'var(--ad-s1)' }]}
            format={won}
            extra={(d) => `${num(d.payCount)}건 · 책 생성 ${num(d.books)}권`}
          />
        </div>
      </div>

      <div className="ad-grid2">
        <div className="ad-panel">
          <h2>팔린 책의 주제</h2>
          <RankList
            rows={data.themes.filter((t) => t.sold > 0).map((t) => ({
              label: t.label, tag: t.group, value: t.sold, text: `${num(t.sold)}권 · ${won(t.amount)}`,
            }))}
            empty="아직 팔린 책이 없습니다."
          />
          <h3>만든 책의 주제 (미리보기 포함)</h3>
          <RankList
            rows={data.themes.filter((t) => t.created > 0).sort((a, b) => b.created - a.created).slice(0, 10).map((t) => ({
              label: t.label, tag: t.group, value: t.created, text: `${num(t.created)}권`,
            }))}
            empty="아직 만든 책이 없습니다."
            quiet
          />
        </div>
        <div className="ad-panel">
          <h2>팔린 상품 구성</h2>
          <RankList
            rows={data.products.map((p) => ({ label: p.label, value: p.sold, text: `${num(p.sold)}건 · ${won(p.amount)}` }))}
            empty="아직 결제가 없습니다."
          />
          <h3>결제 상태</h3>
          <dl className="ad-facts">
            <div><dt>결제 완료</dt><dd>{num(data.payments.paidCount)}건 · {won(data.payments.paidAmount)}</dd></div>
            <div><dt>취소·환불</dt><dd>{num(data.payments.canceledCount)}건 · {won(data.payments.canceledAmount)}</dd></div>
            <div><dt>결제창만 열고 끝내지 않음</dt><dd>{num(data.payments.readyCount)}건</dd></div>
            <div><dt>결제 실패</dt><dd>{num(data.payments.failedCount)}건</dd></div>
          </dl>
          <h3>홈페이지 가입 경로</h3>
          <dl className="ad-facts">
            {data.site.byProvider.length === 0 && <div><dt>가입자 없음</dt><dd>-</dd></div>}
            {data.site.byProvider.map((p) => (
              <div key={p.provider}><dt>{p.provider}</dt><dd>{num(p.count)}명</dd></div>
            ))}
          </dl>
        </div>
      </div>

      <div className="ad-panel">
        <h2>책 결제 내역 <span className="ad-count">최근 {num(data.payments.recent.length)}건</span></h2>
        {data.payments.recent.length === 0 ? (
          <p className="ad-muted">아직 결제가 없습니다.</p>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>일시</th><th className="r">금액</th><th>상태</th><th>주제</th><th>상품</th>
                  <th>책 제목</th><th>구매 계정</th><th>카드</th><th>주문번호</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.recent.map((p) => (
                  <tr key={p.orderNo}>
                    <td>{p.at ?? '-'}</td>
                    <td className="r strong">{won(p.amount)}</td>
                    <td>{p.status === 'PAID' ? '결제 완료' : '취소'}</td>
                    <td>{p.theme ?? '-'}</td>
                    <td>{p.product ?? '-'}</td>
                    <td>{p.title ?? '-'}</td>
                    <td>{p.buyer ?? '-'}</td>
                    <td>{p.card ?? '-'}</td>
                    <td className="mono">{p.orderNo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <details className="ad-panel">
        <summary>날짜별 숫자 표로 보기</summary>
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr><th>날짜</th><th className="r">홈페이지 가입</th><th className="r">게임 가입</th><th className="r">책 생성</th><th className="r">결제 건수</th><th className="r">결제 금액</th></tr>
            </thead>
            <tbody>
              {[...data.daily].reverse().map((d) => (
                <tr key={d.date} className={d.siteSignups + d.gameSignups + d.books + d.payCount === 0 ? 'dim' : ''}>
                  <td>{d.date}</td>
                  <td className="r">{num(d.siteSignups)}</td>
                  <td className="r">{num(d.gameSignups)}</td>
                  <td className="r">{num(d.books)}</td>
                  <td className="r">{num(d.payCount)}</td>
                  <td className="r">{won(d.payAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}

function RankList({ rows, empty, quiet }: {
  rows: { label: string; tag?: string; value: number; text: string }[]
  empty: string
  quiet?: boolean
}) {
  if (rows.length === 0) return <p className="ad-muted">{empty}</p>
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className={`ad-rank ${quiet ? 'quiet' : ''}`}>
      {rows.map((r) => (
        <li key={r.label}>
          <span className="ad-rank-label">{r.label}{r.tag && <em>{r.tag}</em>}</span>
          <span className="ad-rank-bar"><i style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <span className="ad-rank-text">{r.text}</span>
        </li>
      ))}
    </ul>
  )
}
