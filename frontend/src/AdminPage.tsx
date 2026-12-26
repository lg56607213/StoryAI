import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import './admin.css'
import AdminDashboard from './AdminDashboard'
import AdminSupport from './AdminSupport'
import {
  adminLogin,
  gamePaymentAction,
  gameMailReportAction,
  getAdminDashboard,
  getAdminSupportSummary,
  getGameRefundQuote,
  getMe,
  logout,
  type AdminDashboardData,
  type DashMailReport,
  type DashSource,
  type DashDaily,
} from './api'

/** todayhero.co.kr/admin — 관리자 전용 화면. 관리자 아이디·비밀번호로 따로 로그인한다. */
export default function AdminPage() {
  const [state, setState] = useState<'checking' | 'out' | 'in'>('checking')
  const [tab, setTab] = useState<'overview' | 'orders' | 'support'>('overview')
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
          <button className={tab === 'overview' ? 'on' : ''} onClick={() => setTab('overview')}>현황판</button>
          <button className={tab === 'orders' ? 'on' : ''} onClick={() => setTab('orders')}>제작·주문 관리</button>
          <button className={tab === 'support' ? 'on' : ''} onClick={() => setTab('support')}>
            고객센터{csCount > 0 && <span className="ads-count">{csCount}</span>}
          </button>
        </nav>
        <button className="ad-link" onClick={onLogout}>로그아웃</button>
      </header>
      {tab === 'overview' ? <Overview /> : tab === 'support' ? <AdminSupport /> : <AdminDashboard onHome={() => setTab('overview')} />}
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

const num = (n: number | null | undefined) => (n == null ? '-' : n.toLocaleString('ko-KR'))
const won = (n: number | null | undefined) => (n == null ? '-' : n.toLocaleString('ko-KR') + '원')

function Overview() {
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
        <Tile label="결제" value={won(data.payments.paidAmount)}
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
          <h2>날짜별 결제 금액</h2>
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
        <h2>게임 회원 <span className="ad-count">{g.available ? `${num(g.total)}명` : '읽지 못함'}</span></h2>
        {g.list.length === 0 ? (
          <p className="ad-muted">{g.available ? '아직 가입한 회원이 없습니다.' : '게임 서버에 연결되면 여기에 보입니다.'}</p>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>아이디</th><th>가입일</th><th className="r">캐릭터</th><th className="r">사진 캐릭터</th>
                  <th className="r">그린 그림</th><th className="r">충전 별</th><th>이야기 이용권</th><th>결제 회원</th><th>마지막으로 논 때</th>
                </tr>
              </thead>
              <tbody>
                {g.list.map((u) => (
                  <tr key={u.login}>
                    <td className="strong">{u.label || u.login}</td>
                    <td>{u.createdAt ?? '-'}</td>
                    <td className="r">{num(u.heroes)}</td>
                    <td className="r">{num(u.photoCharacters)}</td>
                    <td className="r">{num(u.drawn)}</td>
                    <td className="r">{num(u.paidStars ?? 0)}</td>
                    <td>{u.passUntil ? `${u.passUntil}까지` : '-'}</td>
                    <td>{u.premium ? '결제 회원' : '무료'}</td>
                    <td>{u.lastPlayedAt ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="ad-note">충전 별은 돈을 내고 받아 아직 쓰지 않은 별입니다. 결제 회원은 직접 켠 계정이고, 이야기 이용권과는 따로입니다.</p>
      </div>

      <SourcePanel list={g.sources ?? []} />

      <GamePayPanel gp={data.gamePayments} onChanged={() => load(days)} />

      <MailReportPanel list={data.game.mailReports} onChanged={() => load(days)} />

      <div className="ad-panel">
        <h2>결제 내역 <span className="ad-count">최근 {num(data.payments.recent.length)}건</span></h2>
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

const SRC_NAME: Record<string, string> = {
  direct: '직접 들어옴', before: '측정 전 가입', home: '홈페이지', naver: '네이버', instagram: '인스타그램', youtube: '유튜브', google: '구글', kakao: '카카오',
}

/** 어느 링크로 온 사람이 가입하고 결제했는지. 광고 주소 끝에 ?c=이름 을 붙이면 그 이름으로 나뉜다. */
function SourcePanel({ list }: { list: DashSource[] }) {
  return (
    <div className="ad-panel">
      <h2>게임 유입 <span className="ad-count">링크별 가입과 결제</span></h2>
      {list.length === 0 ? (
        <p className="ad-muted">아직 모인 기록이 없습니다.</p>
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>들어온 곳</th><th className="r">방문</th><th className="r">가입</th><th className="r">사진 캐릭터</th>
                <th className="r">잠긴 이야기 누름</th><th className="r">가게 열기</th><th className="r">결제한 사람</th><th className="r">가입 중 결제</th><th className="r">결제 금액</th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.src}>
                  <td className="strong">{SRC_NAME[s.src] ?? s.src}</td>
                  <td className="r">{num(s.visit)}</td>
                  <td className="r">{num(s.signups)}</td>
                  <td className="r">{num(s.photos)}</td>
                  <td className="r">{num(s.lock)}</td>
                  <td className="r">{num(s.store)}</td>
                  <td className="r">{num(s.payers)}</td>
                  <td className="r">{s.signups ? `${((s.payers / s.signups) * 100).toFixed(1)}%` : '-'}</td>
                  <td className="r">{num(s.won)}원</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="ad-note">
        광고마다 주소 끝에 이름을 붙이면 따로 셉니다. 예: game.todayhero.co.kr/?c=insta1 (영문 소문자, 숫자, -, _). 방문은 기기마다 하루 한 번만 세고,
        결제 금액은 환불을 뺀 값입니다.
      </p>
    </div>
  )
}

/** 게임 결제(별 충전 · 이야기 이용권): 건수·금액과 내역, 다시 지급·환불. */
const WHY: Record<string, string> = { bad: '나쁜 말', scary: '무섭거나 싫음', stranger: '모르는 사람', other: '다른 이유' }
/** 게임 친구 우편 신고 — 아이가 🚩 를 누르면 보낸 친구는 그 아이에게 바로 '받지 않기'가 된다. 여기서는 확인하거나, 보낸 아이의 친구 우편을 끈다. */
function MailReportPanel({ list, onChanged }: { list?: DashMailReport[]; onChanged: () => void }) {
  const [busy, setBusy] = useState<number | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  if (!list) return null
  const open = list.filter((r) => !r.handledAt).length
  const run = async (r: DashMailReport, op: 'done' | 'mute') => {
    if (op === 'mute' && !window.confirm(`${r.reportedNick ?? r.reported ?? '보낸 계정'}의 친구 우편을 끕니다(보내기·받기 모두). 계속할까요?`)) return
    setBusy(r.id)
    setMsg(null)
    try {
      await gameMailReportAction(r.id, op)
      setMsg(op === 'mute' ? '보낸 계정의 친구 우편을 껐습니다.' : '확인으로 처리했습니다.')
      onChanged()
    } catch (e) {
      setMsg(e instanceof Error ? e.message : '처리하지 못했습니다.')
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className="ad-panel">
      <h2>게임 우편 신고 <span className="ad-count">처리 안 함 {num(open)}건 · 최근 {num(list.length)}건</span></h2>
      {msg && <p className="ad-note ad-strong">{msg}</p>}
      {list.length === 0 ? (
        <p className="ad-muted">아직 신고가 없습니다.</p>
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr><th>신고 일시</th><th>이유</th><th>우편 내용</th><th>보낸 아이</th><th>신고한 아이</th><th>상태</th><th>처리</th></tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} className={r.handledAt ? '' : 'ad-error'}>
                  <td>{r.reportedAt ?? '-'}</td>
                  <td>{WHY[r.reason] ?? r.reason}</td>
                  <td>{r.sticker ?? ''} {r.body ?? ''}<br /><small className="ad-muted">보낸 때 {r.sentAt ?? '-'}</small></td>
                  <td className="strong">{r.reportedNick ?? '-'}<br /><small className="mono">{r.reported ?? '(삭제된 계정)'}</small>{r.reportedOff ? <small> · 우편 꺼짐</small> : null}</td>
                  <td>{r.reporterNick ?? '-'}<br /><small className="mono">{r.reporter}</small></td>
                  <td>{r.handledAt ? `${r.action === 'mute' ? '우편 끔' : '확인'} (${r.handledAt})` : '처리 안 함'}</td>
                  <td>
                    {!r.handledAt && <button className="ad-btn" disabled={busy === r.id} onClick={() => run(r, 'done')}>확인</button>}
                    {r.reported && !r.reportedOff && <button className="ad-btn" disabled={busy === r.id} onClick={() => run(r, 'mute')}>우편 끄기</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="ad-note">신고하면 보낸 아이는 신고한 아이에게 더는 우편을 못 보냅니다. 반복되거나 위험한 내용이면 ‘우편 끄기’로 보낸 계정의 친구 우편을 모두 끄고, 필요하면 보호자에게 연락하세요.</p>
    </div>
  )
}

function GamePayPanel({ gp, onChanged }: { gp: AdminDashboardData['gamePayments']; onChanged: () => void }) {
  const [busy, setBusy] = useState<number | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  if (!gp) return null

  const run = async (id: number, action: 'grant' | 'refund' | 'refund-sync') => {
    setBusy(id)
    setMsg(null)
    try {
      if (action === 'refund') {
        const q = await getGameRefundQuote(id)
        if (q.won <= 0) {
          setMsg(`환불할 수 없습니다: ${q.reason}`)
          return
        }
        const ok = window.confirm(
          `${won(q.won)}을 환불합니다 (결제 ${won(q.paidWon)}${q.stars ? `, 충전 별 ${num(q.stars)}개 회수` : ''}).\n${q.reason}\n\n카드 취소가 바로 진행됩니다. 계속할까요?`,
        )
        if (!ok) return
      }
      await gamePaymentAction(id, action)
      setMsg(action === 'grant' ? '다시 지급했습니다.' : action === 'refund' ? '환불했습니다.' : '환불을 게임에 반영했습니다.')
      onChanged()
    } catch (e) {
      setMsg(e instanceof Error ? e.message : '처리하지 못했습니다.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="ad-panel">
      <h2>게임 결제 <span className="ad-count">{num(gp.paidCount)}건 · {won(gp.paidAmount)}</span></h2>
      <dl className="ad-facts ad-facts-row">
        <div><dt>기간 내</dt><dd>{num(gp.periodCount)}건 · {won(gp.periodAmount)}</dd></div>
        <div><dt>환불</dt><dd>{num(gp.refundedCount)}건 · {won(gp.refundedAmount)}</dd></div>
        <div><dt>결제됐는데 지급 안 됨</dt><dd className={gp.ungranted ? 'ad-error' : ''}>{num(gp.ungranted)}건</dd></div>
      </dl>
      {msg && <p className="ad-note ad-strong">{msg}</p>}
      {gp.recent.length === 0 ? (
        <p className="ad-muted">아직 게임 결제가 없습니다.</p>
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>일시</th><th>아이디</th><th>상품</th><th className="r">금액</th><th>상태</th>
                <th className="r">환불</th><th>카드</th><th>주문번호</th><th>처리</th>
              </tr>
            </thead>
            <tbody>
              {gp.recent.map((p) => {
                const state = p.status === 'FAILED' ? '실패'
                  : p.status === 'REFUNDED' ? (p.refundSynced ? '환불' : '환불 (게임 반영 안 됨)')
                  : p.granted ? '결제 완료' : '미지급'
                return (
                  <tr key={p.id}>
                    <td>{p.paidAt ?? '-'}</td>
                    <td className="strong">{p.login}</td>
                    <td>{p.product}</td>
                    <td className="r strong">{won(p.amount)}</td>
                    <td title={p.note ?? undefined}>{state}</td>
                    <td className="r">{p.refundedAmount ? won(p.refundedAmount) : '-'}</td>
                    <td>{p.cardName ?? '-'}</td>
                    <td className="mono">{p.orderNo}</td>
                    <td>
                      {p.status === 'PAID' && !p.granted && (
                        <button className="ad-btn" disabled={busy === p.id} onClick={() => run(p.id, 'grant')}>다시 지급</button>
                      )}
                      {p.status === 'PAID' && p.granted && (
                        <button className="ad-btn" disabled={busy === p.id} onClick={() => run(p.id, 'refund')}>환불</button>
                      )}
                      {p.status === 'REFUNDED' && !p.refundSynced && (
                        <button className="ad-btn" disabled={busy === p.id} onClick={() => run(p.id, 'refund-sync')}>게임에 반영</button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="ad-note">
        환불 기준 — 충전 별: 쓰지 않고 남은 충전 별만큼 환불(하나도 쓰지 않았으면 전액). 이야기 이용권: 결제 후 7일 안이고
        이용권으로 연 이야기가 없을 때만 전액. 금액은 게임 서버가 계산하며 결제 금액을 넘지 않습니다.
      </p>
    </div>
  )
}

function Tile({ label, value, unit, sub, foot }: { label: string; value: string; unit?: string; sub: string; foot: string }) {
  return (
    <div className="ad-tile">
      <span className="ad-tile-label">{label}</span>
      <span className="ad-tile-value">{value}{unit && <small>{unit}</small>}</span>
      <span className="ad-tile-sub">{sub}</span>
      <span className="ad-tile-foot">{foot}</span>
    </div>
  )
}

type SeriesKey = 'siteSignups' | 'gameSignups' | 'payAmount'
interface Series { key: SeriesKey; label: string; color: string }

/** 날짜별 막대 그래프(여러 계열이면 쌓아서). 막대에 올리면 그날 숫자를 보여 준다. */
function BarChart({ daily, series, format, extra }: {
  daily: DashDaily[]
  series: Series[]
  format: (n: number) => string
  extra?: (d: DashDaily) => string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const wrap = useRef<HTMLDivElement>(null)
  // 날이 많으면 주 단위로 묶어 막대가 실처럼 가늘어지지 않게 한다.
  const buckets = useMemo(() => {
    const size = daily.length > 120 ? 7 : 1
    const out: { from: string; to: string; d: DashDaily }[] = []
    for (let i = 0; i < daily.length; i += size) {
      const part = daily.slice(i, i + size)
      const sum: DashDaily = { date: part[0].date, siteSignups: 0, gameSignups: 0, books: 0, payCount: 0, payAmount: 0 }
      for (const p of part) {
        sum.siteSignups += p.siteSignups; sum.gameSignups += p.gameSignups; sum.books += p.books
        sum.payCount += p.payCount; sum.payAmount += p.payAmount
      }
      out.push({ from: part[0].date, to: part[part.length - 1].date, d: sum })
    }
    return out
  }, [daily])

  const totalOf = (d: DashDaily) => series.reduce((s, x) => s + d[x.key], 0)
  const max = Math.max(1, ...buckets.map((b) => totalOf(b.d)))
  const top = niceMax(max)
  const W = 640, H = 210, L = 8, R = 8, T = 20, B = 22
  const step = (W - L - R) / buckets.length
  const bw = Math.max(2, Math.min(28, step - 2))
  const y = (v: number) => T + (H - T - B) * (1 - v / top)
  const empty = buckets.every((b) => totalOf(b.d) === 0)
  const label = (s: string) => s.slice(5).replace('-', '.')
  const h = hover != null ? buckets[hover] : null

  return (
    <div className="ad-chart" ref={wrap}>
      {series.length > 1 && (
        <div className="ad-legend">
          {series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.label}</span>)}
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${series.map((s) => s.label).join(', ')} 날짜별 막대 그래프. 최대 ${format(max)}`}
        onMouseLeave={() => setHover(null)}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={y(top * f)} y2={y(top * f)} className="ad-gridline" />
            {f > 0 && <text x={L} y={y(top * f) - 3} className="ad-axis">{format(Math.round(top * f))}</text>}
          </g>
        ))}
        {buckets.map((b, i) => {
          const x = L + step * i + (step - bw) / 2
          let acc = 0
          return (
            <g key={b.from}>
              {series.map((s) => {
                const v = b.d[s.key]
                if (v <= 0) return null
                const y1 = y(acc + v), y0 = y(acc)
                acc += v
                const hgt = Math.max(1, y0 - y1 - (acc > v ? 2 : 0))
                return <rect key={s.key} x={x} y={y1} width={bw} height={hgt} rx={Math.min(3, bw / 2)} fill={s.color}
                  opacity={hover == null || hover === i ? 1 : 0.45} />
              })}
              <rect x={L + step * i} y={T} width={step} height={H - T - B} fill="transparent"
                onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
            </g>
          )
        })}
        <text x={L} y={H - 6} className="ad-axis">{label(buckets[0].from)}</text>
        <text x={W - R} y={H - 6} className="ad-axis" textAnchor="end">{label(buckets[buckets.length - 1].to)}</text>
      </svg>
      {empty && <p className="ad-chart-empty">이 기간에는 기록이 없습니다.</p>}
      {h && (
        <div className="ad-tip" style={{ left: `${Math.min(82, Math.max(18, ((hover! + 0.5) / buckets.length) * 100))}%` }}>
          <b>{h.from === h.to ? h.from : `${h.from} ~ ${h.to}`}</b>
          {series.map((s) => (
            <span key={s.key}><i style={{ background: s.color }} />{s.label} {format(h.d[s.key])}</span>
          ))}
          {extra && <span>{extra(h.d)}</span>}
        </div>
      )}
    </div>
  )
}

function niceMax(v: number) {
  if (v <= 4) return 4
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  for (const m of [1, 2, 4, 5, 10]) if (v <= m * p) return m * p
  return 10 * p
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
