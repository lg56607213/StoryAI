import { useEffect, useState, type AnchorHTMLAttributes, type MouseEvent } from 'react'

/**
 * 홈페이지 안에서 쓰는 아주 작은 주소 라우터.
 * 메뉴를 누르면 새로고침 없이 주소(/book, /support/qna …)만 바꾸고 해당 페이지를 그린다.
 * Cloudflare Pages 의 _redirects(/* → index.html)가 있어 주소로 바로 들어와도 열린다.
 */
const listeners = new Set<() => void>()

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  if (to === window.location.pathname + window.location.search) return
  if (opts.replace) window.history.replaceState(null, '', to)
  else window.history.pushState(null, '', to)
  listeners.forEach((l) => l())
  window.scrollTo({ top: 0 })
}

window.addEventListener('popstate', () => listeners.forEach((l) => l()))

/** 현재 경로(끝의 / 제거). */
export function usePath(): string {
  const read = () => window.location.pathname.replace(/\/+$/, '') || '/'
  const [path, setPath] = useState(read)
  useEffect(() => {
    const l = () => setPath(read())
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  }, [])
  return path
}

/** 내부 링크: 일반 <a> 처럼 보이고(새 탭 열기도 됨), 그냥 누르면 새로고침 없이 이동. */
export function Link({ to, onClick, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(to)
  }
  return <a href={to} onClick={handle} {...rest} />
}
