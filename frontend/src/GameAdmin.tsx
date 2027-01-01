import { useCallback, useEffect, useRef, useState } from 'react'
import { BarChart, Tile } from './adminParts'
import { num, won } from './adminFormat'
import { byChannel, channelOf, linkOf, sourceLabel, type SourceSum } from './gameSource'
import {
  gameMailReportAction,
  gamePaymentAction,
  getAdminDashboard,
  getGameAdmin,
  getGameRefundQuote,
  type AdminDashboardData,
  type DashMailReport,
  type DashSource,
  type DashSourceDay,
  type GameAccess,
  type GameAdminData,
  type GameMember,
  type GamePay,
} from './api'

type View = 'dash' | 'members' | 'source' | 'pay' | 'access' | 'etc'
const VIEWS: [View, string][] = [['dash', '대시보드'], ['members', '가입 회원'], ['source', '유입 경로'], ['pay', '결제'], ['access', '최근 접속'], ['etc', '신고']]
const HOW: Record<string, string> = { signup: '가입', login: '로그인', open: '게임 열기' }

/** 'yyyy-MM-dd'(한국 날짜)에서 n 일 전. 서버가 주는 'yyyy.MM.dd HH:mm' 과 글자 그대로 견줄 수 있다. */
const daysBefore = (today: string, n: number) => new Date(Date.parse(today) - n * 86400000).toISOString().slice(0, 10).replaceAll('-', '.')
const since = (at: string | null, day: string) => !!at && at >= day
const nameOf = (u: { login: string; label?: string | null }) => u.label || u.login || '(삭제된 계정)'
const payState = (p: GamePay) =>
  p.status === 'FAILED' ? '실패'
    : p.status === 'READY' ? '결제 안 끝남'
    : p.status === 'REFUNDED' ? (p.refundSynced ? '환불' : '환불 (게임 반영 안 됨)')
    : p.granted ? '결제 완료' : '미지급'

/** 엑셀에서 바로 열리는 CSV 내려받기. 수식으로 읽힐 수 있는 칸은 앞에 ' 를 붙인다. */
function saveCsv(name: string, rows: (string | number | null | undefined)[][]) {
  const cell = (v: string | number | null | undefined) => {
    const s = v == null ? '' : String(v)
    return `"${(typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`
  }
  const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** 관리자 '히어로 탐험대' 탭: 가입한 회원, 결제, 최근 접속을 본다. */
export default function GameAdmin() {
  const [view, setView] = useState<View>('dash')
  const [days, setDays] = useState(30)
  const [data, setData] = useState<GameAdminData | null>(null)
  const [extra, setExtra] = useState<AdminDashboardData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [who, setWho] = useState<GameMember | null>(null)

  const load = useCallback((d: number) => {
    setLoading(true)
    setError(null)
    getGameAdmin(d)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : '불러오지 못했습니다.'))
      .finally(() => setLoading(false))
    // 유입과 우편 신고는 현황판 집계에 있다. 못 읽어도 나머지는 보인다.
    getAdminDashboard(d).then(setExtra).catch(() => setExtra(null))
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

  const m = data.members
  const openReports = extra?.game.mailReports?.filter((r) => !r.handledAt).length ?? 0
  return (
    <section className={`ad-body ${loading ? 'ad-loading' : ''}`}>
      <nav className="adg-tabs" aria-label="히어로 탐험대 메뉴">
        {VIEWS.map(([k, label]) => (
          <button key={k} className={view === k ? 'on' : ''} aria-current={view === k ? 'page' : undefined} onClick={() => setView(k)}>
            {label}{k === 'etc' && openReports > 0 && <span className="ads-count">{openReports}</span>}
          </button>
        ))}
      </nav>
      <div className="ad-filter">
        {view === 'dash' && (
          <div className="ad-seg" role="group" aria-label="기간">
            {[7, 30, 90].map((d) => <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d}일</button>)}
          </div>
        )}
        <span className="ad-muted">{data.generatedAt} 기준</span>
        <button className="ad-link" onClick={() => load(days)}>새로 고침</button>
      </div>
      {error && <div className="ad-panel ad-error">불러오지 못했습니다: {error}</div>}
      {!m.available && (
        <div className="ad-panel ad-warn">게임 서버의 회원 자료를 읽지 못했습니다({m.error}). 결제는 그대로 보입니다.</div>
      )}
      {view === 'dash' && <Dash data={data} onView={setView} onMember={setWho} />}
      {view === 'members' && <Members data={data} onMember={setWho} />}
      {view === 'pay' && <Pays data={data} onChanged={() => load(days)} />}
      {view === 'access' && <Access data={data} onMember={setWho} />}
      {view === 'etc' && (extra
        ? <MailReportPanel list={extra.game.mailReports} onChanged={() => load(days)} />
        : <div className="ad-panel ad-muted">신고를 읽지 못했습니다.</div>)}
      {view === 'source' && (extra?.game.available
        ? <SourcePanel total={extra.game.sources ?? []} days={extra.game.sourceDays ?? []} today={data.today} />
        : <div className="ad-panel ad-muted">{loading ? '불러오는 중…' : '유입 경로를 읽지 못했습니다.'}</div>)}
      {who && <MemberDialog member={who} data={data} onClose={() => setWho(null)} />}
    </section>
  )
}

