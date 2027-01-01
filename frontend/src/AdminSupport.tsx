import { useEffect, useState } from 'react'
import CoinPays from './CoinPays'
import {
  answerAdminQna,
  deleteAdminNotice,
  getAdminRefunds,
  getAdminSupportPosts,
  saveAdminNotice,
  setAdminPostHidden,
  updateAdminRefund,
  type RefundItem,
  type RefundStatus,
  type SupportPost,
} from './api'

/** 관리자 > 고객센터: 질문 답변, 환불 요청 처리, 공지사항 쓰기. */
export default function AdminSupport() {
  const [sub, setSub] = useState<'qna' | 'refund' | 'coin' | 'notice'>('qna')
  return (
    <section className="ad-section ads">
      <div className="ads-tabs">
        <button className={sub === 'qna' ? 'on' : ''} onClick={() => setSub('qna')}>Q&A 답변</button>
        <button className={sub === 'refund' ? 'on' : ''} onClick={() => setSub('refund')}>환불 요청</button>
        <button className={sub === 'coin' ? 'on' : ''} onClick={() => setSub('coin')}>코인인베스트 결제</button>
        <button className={sub === 'notice' ? 'on' : ''} onClick={() => setSub('notice')}>공지사항</button>
      </div>
      {sub === 'qna' ? <QnaAdmin /> : sub === 'refund' ? <RefundAdmin /> : sub === 'coin' ? <CoinPays /> : <NoticeAdmin />}
    </section>
  )
}

