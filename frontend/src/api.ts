// StoryAI 백엔드 API 클라이언트.
// dev: vite.config.ts 프록시로 /api → :8080. prod: VITE_API_BASE(백엔드 도메인)를 앞에 붙인다.
const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '')
/** 상대 API 경로(예: "/api/...")를 배포 백엔드 절대 URL로 변환. dev에선 그대로 프록시. */
export const apiUrl = (path: string) => `${API_BASE}${path}`

export interface Option {
  code: string
  label: string
}

/** 주제 옵션 — 갈래(배경·모험 / 생활 습관)로 그룹핑된다. */
export interface ThemeOption extends Option {
  category: string
  categoryLabel: string
}

export interface PriceRow {
  pages: number
  priceKrw: number
}
export interface Bundle {
  code: string
  label: string
  video: boolean
  physical: boolean
  prices: PriceRow[]
}
export interface Pricing {
  currency: string
  vatIncluded: boolean
  bookPdf: PriceRow[]
  bookHardcover: PriceRow[]
  bookVideoAddon: PriceRow[]
  bundles: Bundle[]
  note: string
}

export interface Options {
  outputTypes: Option[]
  themes: ThemeOption[]
  ageGroups: Option[]
  bookStyles: Option[]
  bookPageOptions: number[]
  videoStyles: Option[]
  videoDurationOptions: number[]
  characterRoles: Option[]
  pricing: Pricing
}

export interface CharacterInput {
  name: string
  role: string
  /** role === 'CUSTOM' 일 때 직접 입력한 관계 */
  customRole?: string
  photoUrls: string[]
}

export interface CreateRequest {
  outputType: string
  /** 직접입력 주제를 쓰면 생략 가능 */
  theme?: string | null
  /** 목록에 없는 주제를 직접 입력할 때 */
  customTheme?: string
  ageGroup: string
  dedication?: string
  dedicationPhotoUrl?: string
  storyDirection?: string
  mood?: string
  bookStyle?: string | null
  bookPages?: number | null
  /** 'KO_EN'이면 한글·영어 책(왼쪽 한글·오른쪽 영어, 쪽수 2배). 없으면 한글만. */
  bookLanguage?: BookLanguage
  physicalBookRequested: boolean
  videoStyle?: string | null
  videoDurationSec?: number | null
  characters: CharacterInput[]
}

/** 책 언어: 한글만(기본) / 한글·영어 마주보기. */
export type BookLanguage = 'KO' | 'KO_EN'
/** 읽어주는 영상 언어: 한국어 / 영어 / 둘 다(한국어 다음 영어). 영어·둘 다는 한글·영어 책에서만. */
export type NarrationLanguage = 'KO' | 'EN' | 'BOTH'

export interface JobResponse {
  id: number
  outputType: string
  theme: string
  bookStyle: string | null
  bookPages: number | null
  bookPhase: 'OUTLINE' | 'PREVIEW' | 'FULL'
  physicalBookRequested: boolean
  videoIncluded: boolean
  videoStyle: string | null
  videoDurationSec: number | null
  characters: { name: string; role: string }[]
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED'
  currentStep: string
  generatedTitle: string | null
  /** 영어 제목(한글·영어 책에서 번역이 끝나면 채워진다). */
  generatedTitleEn?: string | null
  /** 'KO_EN'이면 한글·영어 책(쪽수 = 장면 수 × 2). */
  bookLanguage?: BookLanguage
  narrationLanguage?: NarrationLanguage
  synopsis: string | null
  outlineFeedback: string | null
  confirmed: boolean
  paid: boolean
  priceKrw: number | null
  resultUrl: string | null
  resultVideoUrl: string | null
  narrationVideoUrl: string | null
  narrationVideoStatus: string | null
  hasParentVoice: boolean
  deliveryEmail: string | null
  emailSent: boolean
  errorMessage: string | null
  createdAt: string
  updatedAt: string
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `요청 실패 (HTTP ${res.status})`
    try {
      const body = await res.json()
      if (body?.error) message = body.error
    } catch {
      // ignore
    }
    throw new Error(message)
  }
  return res.json() as Promise<T>
}

// 모든 요청에 로그인 세션 쿠키를 함께 보낸다.
const withCreds: RequestInit = { credentials: 'include' }

export function getOptions(): Promise<Options> {
  return fetch(apiUrl('/api/options'), withCreds).then((r) => handle<Options>(r))
}