function Dash({ data, onView, onMember }: { data: GameAdminData; onView: (v: View) => void; onMember: (m: GameMember) => void }) {
  const { members: m, payments: p, daily } = data
  const today = daysBefore(data.today, 0), week = daysBefore(data.today, 6)
  const last = daily[daily.length - 1]
  const sum = (k: 'signups' | 'payCount' | 'payAmount') => daily.reduce((s, d) => s + d[k], 0)
  const count = (fn: (u: GameMember) => boolean) => (m.available ? num(m.list.filter(fn).length) : '-')
  const seen = [...m.list].filter((u) => u.seenAt).sort((a, b) => b.seenAt!.localeCompare(a.seenAt!))
  return (
    <>
      <div className="ad-tiles">
        <Tile label="가입 회원" value={m.available ? num(m.list.length) : '-'} unit="명"
          sub={`오늘 +${m.available ? num(last.signups) : '-'}`} foot={`최근 ${data.days}일 +${m.available ? num(sum('signups')) : '-'}`} />
        <Tile label="오늘 접속" value={count((u) => since(u.seenAt, today))} unit="명"
          sub={`최근 7일 ${count((u) => since(u.seenAt, week))}명`} foot={`가입 회원 ${m.available ? num(m.list.length) : '-'}명 중`} />
        <Tile label="결제" value={won(p.amount)}
          sub={`${num(p.count)}건 · 환불 ${won(p.refundedAmount)} 뺀 금액`} foot={`최근 ${data.days}일 ${num(sum('payCount'))}건 ${won(sum('payAmount'))}`} />
        <Tile label="이용권 회원" value={count((u) => !!u.passUntil)} unit="명"
          sub={`한 번이라도 결제한 회원 ${count((u) => u.payCount > 0)}명`} foot={`결제됐는데 지급 안 됨 ${num(p.ungranted)}건`} />
      </div>
      <div className="ad-grid2">
        <div className="ad-panel"><h2>날짜별 가입</h2>
          <BarChart daily={daily} series={[{ key: 'signups', label: '가입', color: 'var(--ad-s2)' }]} format={(n) => `${num(n)}명`} /></div>
        <div className="ad-panel"><h2>날짜별 결제 금액</h2>
          <BarChart daily={daily} series={[{ key: 'payAmount', label: '결제 금액', color: 'var(--ad-s1)' }]} format={won} extra={(d) => `${num(d.payCount)}건`} /></div>
      </div>
      <div className="ad-grid2">
        <div className="ad-panel">
          <h2>최근 가입 <button className="ad-link" onClick={() => onView('members')}>모두 보기</button></h2>
          <MiniList rows={m.list.slice(0, 5).map((u) => ({ key: u.login, name: nameOf(u), at: u.createdAt, go: () => onMember(u) }))} empty="아직 가입한 회원이 없습니다." />
        </div>
        <div className="ad-panel">
          <h2>최근 접속 <button className="ad-link" onClick={() => onView('access')}>모두 보기</button></h2>
          <MiniList rows={seen.slice(0, 5).map((u) => ({ key: u.login, name: nameOf(u), at: u.seenAt, go: () => onMember(u) }))} empty="아직 접속 기록이 없습니다." />
        </div>
      </div>
      <div className="ad-panel">
        <h2>최근 결제 <button className="ad-link" onClick={() => onView('pay')}>모두 보기</button></h2>
        <MiniList rows={p.list.slice(0, 5).map((x) => ({ key: x.orderNo, name: `${nameOf(memberOf(data, x.login))} · ${x.product} · ${won(x.amount)}${x.status === 'REFUNDED' ? ' (환불)' : ''}`, at: x.paidAt }))} empty="아직 결제가 없습니다." />
      </div>
    </>
  )
}

