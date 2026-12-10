/** 상단 메뉴 구조. 1단 메뉴를 누르면 첫 하위 페이지로, 마우스를 올리면 하위 메뉴가 펼쳐진다. */
export const GAME_URL = 'https://game.todayhero.co.kr'
export const PARENT_URL = `${GAME_URL}/parent`

export interface MenuItem {
  label: string
  to: string
  external?: boolean
}
export interface MenuGroup {
  label: string
  /** 이 그룹에 속하는 경로 접두사(활성 표시용). */
  base: string
  items: MenuItem[]
}

export const MENU: MenuGroup[] = [
  {
    label: '동화책',
    base: '/book',
    items: [
      { label: '동화책 소개', to: '/book' },
      { label: '만드는 과정', to: '/book/how' },
      { label: '작품 갤러리', to: '/book/gallery' },
      { label: '가격 안내', to: '/book/pricing' },
    ],
  },
  {
    label: '학습 게임',
    base: '/game',
    items: [
      { label: '게임 소개', to: '/game' },
      { label: '히어로 생태계', to: '/game/ecosystem' },
      { label: '보호자 안내', to: '/game/parents' },
      { label: '게임 하러 가기', to: GAME_URL, external: true },
    ],
  },
  {
    label: '고객 후기',
    base: '/reviews',
    items: [{ label: '고객 후기', to: '/reviews' }],
  },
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
  return MENU.find((g) => path === g.base || path.startsWith(g.base + '/'))
}
