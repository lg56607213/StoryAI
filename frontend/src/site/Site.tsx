import { useEffect, useState, type ReactNode } from 'react'
import type { Me } from '../api'
import { APP_COMPANY, COMPANY } from '../Legal'
import LegalPage, { LEGAL_PAGES, legalPageOf } from './LegalPages'
import { GAME_URL, MENU, groupOf, type MenuGroup } from './menu'
import { Link, navigate, usePath } from './router'
import HomePage from './HomePage'
import { BookGallery, BookHow, BookIntro, BookPricing } from './BookPages'
import { GameEcosystem, GameIntro, GameParents } from './GamePages'
import ReviewsPage from './ReviewsPage'
import { FaqPage, NoticePage, QnaPage, RefundPage, SupportHome } from './SupportPages'
import './site.css'

export interface SiteProps {
  me: Me | null
  onStart: () => void
  onLogout: () => void
  onAdmin?: () => void
  onMyPage?: () => void
}

/** 페이지 제목(브라우저 탭)과 경로 → 화면. */
function route(path: string, p: SiteProps): { title: string; node: ReactNode } {
  const seg = path.split('/').filter(Boolean)
  switch (seg[0]) {
    case undefined:
      return { title: '우리 아이가 주인공인 동화책과 한글·영어·수학 게임', node: <HomePage onStart={p.onStart} /> }
    case 'book':
      if (seg[1] === 'how') return { title: '만드는 과정', node: <BookHow onStart={p.onStart} /> }
      if (seg[1] === 'gallery') return { title: '작품 갤러리', node: <BookGallery onStart={p.onStart} /> }
      if (seg[1] === 'pricing') return { title: '가격 안내', node: <BookPricing onStart={p.onStart} /> }
      return { title: '동화책 소개', node: <BookIntro onStart={p.onStart} /> }
    case 'game':
      if (seg[1] === 'ecosystem') return { title: '히어로 생태계', node: <GameEcosystem /> }
      if (seg[1] === 'parents') return { title: '보호자 안내', node: <GameParents /> }
      return { title: '학습 게임 소개', node: <GameIntro /> }
    case 'reviews':
      return { title: '고객 후기', node: <ReviewsPage me={p.me} /> }
    case 'support': {
      const id = seg[2] && /^\d+$/.test(seg[2]) ? Number(seg[2]) : undefined
      if (seg[1] === 'notice') return { title: '공지사항', node: <NoticePage id={id} /> }
      if (seg[1] === 'faq') return { title: '자주 묻는 질문', node: <FaqPage /> }
      if (seg[1] === 'qna') return { title: 'Q&A', node: <QnaPage me={p.me} id={id} writing={seg[2] === 'new'} /> }
      if (seg[1] === 'refund') return { title: '환불 요청', node: <RefundPage me={p.me} /> }
      return { title: '고객센터', node: <SupportHome /> }
    }
    default: {
      const legal = legalPageOf(path)
      if (legal) return { title: legal.title, node: <LegalPage doc={legal.doc} /> }
      return { title: '페이지를 찾을 수 없어요', node: <NotFound /> }
    }
  }
}

/** 상용 홈페이지: 상단 메뉴로 페이지를 옮겨 다니는 구조. */
export default function Site(props: SiteProps) {
  const path = usePath()
  const { title, node } = route(path, props)

  useEffect(() => {
    document.title = path === '/' ? `TodayHero · ${title}` : `${title} | TodayHero`
  }, [path, title])

  // 고객센터에서 로그인하러 갔다가 돌아오면 보던 페이지로 되돌린다.
  useEffect(() => {
    if (!props.me?.authenticated) return
    let back: string | null = null
    try {
      back = sessionStorage.getItem('th_return')
      sessionStorage.removeItem('th_return')
    } catch {
      back = null
    }
    if (back && back.startsWith('/support/') && window.location.pathname === '/') navigate(back, { replace: true })
  }, [props.me?.authenticated])

  // 예전 주소(#book, #game) 로 들어오면 새 페이지로 옮겨 준다.
  useEffect(() => {
    if (path !== '/') return
    if (window.location.hash === '#book') navigate('/book', { replace: true })
    else if (window.location.hash === '#game') navigate('/game', { replace: true })
  }, [path])

  return (
    <div className="landing site">
      <SiteHeader {...props} path={path} />
      <main className="site-main">{node}</main>
      <SiteFooter />
    </div>
  )
}