/** 그림 스타일별 미리보기 샘플 이미지. url은 준비되면 표시(처음엔 백그라운드 생성). */
export interface StyleSample {
  code: string
  label: string
  url: string
  ready: boolean
}
export function getStyleSamples(): Promise<StyleSample[]> {
  return fetch(apiUrl('/api/options/style-samples'), withCreds).then((r) => handle<StyleSample[]>(r))
}

/** 사진 파일들을 서버에 업로드하고 저장된 URL 목록을 반환. */
export function uploadPhotos(files: File[]): Promise<string[]> {
  const form = new FormData()
  files.forEach((f) => form.append('files', f))
  return fetch(apiUrl('/api/uploads'), { method: 'POST', body: form, ...withCreds })
    .then((r) => handle<{ urls: string[] }>(r))
    .then((d) => d.urls)
}

export function createProject(req: CreateRequest): Promise<JobResponse> {
  return fetch(apiUrl('/api/video-jobs'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
    ...withCreds,
  }).then((r) => handle<JobResponse>(r))
}

export function getProject(id: number): Promise<JobResponse> {
  return fetch(apiUrl(`/api/video-jobs/${id}`), withCreds).then((r) => handle<JobResponse>(r))
}

// ---- 결제(키움페이) ----
/** 결제수단(키움페이 페이지 링크): CARD·KAKAOPAY·BANK·MOBILE·VACCOUNT */
export interface PayMethod {
  code: string
  label: string
}
export interface PayStatus {
  /** 결제 화면 노출 여부(provider=kiwoom) */
  enabled: boolean
  /** 실제 결제 가능(CPID 설정됨) */
  ready: boolean
  /** 운영 결제창인지(false 면 키움페이 테스트 서버) */
  live?: boolean
  methods?: PayMethod[]
}
export interface PayPrepare {
  /** 결제창 주소(결제수단별 키움페이 JSP) — 여기로 fields 를 POST 한다 */
  action: string
  fields: Record<string, string>
  orderNo: string
  amount: number
  method?: string
  label?: string
  /** PC 팝업 크기(매뉴얼 sample 값) */
  popup?: { w: number; h: number }
}
export function getPayStatus(): Promise<PayStatus> {
  return fetch(apiUrl('/api/pay/status'), withCreds).then((r) => handle<PayStatus>(r))
}
/** 결제창 파라미터 발급(금액은 서버에서 확정, 쿠폰 적용). type: 'M'(모바일)|'P'(PC). method: 결제수단 코드. */
export function preparePayment(
  id: number,
  type: 'M' | 'P' = 'M',
  coupon?: string,
  method?: string,
): Promise<PayPrepare> {
  const p = new URLSearchParams({ type })
  if (coupon) p.set('coupon', coupon)
  if (method) p.set('method', method)
  return fetch(apiUrl(`/api/pay/kiwoom/prepare/${id}?${p.toString()}`), {
    method: 'POST',
    ...withCreds,
  }).then((r) => handle<PayPrepare>(r))
}
/** 주문의 결제 상태. 가상계좌면 입금 계좌가 함께 온다. */
export interface PayOrder {
  status: 'NONE' | 'READY' | 'PAID' | 'FAILED' | 'CANCELED'
  method?: string
  label?: string
  amount?: number
  vaccount?: { bankName?: string; accountNo?: string; receiverName?: string; depositEndDate?: string }
}
export function getPayOrder(id: number): Promise<PayOrder> {
  return fetch(apiUrl(`/api/pay/order/${id}`), withCreds).then((r) => handle<PayOrder>(r))
}

/** 쿠폰 확인 결과. */
export interface CouponCheck {
  valid: boolean
  originalAmount: number
  finalAmount: number
  discountPercent: number
  free?: boolean
  message: string
}
/** 쿠폰 적용 시 할인율·최종금액 미리 확인. */
export function checkCoupon(id: number, code: string): Promise<CouponCheck> {
  return fetch(apiUrl(`/api/pay/coupon/check/${id}`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
    ...withCreds,
  }).then((r) => handle<CouponCheck>(r))
}
/** 무료 주문(0원): 100% 쿠폰 등으로 최종 0원일 때 결제 없이 전체 생성 시작. */
export function payFree(id: number, code: string): Promise<JobResponse> {
  return fetch(apiUrl(`/api/pay/free/${id}`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
    ...withCreds,
  }).then((r) => handle<JobResponse>(r))
}

