import { useEffect, useState } from 'react'
import { getNotices, type SupportListItem } from '../api'
import { COMPANY } from '../Legal'
import { GAME_URL } from './menu'
import { Link } from './router'

/**
 * 첫 화면: 두 서비스 카드 + 바로가기. 길게 내려가는 소개는 각 메뉴 페이지로 나눴다.
 */
export default function HomePage({ onStart }: { onStart: () => void }) {
  const [notices, setNotices] = useState<SupportListItem[] | null>(null)
  useEffect(() => {
    getNotices(0)
      .then((p) => setNotices(p.items.slice(0, 4)))
      .catch(() => setNotices([]))
  }, [])

  return (
    <>
      <section className="lp-hub site-hub">
        <div className="lp-hub-copy">
          <h1>우리 아이가 주인공이 되는 곳</h1>
          <p className="lp-lead">사진 한 장으로 만드는 동화책, 놀면서 익히는 한글·영어·수학 게임. 어느 쪽이든 주인공은 우리 아이예요.</p>
        </div>
        <div className="lp-hub-cards">
          <article className="lp-hub-card book">
            <Link to="/book" className="lp-hub-img" aria-label="동화책 소개 보기">
              <img src="/hero-book.jpg" alt="아이가 주인공인 하드커버 동화책" />
            </Link>
            <div className="lp-hub-body">
              <span className="lp-hub-num">1</span>
              <h2>동화책 만들기</h2>
              <p>아이를 닮은 캐릭터가 모든 페이지에 나오는 동화책. PDF, 읽어주는 영상, 실물 하드커버로 받아요.</p>
              <div className="lp-hub-actions">
                <button className="btn primary" onClick={onStart}>아이책 만들기</button>
                <Link className="lp-more" to="/book">자세히 보기</Link>
              </div>
            </div>
          </article>
          <article className="lp-hub-card game">
            <Link to="/game" className="lp-hub-img" aria-label="학습 게임 소개 보기">
              <img src="/game/story.webp" alt="게임 속 주인공이 단짝 유니콘과 함께 토끼를 구한 장면" />
            </Link>
            <div className="lp-hub-body">
              <span className="lp-hub-num">2</span>
              <h2>게임으로 배우는 한글·영어·수학</h2>
              <p>주인공이 되어 숲과 바다, 공룡 나라를 모험하며 이야기 속에서 낱말을 따라 쓰고 수를 세요.</p>
              <div className="lp-hub-actions">
                <a className="btn primary" href={GAME_URL} target="_blank" rel="noopener">게임 하러 가기</a>
                <Link className="lp-more" to="/game">자세히 보기</Link>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section className="site-wrap site-quick">
        <div className="site-quick-grid">
          <Link to="/book/how" className="site-quick-card">
            <b>만드는 과정</b>
            <span>사진 올리기부터 받아보기까지 3단계</span>
          </Link>
          <Link to="/book/pricing" className="site-quick-card">
            <b>가격 안내</b>
            <span>PDF 9,900원부터 · 실물 하드커버까지</span>
          </Link>
          <Link to="/reviews" className="site-quick-card">
            <b>고객 후기</b>
            <span>먼저 만든 부모님들의 포토리뷰</span>
          </Link>
          <Link to="/support/faq" className="site-quick-card">
            <b>자주 묻는 질문</b>
            <span>사진, 배송, 게임 이용까지</span>
          </Link>
        </div>

        <div className="site-home-board">
          <div className="site-home-notice">
            <div className="site-home-board-head">
              <h2>공지사항</h2>
              <Link to="/support/notice" className="lp-more">전체 보기</Link>
            </div>
            {notices === null ? (
              <p className="muted small">불러오는 중…</p>
            ) : notices.length === 0 ? (
              <p className="muted small">아직 올라온 공지가 없어요.</p>
            ) : (
              <ul className="site-home-list">
                {notices.map((n) => (
                  <li key={n.id}>
                    <Link to={`/support/notice/${n.id}`}>
                      {n.pinned && <span className="site-tag">고정</span>}
                      <span className="site-home-title">{n.title}</span>
                      <span className="muted small">{n.createdAt}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="site-home-cs">
            <h2>고객센터</h2>
            <p className="site-home-tel">{COMPANY.tel}</p>
            <p className="muted small">평일 09:00 ~ 17:00 · 주말·공휴일 휴무</p>
            <div className="site-home-cs-links">
              <Link to="/support/qna" className="btn ghost small">Q&A 남기기</Link>
              <Link to="/support/refund" className="btn ghost small">환불 요청</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
