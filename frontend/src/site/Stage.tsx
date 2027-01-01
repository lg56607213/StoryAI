import { useEffect, useRef, useState } from 'react'
import { PLAY_URL } from './source'
import type { Topic } from './topics'

/** 게임으로 접속하기. 영상 앱 안의 브라우저에서도 끊기지 않게 같은 창에서 연다. */
export function PlayButton({ big, label = '게임으로 접속하기' }: { big?: boolean; label?: string }) {
  return <a className={`gh-play${big ? ' big' : ''}`} href={PLAY_URL}>{label}</a>
}

/** 실제 게임 화면 녹화. 소리 없음. 움직임 줄이기를 켠 기기에서는 그림만 보인다. */
export function Clip({ topic, lazy }: { topic: Pick<Topic, 'id' | 'alt'>; lazy?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (paused) v.pause()
    else if (!lazy) v.play().catch(() => { /* 자동 재생이 막히면 그림이 보인다 */ })
  }, [paused, topic.id, lazy])

  // 화면 밖으로 나가면 멈춘다(배터리, 데이터).
  useEffect(() => {
    const v = ref.current
    if (!v) return
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) v.pause()
      else if (!paused) v.play().catch(() => {})
    })
    io.observe(v)
    return () => io.disconnect()
  }, [paused, topic.id])

  const src = `/game/play/${topic.id}`
  return (
    <div className="gh-clip">
      <video key={topic.id} ref={ref} muted loop playsInline preload={lazy ? 'none' : 'auto'} poster={`${src}.webp`} aria-label={topic.alt}>
        <source src={`${src}.mp4`} type="video/mp4" />
      </video>
      <button className="gh-pause" onClick={() => setPaused((p) => !p)} aria-label={paused ? '영상 재생' : '영상 멈추기'}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          {paused ? <path d="M4 2.5v11l9-5.5z" fill="currentColor" /> : <path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z" fill="currentColor" />}
        </svg>
      </button>
    </div>
  )
}