/** 줄거리 확인: 고객 수정 요청을 반영해 줄거리를 다시 생성(그림 전, 무료). */
export function reviseOutline(id: number, feedback: string): Promise<JobResponse> {
  return fetch(apiUrl(`/api/video-jobs/${id}/outline/revise`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ feedback }),
    ...withCreds,
  }).then((r) => handle<JobResponse>(r))
}

/** 줄거리 확정 → 미리보기 생성으로 진행(직접 고친 제목·줄거리가 있으면 반영). */
export function approveOutline(id: number, title: string, synopsis: string): Promise<JobResponse> {
  return fetch(apiUrl(`/api/video-jobs/${id}/outline/approve`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, synopsis }),
    ...withCreds,
  }).then((r) => handle<JobResponse>(r))
}

/** 부모 목소리 등록 — 녹음 파일을 올려 음성을 복제한다(동의 필수). */
export function uploadParentVoice(id: number, audio: Blob, consent: boolean): Promise<JobResponse> {
  // 실제 녹음 형식에 맞는 확장자를 붙인다(아이폰=mp4, 안드로이드/PC=webm 등).
  const type = audio.type || 'audio/webm'
  const ext = type.includes('mp4') ? 'mp4'
    : type.includes('mpeg') ? 'mp3'
    : type.includes('ogg') ? 'ogg'
    : type.includes('wav') ? 'wav'
    : 'webm'
  const form = new FormData()
  form.append('file', audio, `parent-voice.${ext}`)
  form.append('consent', String(consent))
  return fetch(apiUrl(`/api/video-jobs/${id}/parent-voice`), {
    method: 'POST',
    body: form,
    ...withCreds,
  }).then((r) => handle<JobResponse>(r))
}

/** 낭독 영상(mp4) 생성 시작. 비동기로 시작되며 이후 getProject 폴링으로 narrationVideoStatus/Url 확인. */
export function startNarrationVideo(id: number): Promise<JobResponse> {
  return fetch(apiUrl(`/api/video-jobs/${id}/narration-video`), {
    method: 'POST',
    ...withCreds,
  }).then((r) => handle<JobResponse>(r))
}

/** 미리보기 확정 → 전체 생성 시작. 구매 유형(PDF/BOOK)과 받을 이메일(선택)을 넘긴다. */
export function confirmProject(
  id: number,
  req: {
    purchaseType: string
    deliveryEmail?: string
    recipientName?: string
    recipientPhone?: string
    postalCode?: string
    shippingAddress?: string
    shippingAddressDetail?: string
    /** 한글·영어 책 + 영상 포함 구매일 때만 보낸다. */
    narrationLanguage?: NarrationLanguage
  },
): Promise<JobResponse> {
  return fetch(apiUrl(`/api/video-jobs/${id}/confirm`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
    ...withCreds,
  }).then((r) => handle<JobResponse>(r))
}

// ---- 로그인 ----
export interface Me {
  authenticated: boolean
  loginEnabled?: boolean
  testLoginEnabled?: boolean
  isAdmin?: boolean
  provider?: string
  name?: string | null
  email?: string | null
}

export function getMe(): Promise<Me> {
  return fetch(apiUrl('/api/me'), withCreds).then((r) => handle<Me>(r))
}

/** 테스트 ID/PW 로그인(카드사 심사·데모용). 성공 시 세션 쿠키가 설정됨. */
export async function testLogin(username: string, password: string): Promise<void> {
  const res = await fetch(apiUrl('/api/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
    ...withCreds,
  })
  if (!res.ok) {
    let msg = '로그인에 실패했어요.'
    try {
      const j = await res.json()
      if (j?.error) msg = j.error
    } catch {
      // 무시
    }
    throw new Error(msg)
  }
}

export function logout(): Promise<void> {
  return fetch(apiUrl('/api/logout'), { method: 'POST', ...withCreds }).then(() => undefined)
}

export interface TestEmailResult {
  mailConfigured: boolean
  to?: string
  sent: boolean
  error?: string
}

/** 로그인한 본인 이메일로 테스트 메일 발송(발송 설정 확인용). */
export function testEmail(): Promise<TestEmailResult> {
  return fetch(apiUrl('/api/me/test-email'), { method: 'POST', ...withCreds }).then((r) =>
    handle<TestEmailResult>(r),
  )
}

