import { LegalBody, type LegalDoc } from '../Legal'
import { Link } from './router'
import { PageHead } from './Site'

/** 고정 주소 정책 페이지: /terms, /privacy, /refund, /account-delete. 앱 스토어 등록 등 바깥에서 링크로 쓴다. */
export const LEGAL_PAGES: { doc: LegalDoc; to: string; title: string; lead: string }[] = [
  { doc: 'terms', to: '/terms', title: '이용약관', lead: '동화책과 학습 게임을 이용할 때의 약속이에요.' },
  { doc: 'privacy', to: '/privacy', title: '개인정보처리방침', lead: '어떤 정보를 왜 받고, 얼마나 두고, 어떻게 지우는지 알려 드려요. 쿠키 정책도 여기에 있어요.' },
  { doc: 'refund', to: '/refund', title: '환불정책', lead: '동화책과 게임의 충전 별·이용권 환불 기준이에요.' },
  { doc: 'account-delete', to: '/account-delete', title: '계정 삭제 안내', lead: '홈페이지·게임 계정과 데이터를 지우는 방법이에요.' },
]

export function legalPageOf(path: string) {
  return LEGAL_PAGES.find((p) => p.to === path)
}

export default function LegalPage({ doc }: { doc: LegalDoc }) {
  const page = LEGAL_PAGES.find((p) => p.doc === doc)!
  return (
    <>
      <PageHead title={page.title} lead={page.lead} />
      <div className="site-wrap legal-page">
        <nav className="legal-tabs" aria-label="정책 문서">
          {LEGAL_PAGES.map((p) => (
            <Link key={p.to} to={p.to} className={p.doc === doc ? 'on' : ''} aria-current={p.doc === doc ? 'page' : undefined}>
              {p.title}
            </Link>
          ))}
        </nav>
        <LegalBody doc={doc} />
      </div>
    </>
  )
}
