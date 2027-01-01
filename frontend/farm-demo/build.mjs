// 시험 주소용: 게임을 dist/farm 에 그대로 담고 시험 단추(demo.js)만 더한다. 운영에는 올리지 않는다
import { cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
const src = new URL('../../hero-adventure/', import.meta.url), out = new URL('../dist/farm/', import.meta.url)
cpSync(src, out, { recursive: true })
rmSync(new URL('tools/', out), { recursive: true, force: true })
cpSync(new URL('./demo.js', import.meta.url), new URL('demo.js', out))
const html = readFileSync(new URL('index.html', out), 'utf8')
const made = html.replace('<script src="assets/index.js">', '<script src="demo.js"></script>\n  <script src="assets/index.js">').replace('<title>히어로 탐험대</title>', '<title>단짝과 토마토 키우기 시험판</title>').replace('<link rel="manifest" href="manifest.webmanifest">', '')
if (!made.includes('demo.js')) throw new Error('demo.js 를 넣을 자리를 찾지 못했다')
writeFileSync(new URL('index.html', out), made)