// ---- 관리자 대시보드 ----
export interface AdminDailyRow {
  date: string
  previews: number
  purchases: number
  pdf: number
  hardcover: number
  completed: number
}
export interface AdminStats {
  days: number
  daily: AdminDailyRow[]
  totals: { previews: number; purchases: number; pdf: number; hardcover: number; completed: number }
  estImages: number
  estCostKrw: number
  costPerImageKrw: number
}
export interface AdminPurchase {
  id: number
  confirmedAt: string | null
  type: string
  pages: number | null
  priceKrw: number | null
  title: string | null
  deliveryEmail: string | null
  requesterEmail: string | null
  requesterProvider: string | null
  status: string | null
  recipientName: string | null
  recipientPhone: string | null
  postalCode: string | null
  address: string | null
}

// ---- 마이페이지(고객) ----
export interface MyBook {
  id: number
  title: string | null
  theme: string
  bookPages: number | null
  stage: string
  thumbnailUrl: string | null
  priceKrw: number | null
  purchaseType: string | null
  videoIncluded: boolean
  physicalBookRequested: boolean
  resultUrl: string | null
  narrationVideoUrl: string | null
  narrationVideoStatus: string | null
  emailSent: boolean
  createdAt: string
  confirmedAt: string | null
}
export interface MyQuota {
  limit: number
  usedToday: number
  /** -1이면 무제한 */
  remaining: number
}

export function getMyBooks(): Promise<MyBook[]> {
  return fetch(apiUrl('/api/me/books'), withCreds).then((r) => handle<MyBook[]>(r))
}
export function getMyQuota(): Promise<MyQuota> {
  return fetch(apiUrl('/api/me/quota'), withCreds).then((r) => handle<MyQuota>(r))
}
export async function hideMyBook(id: number): Promise<void> {
  const res = await fetch(apiUrl(`/api/me/books/${id}`), { method: 'DELETE', ...withCreds })
  if (!res.ok) throw new Error(`삭제 실패 (HTTP ${res.status})`)
}

/** 회원 탈퇴 결과: 지운 미리보기 수, 거래 기록만 남긴 구매 주문 수 등. */
export interface AccountDeleteResult {
  deletedBooks: number
  keptOrders: number
  deletedReviews: number
  deletedPosts: number
}
/** 회원 탈퇴. confirm 에 '탈퇴'를 그대로 넣어야 서버가 지운다. 끝나면 로그인도 풀린다. */
export function deleteAccount(confirm: string): Promise<AccountDeleteResult> {
  return fetch(apiUrl('/api/me/account'), {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirm }),
    ...withCreds,
  }).then((r) => handle<AccountDeleteResult>(r))
}

/** 저장소 사용량 현황(관리자). */
export function getAdminStorage(): Promise<Record<string, unknown>> {
  return fetch(apiUrl('/api/admin/storage'), withCreds).then((r) => handle<Record<string, unknown>>(r))
}
/** 저장소 정리 실행(관리자). dropUploads=true면 업로드 원본까지 삭제. */
export function cleanupAdminStorage(dropUploads = true): Promise<Record<string, unknown>> {
  return fetch(apiUrl(`/api/admin/storage/cleanup?dropUploads=${dropUploads}`), {
    method: 'POST',
    ...withCreds,
  }).then((r) => handle<Record<string, unknown>>(r))
}

/** 멈춘 작업을 현재 단계부터 재시도(관리자). */
export function retryAdminJob(id: number): Promise<{ id: number; resumedFrom: string; status: string }> {
  return fetch(apiUrl(`/api/admin/jobs/${id}/retry`), { method: 'POST', ...withCreds })
    .then((r) => handle<{ id: number; resumedFrom: string; status: string }>(r))
}

/** 연동 상태 진단(무엇이 켜져 있는가). 값은 중첩 맵이라 unknown으로 받는다. */
export function getAdminDiagnostics(): Promise<Record<string, Record<string, unknown>>> {
  return fetch(apiUrl('/api/admin/diagnostics'), withCreds)
    .then((r) => handle<Record<string, Record<string, unknown>>>(r))
}

export function getAdminStats(days = 30): Promise<AdminStats> {
  return fetch(apiUrl(`/api/admin/stats?days=${days}`), withCreds).then((r) => handle<AdminStats>(r))
}
export function getAdminPurchases(): Promise<AdminPurchase[]> {
  return fetch(apiUrl('/api/admin/purchases'), withCreds).then((r) => handle<AdminPurchase[]>(r))
}

