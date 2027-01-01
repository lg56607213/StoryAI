import { useCallback, useEffect, useState } from 'react'
import { coinPayAction, getCoinPays, type CoinPay } from './api'

const won = (n: number) => `${n.toLocaleString('ko-KR')}원`
const state = (p: CoinPay) =>
  p.status === 'FAILED' ? '실패' : p.status === 'REFUNDED' ? `환불 (${p.refundedAt ?? '-'})`
    : p.refundRequestedAt ? `환불 접수 (${p.refundRequestedAt})` : '결제 완료'

/** 코인인베스트 결제(같은 키움페이 상점): 전액 환불과, 상점관리자에서 취소한 것 반영. */
export default function CoinPays() {
  const [list, setList] = useState<CoinPay[] | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const load = useCallback(() => {
    getCoinPays().then(setList).catch((e) => setMsg(e instanceof Error ? e.message : '불러오지 못했습니다.'))
  }, [])
  useEffect(load, [load])

  const run = async (p: CoinPay, action: 'refund' | 'refund-sync') => {
    const ask = action === 'refund'
      ? `${won(p.amount)}을 전액 환불합니다 (${p.product}). 결제 취소가 바로 진행됩니다. 계속할까요?`
      : '키움페이 상점관리자에서 이 결제를 이미 취소하셨나요?\n이 단추는 돈을 돌려주지 않고 장부에만 적습니다.'
    if (!window.confirm(ask)) return
    setBusy(p.id)
    setMsg(null)
    try {
      const r = await coinPayAction(p.id, action)
      setMsg(r.status === 'REFUNDED'
        ? '환불로 적었습니다. 이용 기간이나 충전금은 코인인베스트 관리자 화면에서 빼 주세요.'
        : '환불을 접수했습니다. 지금은 키움페이의 취소가능 금액이 모자라 서버가 하루 몇 번 다시 취소합니다.')
      load()
    } catch (e) {
      setMsg(e instanceof Error ? e.message : '처리하지 못했습니다.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="ad-panel">
      <h2>코인인베스트 결제 <span className="ad-count">최근 {list?.length ?? 0}건</span></h2>
      {msg && <p className="ad-note ad-strong">{msg}</p>}
      {!list || list.length === 0 ? <p className="ad-muted">{list ? '결제가 없습니다.' : '불러오는 중입니다.'}</p> : (
        <div className="ad-table-wrap"><table className="ad-table">
          <thead><tr><th>일시</th><th>계정</th><th>상품</th><th className="r">금액</th><th>상태</th><th>결제 수단</th><th>주문번호</th><th>처리</th></tr></thead>
          <tbody>{list.map((p) => (
            <tr key={p.id}>
              <td>{p.paidAt ?? '-'}</td><td className="strong">{p.login}</td><td>{p.product}</td><td className="r strong">{won(p.amount)}</td>
              <td className="adg-note">{state(p)}{p.note && <><br /><small className="ad-muted">{p.note}</small></>}</td>
              <td>{p.cardName ?? '-'}</td><td className="mono">{p.orderNo}</td>
              <td>
                {p.status === 'PAID' && <button className="ad-btn" disabled={busy === p.id} onClick={() => run(p, 'refund')}>{p.refundRequestedAt ? '지금 다시 취소' : '환불'}</button>}
                {p.refundRequestedAt && <button className="ad-btn" disabled={busy === p.id} onClick={() => run(p, 'refund-sync')}>환불 반영</button>}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <p className="ad-note">고객에게 1영업일 안에 환불한다고 안내되어 있습니다.</p>
    </div>
  )
}
