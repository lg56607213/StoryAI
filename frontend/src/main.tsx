import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import AdminPage from './AdminPage.tsx'
import GamePage from './GamePage.tsx'

// todayhero.co.kr/admin 은 관리자 전용 화면(따로 로그인)이다.
const isAdminPath = /^\/admin(\/|$)/.test(window.location.pathname)
// todayhero.co.kr/game 은 게임(히어로 생태계)만 따로 종합해서 소개하는 페이지다.
const isGamePath = /^\/game(\/|$)/.test(window.location.pathname)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isAdminPath ? <AdminPage /> : isGamePath ? <GamePage /> : <App />}
  </StrictMode>,
)