function SiteHeader({ me, onStart, onLogout, onAdmin, onMyPage, path }: SiteProps & { path: string }) {
  const [open, setOpen] = useState(false) // 모바일 메뉴
  const active = groupOf(path)
  useEffect(() => setOpen(false), [path])

  return (
    <header className="site-header">
      <div className="site-header-in">
        <Link className="lp-logo" to="/" aria-label="TodayHero 홈">
          <img className="lp-logo-rainbow" src="/brand/rainbow.svg" alt="" aria-hidden="true" />
          <span className="lp-brand">TodayHero</span>
        </Link>

        <nav className="site-menu" aria-label="주 메뉴">
          {MENU.map((g) => (
            <div className={`site-menu-group${active === g ? ' on' : ''}`} key={g.base}>
              <Link className="site-menu-top" to={g.items[0].to}>
                {g.label}
                {g.items.length > 1 && <Chevron />}
              </Link>
              {g.items.length > 1 && (
                <div className="site-dropdown">
                  {g.items.map((it) =>
                    it.external ? (
                      <a key={it.to} href={it.to} target="_blank" rel="noopener">{it.label} ↗</a>
                    ) : (
                      <Link key={it.to} to={it.to} className={path === it.to ? 'on' : ''}>{it.label}</Link>
                    ),
                  )}
                </div>
              )}
            </div>
          ))}
        </nav>

        <div className="site-actions">
          {me?.authenticated ? (
            <>
              {onAdmin && <button className="btn ghost small" onClick={onAdmin}>관리자</button>}
              {onMyPage && <button className="btn ghost small" onClick={onMyPage}>내 동화책</button>}
              <span className="muted small site-name">{me.name ?? '회원'}님</span>
              <button className="linklike small" onClick={onLogout}>로그아웃</button>
            </>
          ) : null}
          <button className="btn primary small" onClick={onStart}>아이책 만들기</button>
        </div>

        <button
          className="site-burger"
          aria-label={open ? '메뉴 닫기' : '메뉴 열기'}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span /><span /><span />
        </button>
      </div>

      {open && (
        <div className="site-mobile">
          {MENU.map((g) => (
            <div key={g.base} className="site-mobile-group">
              <b>{g.label}</b>
              <div>
                {g.items.map((it) =>
                  it.external ? (
                    <a key={it.to} href={it.to} target="_blank" rel="noopener">{it.label} ↗</a>
                  ) : (
                    <Link key={it.to} to={it.to} className={path === it.to ? 'on' : ''}>{it.label}</Link>
                  ),
                )}
              </div>
            </div>
          ))}
          <div className="site-mobile-actions">
            {me?.authenticated ? (
              <>
                {onMyPage && <button className="btn ghost small" onClick={onMyPage}>내 동화책</button>}
                <button className="btn ghost small" onClick={onLogout}>로그아웃</button>
              </>
            ) : null}
            <button className="btn primary small" onClick={onStart}>아이책 만들기</button>
          </div>
        </div>
      )}
    </header>
  )
}

function Chevron() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

/**
 * 각 페이지 위의 띠: 제목·한 줄 설명, 그리고 같은 메뉴 안의 다른 페이지로 옆으로 넘어가는 탭.
 */
export function PageHead({ group, title, lead }: { group?: MenuGroup; title: string; lead?: string }) {
  const path = usePath()
  const g = group ?? groupOf(path)
  const tabs = g?.items ?? []
  const isOn = (to: string) => path === to || (to !== g?.base && path.startsWith(to + '/'))
  return (
    <div className="site-pagehead">
      <div className="site-pagehead-in">
        {g && <p className="site-crumb"><Link to="/">홈</Link> <span>›</span> {g.label}</p>}
        <h1>{title}</h1>
        {lead && <p className="site-pagehead-lead">{lead}</p>}
      </div>
      {tabs.length > 1 && (
        <nav className="site-tabs" aria-label={`${g?.label} 하위 메뉴`}>
          <div className="site-tabs-in">
            {tabs.map((t) =>
              t.external ? (
                <a key={t.to} href={t.to} target="_blank" rel="noopener">{t.label} ↗</a>
              ) : (
                <Link key={t.to} to={t.to} className={isOn(t.to) ? 'on' : ''} aria-current={isOn(t.to) ? 'page' : undefined}>
                  {t.label}
                </Link>
              ),
            )}
          </div>
        </nav>
      )}
    </div>
  )
}

/** 같은 메뉴 안에서 이전·다음 페이지로 넘어가는 단추(페이지 맨 아래). */
export function PageNav({ prev, next }: { prev?: { to: string; label: string }; next?: { to: string; label: string } }) {
  return (
    <div className="site-pagenav">
      {prev ? <Link className="site-pagenav-prev" to={prev.to}><small>이전</small>{prev.label}</Link> : <span />}
      {next ? <Link className="site-pagenav-next" to={next.to}><small>다음</small>{next.label}</Link> : <span />}
    </div>
  )
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-in">
        <div className="site-footer-top">
          <div className="lp-footer-brand lp-logo">
            <img className="lp-logo-rainbow" src="/brand/rainbow.svg" alt="" aria-hidden="true" />
            <span className="lp-brand">TodayHero</span>
          </div>
          <div className="site-footer-cols">
            {MENU.map((g) => (
              <div key={g.base}>
                <b>{g.label}</b>
                {g.items.map((it) =>
                  it.external ? (
                    <a key={it.to} href={it.to} target="_blank" rel="noopener">{it.label}</a>
                  ) : (
                    <Link key={it.to} to={it.to}>{it.label}</Link>
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="site-footer-links">
          {LEGAL_PAGES.map((p) => (
            <Link key={p.to} to={p.to}>{p.doc === 'privacy' ? <b>{p.title}</b> : p.title}</Link>
          ))}
          <a href={GAME_URL} target="_blank" rel="noopener">게임 바로가기</a>
        </div>
        <div className="site-footer-biz">
          <p>웹 서비스와 웹 결제 : {COMPANY.name} | 대표 {COMPANY.ceo} | 사업자등록번호 {COMPANY.bizNo}</p>
          <p>사업장 소재지 : {COMPANY.addr}</p>
          <p>고객센터 : {COMPANY.tel} | 문의 : {COMPANY.email} | 운영시간 : 09:00 ~ 17:00 (월 ~ 금)</p>
          <p>“{COMPANY.game}” 앱(구글 플레이) 제공 : {APP_COMPANY.name} | 대표 {APP_COMPANY.ceo} | 사업자등록번호 {APP_COMPANY.bizNo} | {APP_COMPANY.tel} | {APP_COMPANY.email}</p>
        </div>
      </div>
    </footer>
  )
}

function NotFound() {
  return (
    <div className="site-wrap site-empty">
      <h1>페이지를 찾을 수 없어요</h1>
      <p className="muted">주소가 바뀌었거나 없는 페이지예요.</p>
      <Link className="btn primary" to="/">홈으로</Link>
    </div>
  )
}
