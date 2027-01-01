import { TOPICS } from './topics'

/** 상단 메뉴 구조. 1단 메뉴를 누르면 첫 하위 페이지로, 마우스를 올리면 하위 메뉴가 펼쳐진다. */
export const GAME_URL = 'https://game.todayhero.co.kr'
export const PARENT_URL = `${GAME_URL}/parent`

/** 동화책 새 주문을 받는지. 2027-01-02 대표 지시로 쉼(기존 주문 조회와 환불은 그대로 열어 둔다). 다시 열 때 true. */
export const BOOK_ORDER_OPEN = false

export interface MenuItem {
  label: string
  to: string
}
export interface MenuGroup {
  label: string
  /** 이 그룹에 속하는 경로 접두사(활성 표시용). */
  base: string
  items: MenuItem[]
}

const topicItems = (ids: string[]) =>
  ids.map((id) => ({ label: TOPICS.find((t) => t.id === id)?.label ?? id, to: `/game/${id}` }))

export const MENU: MenuGroup[] = [
  { label: '배우기', base: '/game/hangul', items: topicItems(['hangul', 'english', 'math', 'story']) },
  { label: '마을 생활', base: '/game/economy', items: topicItems(['economy', 'farm', 'pet', 'job', 'habit', 'manner', 'play']) },
  { label: '보호자 안내', base: '/game/parents', items: [{ label: '보호자 안내', to: '/game/parents' }] },
  {
    label: '고객센터',
    base: '/support',
    items: [
      { label: '공지사항', to: '/support/notice' },
      { label: '자주 묻는 질문', to: '/support/faq' },
      { label: 'Q&A 묻고 답하기', to: '/support/qna' },
      { label: '환불 요청', to: '/support/refund' },
    ],
  },
]

/** 현재 경로가 속한 메뉴 그룹. */
export function groupOf(path: string): MenuGroup | undefined {
  return MENU.find((g) => path === g.base || path.startsWith(g.base + '/') || g.items.some((i) => i.to === path))
}