function QnaAdmin() {
  const [items, setItems] = useState<SupportPost[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = () => getAdminSupportPosts('QNA').then((p) => setItems(p.items)).catch((e) => setError(e.message))
  useEffect(() => {
    load()
  }, [])
  if (error) return <p className="ad-error">{error}</p>
  if (!items) return <p className="ad-muted">불러오는 중…</p>
  if (items.length === 0) return <p className="ad-muted">아직 들어온 질문이 없습니다.</p>
  return (
    <div className="ads-list">
      {items.map((q) => <QnaItem key={q.id} q={q} onChanged={load} />)}
    </div>
  )
}

function QnaItem({ q, onChanged }: { q: SupportPost; onChanged: () => void }) {
  const [answer, setAnswer] = useState(q.answer ?? '')
  const [busy, setBusy] = useState(false)
  const save = () => {
    setBusy(true)
    answerAdminQna(q.id, answer).then(onChanged).catch((e) => alert(e.message)).finally(() => setBusy(false))
  }
  const toggleHidden = () => {
    setAdminPostHidden(q.id, !q.hidden).then(onChanged).catch((e) => alert(e.message))
  }
  return (
    <article className={`ads-card${q.hidden ? ' hidden' : ''}`}>
      <header>
        <span className={`ads-badge ${q.answered ? 'ok' : 'wait'}`}>{q.answered ? '답변완료' : '답변대기'}</span>
        <span className="ads-cat">{q.category}</span>
        <b>{q.title}</b>
        {q.secret && <span className="ad-muted"> · 비밀글</span>}
        {q.hidden && <span className="ad-muted"> · 숨김</span>}
        <span className="ads-meta">{q.authorName} · {q.createdAt}</span>
      </header>
      <p className="ads-body">{q.content}</p>
      <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={4} placeholder="답변을 적어 주세요. 비우고 저장하면 답변이 지워집니다." />
      <div className="ads-actions">
        <button className="ad-link" onClick={toggleHidden}>{q.hidden ? '다시 보이기' : '숨기기'}</button>
        <button className="ads-primary" onClick={save} disabled={busy}>{busy ? '저장 중…' : '답변 저장'}</button>
      </div>
    </article>
  )
}

const STATUS: { v: RefundStatus; label: string }[] = [
  { v: 'RECEIVED', label: '접수' },
  { v: 'REVIEWING', label: '확인 중' },
  { v: 'DONE', label: '처리 완료' },
  { v: 'REJECTED', label: '환불 불가' },
]

function RefundAdmin() {
  const [items, setItems] = useState<RefundItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = () => getAdminRefunds().then(setItems).catch((e) => setError(e.message))
  useEffect(() => {
    load()
  }, [])
  if (error) return <p className="ad-error">{error}</p>
  if (!items) return <p className="ad-muted">불러오는 중…</p>
  if (items.length === 0) return <p className="ad-muted">아직 들어온 환불 요청이 없습니다.</p>
  return (
    <div className="ads-list">
      <p className="ad-muted">실제 결제 취소는 결제사(키움페이) 관리 화면에서 한 뒤, 여기서 상태를 "처리 완료"로 바꾸고 안내 문구를 남겨 주세요. 고객은 환불 요청 화면에서 상태와 안내를 봅니다.</p>
      {items.map((r) => <RefundRow key={r.id} r={r} onChanged={load} />)}
    </div>
  )
}

function RefundRow({ r, onChanged }: { r: RefundItem; onChanged: () => void }) {
  const [status, setStatus] = useState<RefundStatus>(r.status)
  const [reply, setReply] = useState(r.reply ?? '')
  const [busy, setBusy] = useState(false)
  const save = () => {
    setBusy(true)
    updateAdminRefund(r.id, status, reply).then(onChanged).catch((e) => alert(e.message)).finally(() => setBusy(false))
  }
  return (
    <article className="ads-card">
      <header>
        <span className={`ads-badge s-${r.status.toLowerCase()}`}>{STATUS.find((s) => s.v === r.status)?.label}</span>
        <b>#{r.id} {r.orderSummary}</b>
        <span className="ads-meta">{r.createdAt}</span>
      </header>
      <dl className="ads-dl">
        <dt>요청자</dt><dd>{r.authorName} ({r.authorIdentity})</dd>
        <dt>연락처</dt><dd>{[r.contactEmail, r.contactPhone].filter(Boolean).join(' / ') || '-'}</dd>
        <dt>사유</dt><dd>{r.reason}</dd>
        {r.jobId && (<><dt>주문 번호</dt><dd>{r.jobId}</dd></>)}
      </dl>
      <p className="ads-body">{r.detail}</p>
      <div className="ads-row">
        <select value={status} onChange={(e) => setStatus(e.target.value as RefundStatus)}>
          {STATUS.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
        </select>
        <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="고객에게 보일 안내 (예: 12/12 카드 취소 완료, 3~5영업일 내 반영)" />
        <button className="ads-primary" onClick={save} disabled={busy}>{busy ? '저장 중…' : '저장'}</button>
      </div>
    </article>
  )
}

function NoticeAdmin() {
  const [items, setItems] = useState<SupportPost[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<SupportPost | 'new' | null>(null)
  const load = () => getAdminSupportPosts('NOTICE').then((p) => setItems(p.items)).catch((e) => setError(e.message))
  useEffect(() => {
    load()
  }, [])

  if (editing) {
    return (
      <NoticeEditor
        post={editing === 'new' ? null : editing}
        onDone={() => {
          setEditing(null)
          load()
        }}
      />
    )
  }
  return (
    <div className="ads-list">
      <div className="ads-actions start">
        <button className="ads-primary" onClick={() => setEditing('new')}>새 공지 쓰기</button>
      </div>
      {error && <p className="ad-error">{error}</p>}
      {!items ? (
        <p className="ad-muted">불러오는 중…</p>
      ) : items.length === 0 ? (
        <p className="ad-muted">올린 공지가 없습니다.</p>
      ) : (
        items.map((n) => (
          <article key={n.id} className={`ads-card${n.hidden ? ' hidden' : ''}`}>
            <header>
              {n.pinned && <span className="ads-badge ok">고정</span>}
              <span className="ads-cat">{n.category}</span>
              <b>{n.title}</b>
              {n.hidden && <span className="ad-muted"> · 숨김</span>}
              <span className="ads-meta">{n.createdAt} · 조회 {n.views}</span>
            </header>
            <div className="ads-actions">
              <button className="ad-link" onClick={() => setEditing(n)}>고치기</button>
              <button className="ad-link" onClick={() => setAdminPostHidden(n.id, !n.hidden).then(load)}>
                {n.hidden ? '다시 보이기' : '숨기기'}
              </button>
              <button
                className="ad-link danger"
                onClick={() => {
                  if (confirm(`"${n.title}" 공지를 지울까요? 되돌릴 수 없습니다.`)) deleteAdminNotice(n.id).then(load)
                }}
              >
                지우기
              </button>
            </div>
          </article>
        ))
      )}
    </div>
  )
}

function NoticeEditor({ post, onDone }: { post: SupportPost | null; onDone: () => void }) {
  const [category, setCategory] = useState(post?.category ?? '공지')
  const [title, setTitle] = useState(post?.title ?? '')
  const [content, setContent] = useState(post?.content ?? '')
  const [pinned, setPinned] = useState(post?.pinned ?? false)
  const [busy, setBusy] = useState(false)
  const save = () => {
    if (!title.trim() || !content.trim()) return alert('제목과 내용을 입력해 주세요.')
    setBusy(true)
    saveAdminNotice({ category, title: title.trim(), content: content.trim(), pinned }, post?.id)
      .then(onDone)
      .catch((e) => alert(e.message))
      .finally(() => setBusy(false))
  }
  return (
    <div className="ads-card ads-editor">
      <div className="ads-row">
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {['공지', '이벤트', '배송', '점검'].map((c) => <option key={c}>{c}</option>)}
        </select>
        <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="제목" />
      </div>
      <textarea value={content} maxLength={5000} rows={12} onChange={(e) => setContent(e.target.value)} placeholder="내용" />
      <label className="ads-check">
        <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} /> 목록 맨 위에 고정
      </label>
      <div className="ads-actions">
        <button className="ad-link" onClick={onDone}>취소</button>
        <button className="ads-primary" onClick={save} disabled={busy}>{busy ? '저장 중…' : post ? '고친 내용 저장' : '공지 올리기'}</button>
      </div>
    </div>
  )
}