export interface AdminUser {
  email: string
  provider: string | null
  previews: number
  purchases: number
  pdf: number
  hardcover: number
  estCostKrw: number
  lastAt: string | null
}
export interface AdminJob {
  id: number
  createdAt: string | null
  requesterEmail: string | null
  requesterProvider: string | null
  stage: string
  theme: string | null
  style: string | null
  age: string | null
  pages: number | null
  characters: string | null
  title: string | null
  priceKrw: number | null
  deliveryEmail: string | null
  status: string | null
}
export function getAdminUsers(): Promise<AdminUser[]> {
  return fetch(apiUrl('/api/admin/users'), withCreds).then((r) => handle<AdminUser[]>(r))
}
export function getAdminJobs(): Promise<AdminJob[]> {
  return fetch(apiUrl('/api/admin/jobs'), withCreds).then((r) => handle<AdminJob[]>(r))
}

/** 관리자: 인쇄용 PDF(내지 고화질 / A3 표지) 다운로드 — 인증 쿠키로 받아 blob 저장. */
export async function downloadPrintPdf(id: number, kind: 'interior' | 'cover'): Promise<void> {
  const res = await fetch(apiUrl(`/api/admin/print/${id}/${kind}.pdf`), withCreds)
  if (!res.ok) {
    const msg = await res.text().catch(() => '')
    throw new Error(msg || `다운로드 실패 (${res.status})`)
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = kind === 'cover' ? `표지A3-${id}.pdf` : `내지-${id}.pdf`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/** 소셜 로그인 시작 주소(브라우저 전체 이동용). */
export function loginUrl(provider: 'google' | 'kakao'): string {
  return apiUrl(`/oauth2/authorization/${provider}`)
}

// ---- 본인인증 (포트원) ----
// 서버의 스위치(IDENTITY_REQUIRED)가 꺼져 있으면 required 가 false 이고, 화면은 아무것도 묻지 않는다.
export interface IdentityStatus {
  required: boolean
  configured: boolean
  impCode: string | null
  verified?: boolean
}

export function getIdentityConfig(): Promise<IdentityStatus> {
  return fetch(apiUrl('/api/identity/config'), withCreds).then((r) => handle<IdentityStatus>(r))
}

export function getIdentityStatus(): Promise<IdentityStatus> {
  return fetch(apiUrl('/api/identity/status'), withCreds).then((r) => handle<IdentityStatus>(r))
}

interface ImpCertification {
  init: (code: string) => void
  certification: (
    opts: { merchant_uid: string; popup: boolean },
    cb: (r: { success?: boolean; imp_uid?: string }) => void,
  ) => void
}

/** 포트원 본인인증 창을 띄우고, 끝나면 서버에 확인받는다. 그만두면 false, 서버가 거절하면 그 까닭을 던진다. */
export async function certifyIdentity(impCode: string): Promise<boolean> {
  const w = window as unknown as { IMP?: ImpCertification }
  if (!w.IMP) {
    await new Promise<void>((res, rej) => {
      const t = document.createElement('script')
      t.src = 'https://cdn.iamport.kr/v1/iamport.js'
      t.onload = () => res()
      t.onerror = () => rej(new Error('본인인증 창을 열지 못했어요. 잠시 뒤에 다시 해 주세요.'))
      document.head.appendChild(t)
    })
  }
  const imp = w.IMP as ImpCertification
  imp.init(impCode)
  const impUid = await new Promise<string | null>((res) =>
    imp.certification({ merchant_uid: `idv_${Date.now()}_${Math.floor(Math.random() * 1e6)}`, popup: true }, (r) =>
      res(r && r.success && r.imp_uid ? r.imp_uid : null),
    ),
  )
  if (!impUid) return false
  const res = await fetch(apiUrl('/api/identity/verify'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ impUid }),
    ...withCreds,
  })
  if (res.ok) return true
  const body = await res.json().catch(() => null)
  const hint = body?.error === 'duplicate' && body?.existing ? ` (가입한 계정: ${body.existing})` : ''
  throw new Error((body?.message || '본인인증을 확인하지 못했어요. 다시 해 주세요.') + hint)
}

// ---- 후기 ----
export interface Review {
  id: number
  authorName: string
  rating: number
  content: string
  photoUrl: string | null
  createdAt: string | null
}

