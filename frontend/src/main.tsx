import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import AdminPage from './AdminPage.tsx'

// todayhero.co.kr/admin 은 관리자 전용 화면(따로 로그인)이다.
const isAdminPath = /^\/admin(\/|$)/.test(window.location.pathname)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isAdminPath ? <AdminPage /> : <App />}
  </StrictMode>,
)