const memberOf = (data: GameAdminData, login: string): { login: string; label?: string | null } => data.members.list.find((u) => u.login === login) ?? { login }

function MiniList({ rows, empty }: { rows: { key: string; name: string; at: string | null; go?: () => void }[]; empty: string }) {
  if (rows.length === 0) return <p className="ad-muted">{empty}</p>
  return (
    <ul className="adg-mini">
      {rows.map((r) => (
        <li key={r.key}>{r.go ? <button className="adg-name" onClick={r.go}>{r.name}</button> : <span>{r.name}</span>}<time>{r.at ?? '-'}</time></li>
      ))}
    </ul>
  )
}

type Filter = 'all' | 'paid' | 'pass' | 'week' | 'away'
function Members({ data, onMember }: { data: GameAdminData; onMember: (m: GameMember) => void }) {
  const [q, setQ] = useState('')
  const [f, setF] = useState<Filter>('all')
  const [from, setFrom] = useState('')
  const channels = [...new Set(data.members.list.map((u) => channelOf(u.source)))].sort()
  const week = daysBefore(data.today, 6), month = daysBefore(data.today, 29)
  const text = q.trim().toLowerCase()
  const list = data.members.list.filter((u) =>
    (!from || channelOf(u.source) === from) &&
    (!text || nameOf(u).toLowerCase().includes(text) || u.login.includes(text)) &&
    (f === 'all' || (f === 'paid' && u.payCount > 0) || (f === 'pass' && !!u.passUntil)
      || (f === 'week' && since(u.seenAt, week)) || (f === 'away' && !since(u.seenAt, month))))
  const excel = () => saveCsv(`히어로탐험대_회원_${data.today}.csv`, [
    ['계정', '가입 방법', '가입일', '마지막 접속', '마지막 로그인', '캐릭터', '남은 충전 별', '이용권 끝', '결제 건수', '결제 금액(환불 뺌)', '들어온 곳'],
    ...list.map((u) => [nameOf(u), u.provider, u.createdAt, u.seenAt, u.loginAt, u.heroes, u.paidStars, u.passUntil, u.payCount, u.paidAmount, sourceLabel(u.source)]),
  ])
  return (
    <div className="ad-panel">
      <h2>가입 회원 <span className="ad-count">{num(list.length)}명</span></h2>
      <div className="adg-find">
        <input type="search" placeholder="아이디 찾기" aria-label="아이디 찾기" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="회원 거르기" value={f} onChange={(e) => setF(e.target.value as Filter)}>
          <option value="all">전체</option><option value="paid">결제한 회원</option><option value="pass">이용권 있음</option>
          <option value="week">최근 7일 접속</option><option value="away">30일 넘게 접속 안 함</option>
        </select>
        <select aria-label="들어온 곳 거르기" value={from} onChange={(e) => setFrom(e.target.value)}>
          <option value="">들어온 곳 전체</option>{channels.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button className="ad-btn" onClick={excel} disabled={list.length === 0}>엑셀로 받기</button>
      </div>
      {list.length === 0 ? <p className="ad-muted">해당하는 회원이 없습니다.</p> : (
        <div className="ad-table-wrap adg-tall">
          <table className="ad-table">
            <thead><tr><th>계정</th><th>마지막 접속</th><th>가입일</th><th>들어온 곳</th><th>가입 방법</th><th className="r">오늘 논 시간</th><th className="r">캐릭터</th>
              <th className="r">남은 충전 별</th><th>이용권</th><th className="r">결제</th></tr></thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.login}>
                  <td><button className="adg-name" onClick={() => onMember(u)}>{nameOf(u)}</button></td>
                  <td>{u.seenAt ?? '-'}</td><td>{u.createdAt ?? '-'}</td><td>{sourceLabel(u.source)}</td><td>{u.provider}</td>
                  <td className="r">{u.todayMinutes ? `${num(u.todayMinutes)}분` : '-'}</td>
                  <td className="r">{num(u.heroes)}</td><td className="r">{num(u.paidStars)}</td>
                  <td>{u.passUntil ? `${u.passUntil.slice(0, 10)}까지` : u.premium ? '직접 켠 계정' : '-'}</td>
                  <td className="r">{u.payCount ? `${num(u.payCount)}건 · ${won(u.paidAmount)}` : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="ad-note">계정을 누르면 그 회원의 결제와 접속 기록이 보입니다. 간편가입 계정은 메일 앞부분을 가려서 보여 줍니다. 계정을 지운 회원은 목록에서 빠지고 결제 기록만 남습니다. 결제 금액은 환불을 뺀 값입니다.</p>
    </div>
  )
}

function Access({ data, onMember }: { data: GameAdminData; onMember: (m: GameMember) => void }) {
  const m = data.members
  const seen = [...m.list].sort((a, b) => (b.seenAt ?? '').localeCompare(a.seenAt ?? ''))
  return (
    <>
      <div className="ad-panel">
        <h2>날짜별 접속 회원</h2>
        <BarChart daily={data.daily} series={[{ key: 'visitors', label: '접속 회원', color: 'var(--ad-s2)' }]} format={(n) => `${num(n)}명`} />
        <p className="ad-note">{m.since ? `${m.since}부터 센 숫자입니다. 그 전 날짜는 0으로 보입니다.` : '아직 모인 접속 기록이 없습니다.'}</p>
      </div>
      <div className="ad-grid2">
        <div className="ad-panel">
          <h2>회원별 마지막 접속 <span className="ad-count">{num(seen.length)}명</span></h2>
          {seen.length === 0 ? <p className="ad-muted">아직 회원이 없습니다.</p> : (
            <div className="ad-table-wrap adg-tall"><table className="ad-table">
              <thead><tr><th>계정</th><th>마지막 접속</th><th>마지막 로그인</th></tr></thead>
              <tbody>{seen.map((u) => (
                <tr key={u.login}><td><button className="adg-name" onClick={() => onMember(u)}>{nameOf(u)}</button></td><td>{u.seenAt ?? '-'}</td><td>{u.loginAt ?? '-'}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
        <div className="ad-panel">
          <h2>접속 기록 <span className="ad-count">최근 {num(m.access.length)}건</span></h2>
          <AccessTable rows={m.access} />
        </div>
      </div>
      <p className="ad-note">마지막 접속은 로그인, 놀이, 캐릭터 저장 중 가장 늦은 때입니다. 접속 기록은 한 회원이 30분 안에 다시 열면 한 번으로 세고, 90일이 지나면 지웁니다. IP와 기기 정보는 남기지 않습니다. 가입하지 않고 게스트로 논 사람은 나오지 않습니다.</p>
    </>
  )
}

function AccessTable({ rows, plain }: { rows: GameAccess[]; plain?: boolean }) {
  if (rows.length === 0) return <p className="ad-muted">아직 접속 기록이 없습니다.</p>
  return (
    <div className="ad-table-wrap adg-tall"><table className="ad-table">
      <thead><tr><th>일시</th>{!plain && <th>계정</th>}<th>방법</th></tr></thead>
      <tbody>{rows.map((a, i) => <tr key={i}><td>{a.at}</td>{!plain && <td className="strong">{nameOf(a)}</td>}<td>{HOW[a.how] ?? a.how}</td></tr>)}</tbody>
    </table></div>
  )
}

/** 회원 한 명의 결제와 접속 기록 */
function MemberDialog({ member: u, data, onClose }: { member: GameMember; data: GameAdminData; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  const pays = data.payments.list.filter((p) => p.login === u.login)
  return (
    <dialog ref={ref} className="adg-dialog" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close() }} aria-label={`${nameOf(u)} 회원 내역`}>
      <div>
        <header><h2>{nameOf(u)}</h2><button className="ad-btn" onClick={() => ref.current?.close()}>닫기</button></header>
        <dl className="ad-facts">
          <div><dt>가입</dt><dd>{u.createdAt ?? '-'} · {u.provider}</dd></div>
          <div><dt>들어온 곳</dt><dd>{sourceLabel(u.source)}</dd></div>
          <div><dt>마지막 접속</dt><dd>{u.seenAt ?? '-'}</dd></div>
          <div><dt>캐릭터</dt><dd>{num(u.heroes)}명 (사진 {num(u.photoCharacters)}명)</dd></div>
          <div><dt>이용권</dt><dd>{u.passUntil ? `${u.passUntil}까지` : '-'}</dd></div>
          <div><dt>남은 충전 별</dt><dd>{num(u.paidStars)}개</dd></div>
          <div><dt>결제 합계(환불 뺌)</dt><dd>{won(u.paidAmount)}</dd></div>
        </dl>
        <h3>결제</h3>
        {pays.length === 0 ? <p className="ad-muted">결제가 없습니다.</p> : (
          <div className="ad-table-wrap"><table className="ad-table"><thead><tr><th>일시</th><th>상품</th><th className="r">금액</th><th>상태</th></tr></thead>
            <tbody>{pays.map((p) => <tr key={p.orderNo}><td>{p.paidAt ?? '-'}</td><td>{p.product}</td><td className="r">{won(p.amount)}</td><td>{payState(p)}</td></tr>)}</tbody></table></div>
        )}
        <h3>접속 기록</h3>
        <AccessTable plain rows={data.members.access.filter((a) => a.login === u.login)} />
      </div>
    </dialog>
  )
}

/** 게임 결제(별 충전 · 이야기 이용권): 내역, 다시 지급, 환불, 끝나지 않은 결제. */
function Pays({ data, onChanged }: { data: GameAdminData; onChanged: () => void }) {
  const gp = data.payments
  const [busy, setBusy] = useState<number | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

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

  const account = (login: string) => nameOf(memberOf(data, login))
  const excel = () => saveCsv(`히어로탐험대_결제_${data.today}.csv`, [
    ['결제 일시', '계정', '상품', '금액', '상태', '환불 금액', '환불 일시', '결제 수단', '주문번호'],
    ...gp.list.map((p) => [p.paidAt, account(p.login), p.product, p.amount, payState(p), p.refundedAmount, p.refundedAt, p.cardName, p.orderNo]),
  ])
  return (
    <>
    <div className="ad-panel">
      <h2>게임 결제 <span className="ad-count">{num(gp.count)}건 · {won(gp.amount)}</span></h2>
      <dl className="ad-facts ad-facts-row">
        <div><dt>환불</dt><dd>{num(gp.refundedCount)}건 · {won(gp.refundedAmount)}</dd></div>
        <div><dt>결제됐는데 지급 안 됨</dt><dd className={gp.ungranted ? 'ad-error' : ''}>{num(gp.ungranted)}건</dd></div>
      </dl>
      <div className="adg-find"><button className="ad-btn" onClick={excel} disabled={gp.list.length === 0}>엑셀로 받기</button></div>
      {msg && <p className="ad-note ad-strong">{msg}</p>}
      {gp.list.length === 0 ? (
        <p className="ad-muted">아직 게임 결제가 없습니다.</p>
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>일시</th><th>계정</th><th>상품</th><th className="r">금액</th><th>상태</th>
                <th className="r">환불</th><th>결제 수단</th><th>주문번호</th><th>처리</th>
              </tr>
            </thead>
            <tbody>
              {gp.list.map((p) => {
                const id = p.id
                return (
                  <tr key={p.orderNo}>
                    <td>{p.paidAt ?? '-'}</td>
                    <td className="strong">{account(p.login)}</td>
                    <td>{p.product}</td>
                    <td className="r strong">{won(p.amount)}</td>
                    <td className="adg-note">{payState(p)}{p.note && <><br /><small className="ad-muted">{p.note}</small></>}</td>
                    <td className="r">{p.refundedAmount ? won(p.refundedAmount) : '-'}</td>
                    <td>{p.cardName ?? '-'}</td>
                    <td className="mono">{p.orderNo}</td>
                    <td>
                      {p.store && <span className="ad-muted">스토어에서 환불</span>}
                      {id != null && p.status === 'PAID' && !p.granted && (
                        <button className="ad-btn" disabled={busy === id} onClick={() => run(id, 'grant')}>다시 지급</button>
                      )}
                      {id != null && p.status === 'PAID' && p.granted && (
                        <button className="ad-btn" disabled={busy === id} onClick={() => run(id, 'refund')}>환불</button>
                      )}
                      {id != null && p.status === 'REFUNDED' && !p.refundSynced && (
                        <button className="ad-btn" disabled={busy === id} onClick={() => run(id, 'refund-sync')}>게임에 반영</button>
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
    <div className="ad-panel">
      <h2>끝나지 않은 결제 <span className="ad-count">최근 {gp.unfinishedDays}일 {num(gp.unfinished.length)}건</span></h2>
      {gp.unfinished.length === 0 ? <p className="ad-muted">없습니다.</p> : (
        <div className="ad-table-wrap"><table className="ad-table">
          <thead><tr><th>시작한 때</th><th>계정</th><th>상품</th><th className="r">금액</th><th>상태</th><th>주문번호</th></tr></thead>
          <tbody>{gp.unfinished.map((p) => (
            <tr key={p.orderNo}><td>{p.createdAt ?? '-'}</td><td className="strong">{account(p.login)}</td><td>{p.product}</td><td className="r">{won(p.amount)}</td>
              <td className="adg-note">{payState(p)}{p.note && <><br /><small className="ad-muted">{p.note}</small></>}</td><td className="mono">{p.orderNo}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      <p className="ad-note">결제창만 열고 닫았거나 승인되지 않은 주문입니다. 매출에 들어가지 않습니다.</p>
    </div>
    </>
  )
}

const SRC_LINKS: [string, string][] = [
  ['인스타 프로필 링크', 'https://game.todayhero.co.kr/?c=instagram'],
  ['유튜브 채널 링크', 'https://game.todayhero.co.kr/?c=youtube'],
  ['영상이나 글에 글자로 적을 주소(인스타)', 'game.todayhero.co.kr/insta'],
  ['영상이나 글에 글자로 적을 주소(유튜브)', 'game.todayhero.co.kr/youtube'],
  ['네이버 블로그', 'https://game.todayhero.co.kr/?c=blog'],
  ['카카오톡으로 보낼 때', 'https://game.todayhero.co.kr/?c=kakao'],
]
const RANGES: [number, string][] = [[1, '오늘'], [7, '7일'], [30, '30일'], [90, '90일'], [0, '전체']]

/** 어디서 온 사람이 가입하고 결제했는지. 채널로 묶고, 누르면 편별 링크가 펼쳐진다. */
function SourcePanel({ total, days, today }: { total: DashSource[]; days: DashSourceDay[]; today: string }) {
  const [range, setRange] = useState(0)
  const [open, setOpen] = useState<string | null>(null)
  const from = range ? daysBefore(today, range - 1).replaceAll('.', '-') : ''
  const list = byChannel(range ? days.filter((d) => d.day >= from) : total)
  const cells = (r: SourceSum) => (
    <>
      <td className="r">{num(r.visit)}</td><td className="r strong">{num(r.signups)}</td>
      <td className="r">{num(r.payers)}</td><td className="r">{won(r.won)}</td>
    </>
  )
  return (
    <>
      <div className="ad-panel">
        <h2>어디서 보고 왔는지 <span className="ad-count">채널별 방문, 가입, 결제</span></h2>
        <div className="ad-seg adg-range" role="group" aria-label="기간">
          {RANGES.map(([n, label]) => <button key={n} className={range === n ? 'on' : ''} aria-pressed={range === n} onClick={() => setRange(n)}>{label}</button>)}
        </div>
        {list.length === 0 ? <p className="ad-muted">이 기간에 모인 기록이 없습니다.</p> : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead><tr><th>들어온 곳</th><th className="r">방문</th><th className="r">가입</th><th className="r">결제한 사람</th><th className="r">결제 금액</th></tr></thead>
              <tbody>
                {list.map((c) => {
                  const more = c.links.length > 1 || linkOf(c.links[0].src) !== c.links[0].src
                  return [
                    <tr key={c.channel}>
                      <td className="strong">{more
                        ? <button className="adg-name" aria-expanded={open === c.channel} onClick={() => setOpen(open === c.channel ? null : c.channel)}>{c.channel} {open === c.channel ? '▴' : '▾'}</button>
                        : c.channel}</td>
                      {cells(c)}
                    </tr>,
                    ...(more && open === c.channel ? c.links.map((l) => <tr key={l.src} className="adg-sub"><td>{linkOf(l.src)}</td>{cells(l)}</tr>) : []),
                  ]
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="ad-note">
          방문은 기기마다 하루 한 번만 셉니다. 가입 경로는 1월 5일(개인정보처리방침 시행일)부터 적으므로 그 전 회원은 &lsquo;기록 없음&rsquo;입니다.
          1월 1일까지 대표와 지인이 써 본 계정과 방문은 &lsquo;시험 회원&rsquo;으로 따로 묶습니다.
          링크를 누르지 않고 주소를 직접 친 사람은 어디서 봤는지 알 수 없어 &lsquo;직접 입력&rsquo;에 들어갑니다. 결제 금액은 환불을 뺀 값입니다.
        </p>
      </div>
      <div className="ad-panel">
        <h2>곳마다 넣을 주소</h2>
        <div className="ad-table-wrap"><table className="ad-table"><tbody>
          {SRC_LINKS.map(([where, url]) => <tr key={url}><td>{where}</td><td className="mono">{url}</td></tr>)}
        </tbody></table></div>
        <p className="ad-note">새로 올리는 곳에는 주소 끝에 ?c=이름(영문 소문자, 숫자)을 붙이면 따로 셉니다. 릴스는 reel1, 쇼츠는 yt1 처럼 편 번호를 붙입니다.</p>
      </div>
    </>
  )
}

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