export interface ReviewList {
  count: number
  average: number
  items: Review[]
}

export function getReviews(): Promise<ReviewList> {
  return fetch(apiUrl('/api/reviews'), withCreds).then((r) => handle<ReviewList>(r))
}

/** 후기 작성(로그인 필수). 사진은 선택. */
export function createReview(input: {
  rating: number
  content: string
  photo?: File | null
}): Promise<Review> {
  const form = new FormData()
  form.append('rating', String(input.rating))
  form.append('content', input.content)
  if (input.photo) form.append('photo', input.photo)
  return fetch(apiUrl('/api/reviews'), { method: 'POST', body: form, ...withCreds }).then((r) =>
    handle<Review>(r),
  )
}

// ---- 관리자 페이지(/admin) ----

/** 관리자 아이디·비밀번호 로그인. 성공 시 관리자 세션 쿠키가 설정됨. */
export async function adminLogin(username: string, password: string): Promise<void> {
  const res = await fetch(apiUrl('/api/admin/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
    ...withCreds,
  })
  await handle<unknown>(res)
}

export interface DashGameUser {
  /** 간편가입 계정의 가린 이름(구글 · ab***@gmail.com). 아이디 계정은 없다. */
  label?: string | null
  login: string
  createdAt: string | null
  heroes: number
  photoCharacters: number
  drawn: number
  premium: boolean
  paidStars?: number
  passUntil?: string | null
  lastPlayedAt: string | null
}
export interface DashPayment {
  at: string | null
  orderNo: string
  amount: number
  status: 'PAID' | 'CANCELED'
  card: string | null
  coupon: string | null
  buyer: string | null
  title: string | null
  theme: string | null
  product: string | null
}
export interface DashGamePayment {
  id: number
  orderNo: string
  login: string
  product: string
  amount: number
  status: 'PAID' | 'REFUNDED' | 'FAILED' | 'READY'
  paidAt: string | null
  granted: boolean
  refundedAmount: number
  refundedStars: number
  refundedAt: string | null
  refundSynced: boolean
  /** 환불을 접수했고 아직 취소되지 않았으면 접수한 때. 서버가 하루 몇 번 다시 취소한다. */
  refundRequestedAt?: string | null
  cardName: string | null
  note: string | null
}
export interface GameRefundQuote {
  paidWon: number
  won: number
  stars: number
  reason: string
}
export interface DashDaily {
  date: string
  siteSignups: number
  gameSignups: number
  books: number
  payCount: number
  payAmount: number
}
/** 게임 친구 우편 신고 */
export interface DashMailReport {
  id: number
  reason: 'bad' | 'scary' | 'stranger' | 'other' | string
  body: string | null
  sticker: string | null
  sentAt: string | null
  reportedAt: string | null
  handledAt: string | null
  action: string | null
  reporter: string
  reporterNick: string | null
  reported: string | null
  reportedNick: string | null
  reportedOff: boolean
}
/** 광고 링크(?c=이름)별 집계 */
export interface DashSource {
  src: string
  visit: number
  signups: number
  photos: number
  lock: number
  store: number
  payers: number
  won: number
}
export interface AdminDashboardData {
  days: number
  from: string
  to: string
  generatedAt: string
  site: { total: number; period: number; today: number; byProvider: { provider: string; count: number }[] }
  game: {
    available: boolean
    error?: string
    total?: number
    period?: number
    today?: number
    characters?: number
    photoCharacters?: number
    premium?: number
    list: DashGameUser[]
    mailReports?: DashMailReport[]
    sources?: DashSource[]
  }
  payments: {
    paidCount: number
    paidAmount: number
    periodCount: number
    periodAmount: number
    todayCount: number
    todayAmount: number
    canceledCount: number
    canceledAmount: number
    readyCount: number
    failedCount: number
    recent: DashPayment[]
  }
  gamePayments?: {
    paidCount: number
    paidAmount: number
    periodCount: number
    periodAmount: number
    refundedCount: number
    refundedAmount: number
    ungranted: number
    recent: DashGamePayment[]
  }
  books: {
    total: number
    period: number
    today: number
    completed: number
    failed: number
    soldCount: number
    soldAmount: number
  }
  themes: { label: string; group: string; created: number; sold: number; amount: number }[]
  products: { label: string; sold: number; amount: number }[]
  daily: DashDaily[]
}
export function getAdminDashboard(days = 30): Promise<AdminDashboardData> {
  return fetch(apiUrl(`/api/admin/dashboard?days=${days}`), withCreds).then((r) => handle<AdminDashboardData>(r))
}

