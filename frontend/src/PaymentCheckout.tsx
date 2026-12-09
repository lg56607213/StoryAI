import { useEffect, useState } from 'react'
import { preparePayment, checkCoupon, payFree, getIdentityStatus, certifyIdentity } from './api'
import type { JobResponse, CouponCheck, IdentityStatus, PayMethod } from './api'
import LegalModal, { type LegalDoc } from './Legal'

/**
 * 결제 화면. 주문 요약 + 결제수단 + 쿠폰 + 약관·환불 규정 동의 + 결제하기.
 * - 쿠폰 적용 시 서버에서 할인율·최종금액을 확정한다(클라이언트 금액 신뢰 금지).
 * - 100% 쿠폰 등으로 최종 0원이면 결제창 없이 "무료로 받기"로 바로 제작 시작(onProceed).
 * - 유료(0원 아님)는 키움페이 결제창(페이지 링크 — 결제수단별 JSP)으로 폼 전송. CPID 미설정 시 결제 불가.
 */
export default function PaymentCheckout({
  job,
  ready,
  methods,
  onProceed,
}: {
  job: JobResponse
  ready: boolean
  methods: PayMethod[]
  onProceed: (job: JobResponse) => void
}) {
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [legal, setLegal] = useState<LegalDoc | null>(null)
  const [couponInput, setCouponInput] = useState('')
  const [coupon, setCoupon] = useState<CouponCheck | null>(null)
  const [couponBusy, setCouponBusy] = useState(false)
  const [method, setMethod] = useState<string>(methods[0]?.code ?? 'CARD')
  useEffect(() => {
    if (methods.length && !methods.some((m) => m.code === method)) setMethod(methods[0].code)
  }, [methods, method])
  // 본인인증 스위치가 켜져 있고 아직 인증하지 않은 회원은 결제 전에 본인인증부터 한다 (꺼져 있으면 아무 일도 없다).
  const [idv, setIdv] = useState<IdentityStatus | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(() => {
    getIdentityStatus().then(setIdv).catch(() => setIdv(null))
  }, [])
  const needIdentity = !!idv && idv.required && !idv.verified

  async function onIdentity() {
    setError(null)
    setNotice(null)
    if (!idv?.configured || !idv.impCode) {
      setError('본인인증은 준비 중이에요. 조금만 기다려 주세요.')
      return
    }
    setBusy(true)
    try {
      if (await certifyIdentity(idv.impCode)) {
        setIdv({ ...idv, verified: true })
        setNotice('본인인증이 끝났어요. 결제하기를 눌러 주세요.')
      } else {
        setError('본인인증을 마치지 못했어요. 다시 해 주세요.')
      }
    } catch (e) {
      setError(String((e as Error).message ?? e))
    } finally {
      setBusy(false)
    }
  }

  const baseAmount = job.priceKrw ?? 0
  const finalAmount = coupon?.valid ? coupon.finalAmount : baseAmount
  const isFree = finalAmount <= 0
  const tierLabel =
    job.physicalBookRequested ? 'PDF + 영상 + 실물책'
      : job.videoIncluded ? 'PDF + 읽어주는 영상'
        : 'PDF'
  const isVaccount = method === 'VACCOUNT'

  async function applyCoupon() {
    if (!couponInput.trim()) return
    setError(null)
    setCouponBusy(true)
    try {
      const r = await checkCoupon(job.id, couponInput.trim())
      setCoupon(r)
      if (!r.valid) setError(r.message || '사용할 수 없는 쿠폰이에요.')
    } catch (e) {
      setError(String((e as Error).message ?? e))
    } finally {
      setCouponBusy(false)
    }
  }

  function requireAgree(): boolean {
    if (!agree) {
      setError('진행을 위해 구매 조건·환불 규정에 동의해 주세요.')
      return false
    }
    return true
  }

  // 유료 결제 → 키움페이 결제창으로 폼 전송(쿠폰 적용된 금액).
  // PC는 팝업(TYPE=P)에서 열어야 카드사 인증창이 뜬다. 모바일은 현재창(TYPE=M)으로 이동.
  // 팝업은 반드시 클릭 제스처 안에서 먼저 열어야 팝업차단을 피한다(크기는 결제수단별 값으로 나중에 맞춘다).
  async function onPay() {
    if (!requireAgree()) return
    if (needIdentity) return onIdentity()
    setError(null)
    setBusy(true)

    const isMobile = /Android|iPhone|iPad|iPod|IEMobile|Mobile/i.test(navigator.userAgent)
    const payType: 'M' | 'P' = isMobile ? 'M' : 'P'
    let payWin: Window | null = null
    if (payType === 'P') {
      payWin = window.open('', 'KIWOOMPAY', 'width=580,height=560,scrollbars=yes,resizable=yes')
      if (!payWin) {
        setError('결제 팝업이 차단되었어요. 브라우저의 팝업 차단을 해제한 뒤 다시 시도해 주세요.')
        setBusy(false)
        return
      }
    }

    try {
      const { action, fields, popup } = await preparePayment(
        job.id, payType, coupon?.valid ? couponInput.trim() : undefined, method,
      )
      if (payWin && popup) {
        try { payWin.resizeTo(popup.w + 20, popup.h + 60) } catch { /* 브라우저가 막아도 그대로 진행 */ }
      }
      const form = document.createElement('form')
      form.method = 'POST'
      form.action = action
      // 통합결제 LINK(/pay/linkEnc: 네이버페이·삼성페이·애플페이)는 받은 값을 EUC-KR 로 읽는다.
      // UTF-8 로 보내면 결제창 상품명이 "蹂? 100媛?" 처럼 깨지므로 그 주소로 갈 때만 EUC-KR 로 보낸다.
      form.acceptCharset = /\/pay\/linkEnc/.test(action) ? 'EUC-KR' : 'UTF-8'
      form.target = payType === 'P' ? 'KIWOOMPAY' : '_self' // P: 팝업창으로 / M: 현재창으로
      Object.entries(fields).forEach(([k, v]) => {
        const input = document.createElement('input')
        input.type = 'hidden'
        input.name = k
        input.value = String(v)
        form.appendChild(input)
      })
      document.body.appendChild(form)
      form.submit()
      if (payType === 'P') {
        // 팝업으로 보냈으니 현재 화면은 다시 조작 가능(결제 완료는 팝업→부모창 메시지로 처리).
        form.remove()
        setBusy(false)
      }
    } catch (e) {
      if (payWin) payWin.close()
      setError(String((e as Error).message ?? e))
      setBusy(false)
    }
  }

  // 0원(100% 쿠폰) → 결제 없이 바로 제작 시작.
  async function onFree() {
    if (!requireAgree()) return
    setError(null)
    setBusy(true)
    try {
      const updated = await payFree(job.id, couponInput.trim())
      onProceed(updated)
    } catch (e) {
      setError(String((e as Error).message ?? e))
      setBusy(false)
    }
  }

  return (
    <div className="pay">
      <div className="check">💳</div>
      <h2>결제하기</h2>
      <p className="muted">아래 내용으로 진행해요. 결제(또는 무료 쿠폰)가 완료되면 완성본 제작이 시작됩니다.</p>

      <div className="pay-summary">
        <div className="pay-row">
          <span>상품</span>
          <b>{job.generatedTitle ?? '우리 아이 동화책'}</b>
        </div>
        <div className="pay-row">
          <span>구성</span>
          <b>
            {tierLabel}
            {job.bookPages
              ? job.bookLanguage === 'KO_EN'
                ? ` · ${job.bookPages}장면 · ${job.bookPages * 2}쪽 (왼쪽 한글, 오른쪽 영어)`
                : ` · ${job.bookPages}페이지`
              : ''}
          </b>
        </div>
        {job.physicalBookRequested && (
          <div className="pay-row">
            <span>배송</span>
            <b>실물 하드커버 배송 (PDF·영상도 함께 제공)</b>
          </div>
        )}
        {coupon?.valid && (
          <div className="pay-row">
            <span>쿠폰 할인</span>
            <b className="coupon-off">-{coupon.discountPercent}% ({(baseAmount - finalAmount).toLocaleString()}원)</b>
          </div>
        )}
        <div className="pay-row total">
          <span>최종 결제 금액</span>
          <b>
            {coupon?.valid && finalAmount !== baseAmount && (
              <span className="pay-strike">{baseAmount.toLocaleString()}원 </span>
            )}
            {finalAmount.toLocaleString()}원 <span className="muted small">(VAT 포함)</span>
          </b>
        </div>
      </div>

      {/* 결제수단(키움페이 계약 수단만 서버가 내려준다) */}
      {!isFree && methods.length > 0 && (
        <div className="pay-methods">
          <label className="field-label">결제 수단</label>
          <div className="pay-method-row" role="radiogroup" aria-label="결제 수단">
            {methods.map((m) => (
              <button
                key={m.code}
                type="button"
                role="radio"
                aria-checked={method === m.code}
                className={`pay-method ${method === m.code ? 'on' : ''}`}
                onClick={() => setMethod(m.code)}
                disabled={busy}
              >
                {m.label}
              </button>
            ))}
          </div>
          {isVaccount && (
            <p className="muted small pay-method-note">
              가상계좌는 입금이 확인된 뒤 제작이 시작돼요. 입금 계좌는 결제창과 결제 뒤 돌아오는 화면에서 볼 수 있어요.
            </p>
          )}
          {method === 'MOBILE' && (
            <p className="muted small pay-method-note">휴대폰 결제는 통신사 한도 안에서 가능하고, 다음 달 통신요금에 합산돼요.</p>
          )}
        </div>
      )}

      {/* 쿠폰 입력 */}
      <div className="coupon-box">
        <label className="field-label">쿠폰 코드 <span className="muted small">(있으면 입력)</span></label>
        <div className="coupon-row">
          <input
            className="text"
            placeholder="쿠폰 코드"
            value={couponInput}
            onChange={(e) => {
              setCouponInput(e.target.value.toUpperCase())
              setCoupon(null)
            }}
          />
          <button className="btn ghost" onClick={applyCoupon} disabled={couponBusy || !couponInput.trim()}>
            {couponBusy ? '확인 중…' : '적용'}
          </button>
        </div>
        {coupon?.valid && <p className="coupon-ok">✅ {coupon.message}</p>}
      </div>

      <div className="pay-policy">
        <b>취소·환불 규정</b>
        <ul>
          <li>본 상품은 고객 요청에 따라 개별 제작되는 <b>주문제작 상품</b>입니다.</li>
          <li><b>제작(전체 생성) 시작 전</b>에는 100% 환불됩니다.</li>
          <li>제작이 시작된 이후에는 <b>주문제작 상품 특성상 청약철회가 제한</b>될 수 있습니다(전자상거래법 제17조).</li>
          <li>실물 하드커버는 <b>인쇄 전</b>까지 취소·환불이 가능합니다.</li>
          <li>제작·배송 하자 시 관계 법령에 따라 교환·환불해 드립니다.</li>
        </ul>
      </div>

      <label className="pay-agree">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>
          <button type="button" className="linklike" onClick={() => setLegal('terms')}>이용약관</button>·
          <button type="button" className="linklike" onClick={() => setLegal('privacy')}>개인정보처리방침</button>
          {' '}및 위 취소·환불 규정을 확인하였으며 결제에 동의합니다.
        </span>
      </label>

      {needIdentity && <p className="muted small center">결제하기 전에 보호자 본인인증을 한 번 해 주세요. 결제하기를 누르면 인증 창이 열려요.</p>}
      {notice && <p className="muted small center">{notice}</p>}
      {error && <p className="error-text center">{error}</p>}

      {isFree ? (
        <button className="btn primary pay-btn" onClick={onFree} disabled={busy || !agree}>
          {busy ? '처리 중…' : '무료로 받기 (0원)'}
        </button>
      ) : ready ? (
        <button className="btn primary pay-btn" onClick={onPay} disabled={busy || !agree}>
          {busy ? '결제창 여는 중…' : isVaccount ? `${finalAmount.toLocaleString()}원 입금 계좌 받기` : `${finalAmount.toLocaleString()}원 결제하기`}
        </button>
      ) : (
        <>
          <button className="btn primary pay-btn" disabled title="PG 심사/설정 완료 후 활성화됩니다">
            {`${finalAmount.toLocaleString()}원 결제하기`}
          </button>
          <p className="muted small center">
            결제 시스템 준비 중입니다. (PG 심사 완료 후 카드 결제가 활성화됩니다)
          </p>
        </>
      )}
      {!agree && <p className="muted small center">※ 위 약관에 동의해야 진행할 수 있어요.</p>}

      {legal && <LegalModal doc={legal} onClose={() => setLegal(null)} />}
    </div>
  )
}
