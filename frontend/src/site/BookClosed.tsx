import type { Me } from '../api'
import { Link } from './router'
import { PageHead } from './Site'

/** 동화책 새 주문을 쉬는 동안의 안내. 기존 주문 조회와 환불 길은 여기서 이어 준다. */
export default function BookClosed({ me, onMyPage }: { me: Me | null; onMyPage: () => void }) {
  return (
    <>
      <PageHead title="동화책 새 주문은 쉬고 있어요" lead="지금은 새로 만드는 주문을 받지 않아요. 이미 주문하신 책은 그대로 볼 수 있어요." />
      <div className="site-wrap gh-book">
        <div>
          <h2>주문하신 책 보기</h2>
          <p>만드신 동화책과 PDF, 영상은 내 동화책에 그대로 있어요.</p>
          <button className="btn primary" onClick={onMyPage}>{me?.authenticated ? '내 동화책 열기' : '로그인하고 내 동화책 보기'}</button>
        </div>
        <div>
          <h2>환불과 문의</h2>
          <p>환불은 주문을 골라 요청하고, 처리 상황도 같은 화면에서 볼 수 있어요.</p>
          <p className="gh-book-links"><Link className="btn ghost" to="/support/refund">환불 요청</Link> <Link className="btn ghost" to="/support/qna/new">문의 남기기</Link></p>
        </div>
      </div>
    </>
  )
}