/** 관리자 '히어로 탐험대' 탭 */
export interface GameMember {
  login: string
  /** 간편가입 계정의 가린 이름(구글 · ab***@gmail.com). 아이디 계정은 없다. */
  label: string | null
  provider: string
  createdAt: string | null
  seenAt: string | null
  loginAt: string | null
  todayMinutes: number
  heroes: number
  photoCharacters: number
  premium: boolean
  paidStars: number
  passUntil: string | null
  paidAmount: number
  payCount: number
  source: string | null
}
export interface GameAccess { at: string; login: string; label: string | null; how: string }
export interface GamePay extends Omit<DashGamePayment, 'id'> {
  /** 앱(구글·애플) 결제에는 없다. */
  id?: number
  store: boolean
  method?: string | null
  createdAt?: string | null
}
export interface GameAdminData {
  days: number
  from: string
  to: string
  today: string
  generatedAt: string
  members: { available: boolean; error?: string; since?: string | null; list: GameMember[]; access: GameAccess[] }
  payments: {
    count: number
    amount: number
    refundedCount: number
    refundedAmount: number
    ungranted: number
    list: GamePay[]
    unfinished: GamePay[]
    unfinishedDays: number
  }
  daily: { date: string; signups: number; visitors: number; payCount: number; payAmount: number }[]
}
export function getGameAdmin(days = 30): Promise<GameAdminData> {
  return fetch(apiUrl(`/api/admin/game?days=${days}`), withCreds).then((r) => handle<GameAdminData>(r))
}

/** 게임 결제: 지금 환불하면 얼마인지(게임 서버가 계산). */
export function getGameRefundQuote(id: number): Promise<GameRefundQuote> {
  return fetch(apiUrl(`/api/admin/game-payments/${id}/refund-quote`), withCreds).then((r) => handle<GameRefundQuote>(r))
}
/** 게임 결제: 다시 지급(grant) · 환불(refund) · 환불 다시 반영(refund-sync). */
export function gamePaymentAction(id: number, action: 'grant' | 'refund' | 'refund-sync'): Promise<DashGamePayment> {
  return fetch(apiUrl(`/api/admin/game-payments/${id}/${action}`), { method: 'POST', ...withCreds }).then((r) =>
    handle<DashGamePayment>(r),
  )
}

export interface CoinPay {
  id: number
  orderNo: string
  login: string
  product: string
  amount: number
  status: 'PAID' | 'REFUNDED' | 'FAILED'
  paidAt: string | null
  refundedAt: string | null
  refundRequestedAt: string | null
  cardName: string | null
  note: string | null
}
/** 코인인베스트 결제 목록(같은 키움페이 상점). */
export function getCoinPays(): Promise<CoinPay[]> {
  return fetch(apiUrl('/api/admin/coin-payments'), withCreds).then((r) => handle<CoinPay[]>(r))
}
/** 코인인베스트 결제: 전액 환불(refund) · 상점관리자에서 취소한 것 반영(refund-sync). */
export function coinPayAction(id: number, action: 'refund' | 'refund-sync'): Promise<CoinPay> {
  return fetch(apiUrl(`/api/admin/coin-payments/${id}/${action}`), { method: 'POST', ...withCreds }).then((r) => handle<CoinPay>(r))
}

/** 게임 친구 우편 신고: 확인(done) · 보낸 아이의 친구 우편 끄기(mute) */
export function gameMailReportAction(id: number, op: 'done' | 'mute'): Promise<{ ok: boolean; op: string }> {
  return fetch(apiUrl(`/api/admin/game-mail-reports/${id}/${op}`), { method: 'POST', ...withCreds }).then((r) => handle<{ ok: boolean; op: string }>(r))
}

// ───────── 고객센터(공지사항·묻고 답하기·환불 요청) ─────────

