import { useMemo, useRef, useState } from 'react'

/** 관리자 화면이 함께 쓰는 숫자 카드와 막대 그래프. */
export function Tile({ label, value, unit, sub, foot }: { label: string; value: string; unit?: string; sub: string; foot: string }) {
  return (
    <div className="ad-tile">
      <span className="ad-tile-label">{label}</span>
      <span className="ad-tile-value">{value}{unit && <small>{unit}</small>}</span>
      <span className="ad-tile-sub">{sub}</span>
      <span className="ad-tile-foot">{foot}</span>
    </div>
  )
}

type Row = { date: string }
interface Series<T> { key: Extract<keyof T, string>; label: string; color: string }

/** 날짜별 막대 그래프(여러 계열이면 쌓아서). 막대에 올리면 그날 숫자를 보여 준다. */
export function BarChart<T extends Row>({ daily, series, format, extra }: {
  daily: T[]
  series: Series<T>[]
  format: (n: number) => string
  extra?: (d: T) => string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const wrap = useRef<HTMLDivElement>(null)
  // 날이 많으면 주 단위로 묶어 막대가 실처럼 가늘어지지 않게 한다.
  const buckets = useMemo(() => {
    const size = daily.length > 120 ? 7 : 1
    const out: { from: string; to: string; d: T }[] = []
    for (let i = 0; i < daily.length; i += size) {
      const part = daily.slice(i, i + size)
      const sum: Record<string, unknown> = { ...part[0] }
      for (const p of part.slice(1)) {
        for (const [k, v] of Object.entries(p)) if (typeof v === 'number') sum[k] = Number(sum[k]) + v
      }
      out.push({ from: part[0].date, to: part[part.length - 1].date, d: sum as T })
    }
    return out
  }, [daily])

  const val = (d: T, k: Series<T>['key']) => Number(d[k])
  const totalOf = (d: T) => series.reduce((s, x) => s + val(d, x.key), 0)
  const max = Math.max(1, ...buckets.map((b) => totalOf(b.d)))
  const top = niceMax(max)
  const W = 640, H = 210, L = 8, R = 8, T = 20, B = 22
  const step = (W - L - R) / buckets.length
  const bw = Math.max(2, Math.min(28, step - 2))
  const y = (v: number) => T + (H - T - B) * (1 - v / top)
  const empty = buckets.every((b) => totalOf(b.d) === 0)
  const label = (s: string) => s.slice(5).replace('-', '.')
  const h = hover != null ? buckets[hover] : null

  return (
    <div className="ad-chart" ref={wrap}>
      {series.length > 1 && (
        <div className="ad-legend">
          {series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.label}</span>)}
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${series.map((s) => s.label).join(', ')} 날짜별 막대 그래프. 최대 ${format(max)}`}
        onMouseLeave={() => setHover(null)}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={y(top * f)} y2={y(top * f)} className="ad-gridline" />
            {f > 0 && <text x={L} y={y(top * f) - 3} className="ad-axis">{format(Math.round(top * f))}</text>}
          </g>
        ))}
        {buckets.map((b, i) => {
          const x = L + step * i + (step - bw) / 2
          let acc = 0
          return (
            <g key={b.from}>
              {series.map((s) => {
                const v = val(b.d, s.key)
                if (v <= 0) return null
                const y1 = y(acc + v), y0 = y(acc)
                acc += v
                const hgt = Math.max(1, y0 - y1 - (acc > v ? 2 : 0))
                return <rect key={s.key} x={x} y={y1} width={bw} height={hgt} rx={Math.min(3, bw / 2)} fill={s.color}
                  opacity={hover == null || hover === i ? 1 : 0.45} />
              })}
              <rect x={L + step * i} y={T} width={step} height={H - T - B} fill="transparent"
                onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
            </g>
          )
        })}
        <text x={L} y={H - 6} className="ad-axis">{label(buckets[0].from)}</text>
        <text x={W - R} y={H - 6} className="ad-axis" textAnchor="end">{label(buckets[buckets.length - 1].to)}</text>
      </svg>
      {empty && <p className="ad-chart-empty">이 기간에는 기록이 없습니다.</p>}
      {h && (
        <div className="ad-tip" style={{ left: `${Math.min(82, Math.max(18, ((hover! + 0.5) / buckets.length) * 100))}%` }}>
          <b>{h.from === h.to ? h.from : `${h.from} ~ ${h.to}`}</b>
          {series.map((s) => (
            <span key={s.key}><i style={{ background: s.color }} />{s.label} {format(val(h.d, s.key))}</span>
          ))}
          {extra && <span>{extra(h.d)}</span>}
        </div>
      )}
    </div>
  )
}

function niceMax(v: number) {
  if (v <= 4) return 4
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  for (const m of [1, 2, 4, 5, 10]) if (v <= m * p) return m * p
  return 10 * p
}