export interface SupportListItem {
  id: number
  category: string | null
  title: string
  secret: boolean
  readable: boolean
  pinned: boolean
  answered: boolean
  authorName: string
  views: number
  createdAt: string | null
}
export interface SupportPost extends SupportListItem {
  content: string
  answer: string | null
  answeredAt: string | null
  hidden?: boolean
}
export interface SupportPage<T> {
  items: T[]
  page: number
  totalPages: number
  total: number
}
export interface RefundOrder {
  id: number
  label: string
  confirmedAt: string
}
export type RefundStatus = 'RECEIVED' | 'REVIEWING' | 'DONE' | 'REJECTED'
export interface RefundItem {
  id: number
  jobId: number | null
  orderSummary: string
  reason: string
  detail: string
  status: RefundStatus
  reply: string | null
  createdAt: string | null
  updatedAt: string | null
  authorName?: string
  authorIdentity?: string
  contactEmail?: string | null
  contactPhone?: string | null
}

const jsonInit = (method: string, body: unknown): RequestInit => ({
  ...withCreds,
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export function getNotices(page = 0): Promise<SupportPage<SupportListItem>> {
  return fetch(apiUrl(`/api/support/notices?page=${page}`), withCreds).then((r) => handle(r))
}
export function getNotice(id: number): Promise<SupportPost> {
  return fetch(apiUrl(`/api/support/notices/${id}`), withCreds).then((r) => handle(r))
}
export function getQnaList(page = 0): Promise<SupportPage<SupportListItem>> {
  return fetch(apiUrl(`/api/support/qna?page=${page}`), withCreds).then((r) => handle(r))
}
export function getQna(id: number): Promise<SupportPost> {
  return fetch(apiUrl(`/api/support/qna/${id}`), withCreds).then((r) => handle(r))
}
export function createQna(body: { category: string; title: string; content: string; secret: boolean }): Promise<SupportPost> {
  return fetch(apiUrl('/api/support/qna'), jsonInit('POST', body)).then((r) => handle(r))
}
export function getRefundOrders(): Promise<RefundOrder[]> {
  return fetch(apiUrl('/api/support/refunds/orders'), withCreds).then((r) => handle(r))
}
export function getMyRefunds(): Promise<RefundItem[]> {
  return fetch(apiUrl('/api/support/refunds/mine'), withCreds).then((r) => handle(r))
}
export function createRefund(body: {
  jobId: number | null
  orderNote: string
  reason: string
  detail: string
  contactEmail: string
  contactPhone: string
  agree: boolean
}): Promise<RefundItem> {
  return fetch(apiUrl('/api/support/refunds'), jsonInit('POST', body)).then((r) => handle(r))
}

// 관리자
export function getAdminSupportSummary(): Promise<{ unansweredQna: number; openRefunds: number }> {
  return fetch(apiUrl('/api/admin/support/summary'), withCreds).then((r) => handle(r))
}
export function getAdminSupportPosts(kind: 'NOTICE' | 'QNA', page = 0): Promise<SupportPage<SupportPost>> {
  return fetch(apiUrl(`/api/admin/support/posts?kind=${kind}&page=${page}`), withCreds).then((r) => handle(r))
}
export function saveAdminNotice(
  body: { category: string; title: string; content: string; pinned: boolean },
  id?: number,
): Promise<SupportPost> {
  return fetch(
    apiUrl(id ? `/api/admin/support/notices/${id}` : '/api/admin/support/notices'),
    jsonInit(id ? 'PUT' : 'POST', body),
  ).then((r) => handle(r))
}
export function deleteAdminNotice(id: number): Promise<unknown> {
  return fetch(apiUrl(`/api/admin/support/notices/${id}`), { ...withCreds, method: 'DELETE' }).then((r) => handle(r))
}
export function answerAdminQna(id: number, answer: string): Promise<SupportPost> {
  return fetch(apiUrl(`/api/admin/support/qna/${id}/answer`), jsonInit('POST', { answer })).then((r) => handle(r))
}
export function setAdminPostHidden(id: number, value: boolean): Promise<SupportPost> {
  return fetch(apiUrl(`/api/admin/support/posts/${id}/hidden?value=${value}`), { ...withCreds, method: 'POST' }).then((r) =>
    handle(r),
  )
}
export function getAdminRefunds(): Promise<RefundItem[]> {
  return fetch(apiUrl('/api/admin/support/refunds'), withCreds).then((r) => handle(r))
}
export function updateAdminRefund(id: number, status: RefundStatus, reply: string): Promise<RefundItem> {
  return fetch(apiUrl(`/api/admin/support/refunds/${id}`), jsonInit('POST', { status, reply })).then((r) => handle(r))
}
