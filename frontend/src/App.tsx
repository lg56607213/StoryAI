import { useEffect, useRef, useState } from 'react'
import './App.css'
import ImageCropper from './ImageCropper'
import Site from './site/Site'
import { BOOK_ORDER_OPEN } from './site/menu'
import { navigate } from './site/router'
import AdminDashboard from './AdminDashboard'
import MyPage from './MyPage'
import OutlineReview from './OutlineReview'
import ParentVoiceRecorder from './ParentVoiceRecorder'
import PaymentCheckout from './PaymentCheckout'
import CompletionScreen from './CompletionScreen'
import TestLoginForm from './TestLoginForm'
import {
  apiUrl,
  confirmProject,
  createProject,
  getMe,
  getOptions,
  getPayStatus,
  getPayOrder,
  getProject,
  getStyleSamples,
  loginUrl,
  logout,
  startNarrationVideo,
  testEmail,
  uploadPhotos,
  type CharacterInput,
  type JobResponse,
  type Me,
  type Options,
  type PayStatus,
  type PayOrder,
  type StyleSample,
  type ThemeOption,
} from './api'

interface CropQueue {
  charIdx: number
  files: File[]
  pos: number
}

const STEP_LABELS: Record<string, string> = {
  STORY_GENERATION: '스토리 생성 중',
  PAGE_PLANNING: '페이지 구성 중',
  CHARACTER_ANALYSIS: '캐릭터 분석 중',
  PAGE_ILLUSTRATION: '삽화 그리는 중',
  PDF_GENERATION: 'PDF 만드는 중',
  SCENE_SPLIT: '장면 나누는 중',
  IMAGE_GENERATION: '이미지 생성 중',
  VIDEO_GENERATION: '영상 만드는 중',
  VOICE_GENERATION: '나레이션 녹음 중',
  SUBTITLE_GENERATION: '자막 만드는 중',
  VIDEO_COMPOSITION: '영상 합성 중',
}

/** 카카오 로그인 노출 여부. 비즈앱 승인 전이라 일반 사용자는 실패하므로 잠시 숨김(승인되면 true). */
const KAKAO_LOGIN_ENABLED = false

/** 주제 "직접입력"을 나타내는 내부 값(백엔드 enum이 아니므로 전송 시 customTheme으로 변환). */
const CUSTOM_THEME = '__CUSTOM__'

// 진행 상황 표시용 단계 순서(짧은 라벨). 백엔드 WorkflowPlan과 순서를 맞춘다.
const BOOK_STEPS_UI = [
  { code: 'STORY_GENERATION', label: '이야기 짓기' },
  { code: 'PAGE_PLANNING', label: '페이지 나누기' },
  { code: 'CHARACTER_ANALYSIS', label: '우리 아이 분석' },
  { code: 'PAGE_ILLUSTRATION', label: '삽화 그리기' },
  { code: 'PDF_GENERATION', label: '책 완성' },
]
const VIDEO_STEPS_UI = [
  { code: 'STORY_GENERATION', label: '이야기 짓기' },
  { code: 'SCENE_SPLIT', label: '장면 나누기' },
  { code: 'CHARACTER_ANALYSIS', label: '우리 아이 분석' },
  { code: 'IMAGE_GENERATION', label: '그림 그리기' },
  { code: 'VIDEO_GENERATION', label: '영상 만들기' },
  { code: 'VOICE_GENERATION', label: '목소리 입히기' },
  { code: 'SUBTITLE_GENERATION', label: '자막 넣기' },
  { code: 'VIDEO_COMPOSITION', label: '영상 완성' },
]

interface CharacterDraft {
  name: string
  role: string
  /** role === 'CUSTOM' 일 때 직접 입력한 관계 */
  customRole?: string
  photos: File[]
  previews: string[]
}

function App() {
  const [options, setOptions] = useState<Options | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [me, setMe] = useState<Me | null>(null)
  const [view, setView] = useState<'home' | 'create' | 'admin' | 'mypage'>('home')

  // 현재는 책(BOOK)만 제공 — 출력 유형 선택 단계는 없앴다(항상 BOOK).
  const [outputType] = useState('BOOK')
  // 만들기 마법사 단계: 0 주제 · 1 스타일/분량 · 2 등장인물 · 3 특별한 요청
  const [wizardStep, setWizardStep] = useState(0)
  const [styleSamples, setStyleSamples] = useState<StyleSample[]>([])
  const [theme, setTheme] = useState('')
  const [customTheme, setCustomTheme] = useState('')
  const [ageGroup, setAgeGroup] = useState('')
  const [dedication, setDedication] = useState('')
  const [dedicationPhoto, setDedicationPhoto] = useState<File | null>(null)
  const [dedicationPhotoPreview, setDedicationPhotoPreview] = useState<string | null>(null)
  const [storyDirection, setStoryDirection] = useState('')
  const [bookStyle, setBookStyle] = useState('')
  const [bookPages, setBookPages] = useState<number | null>(null)
  // "영어도 함께": 한글·영어 책(왼쪽 한글·오른쪽 영어, 쪽수 2배). 기본은 꺼짐(한글만).
  const [withEnglish, setWithEnglish] = useState(false)
  // 읽어주는 영상 언어(한글·영어 책 + 영상 포함 구매에서만 고른다).
  const [narrationLanguage, setNarrationLanguage] = useState<'KO' | 'BOTH'>('KO')
  const [physical, setPhysical] = useState(false)
  const [videoStyle, setVideoStyle] = useState('')
  const [videoDuration, setVideoDuration] = useState<number | null>(null)
  const [characters, setCharacters] = useState<CharacterDraft[]>([
    { name: '', role: 'MAIN', photos: [], previews: [] },
  ])
  const [cropQueue, setCropQueue] = useState<CropQueue | null>(null)

  const [job, setJob] = useState<JobResponse | null>(null)
  // 확정/결제 이후 단계: 'voice'(영상 주문 목소리 등록) → 'done'(완료 안내). null이면 일반 화면.
  const [postStage, setPostStage] = useState<'voice' | 'done' | null>(null)
  // 녹음은 했지만 아직 "등록하기"를 안 눌러 저장 안 된 상태(넘어가기 전 경고용).
  const [voicePending, setVoicePending] = useState(false)
  const [payStatus, setPayStatus] = useState<PayStatus | null>(null)
  // 결제창에서 돌아온 결과(성공/실패/취소) 배너. null이면 표시 안 함.
  const [payLanding, setPayLanding] = useState<'return' | 'vaccount' | 'fail' | 'cancel' | null>(null)
  // 가상계좌를 받은 뒤 돌아왔을 때 보여 줄 입금 계좌(서버가 키움페이 발급 통지로 받아 둔 것).
  const [payVacct, setPayVacct] = useState<PayOrder | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const pollRef = useRef<number | null>(null)
  // 낭독 영상 자동 트리거 중복 방지(같은 job에 한 번만).
  const narrationTriggeredRef = useRef<number | null>(null)

  // 미리보기 확정(구매) 관련
  const [purchaseType, setPurchaseType] = useState<'PDF' | 'PDF_VIDEO' | 'PDF_VIDEO_BOOK'>('PDF')
  const [email, setEmail] = useState('')
  // 실물(책자) 배송 정보
  const [recipientName, setRecipientName] = useState('')
  const [recipientPhone, setRecipientPhone] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [shippingAddress, setShippingAddress] = useState('')
  const [shippingAddressDetail, setShippingAddressDetail] = useState('')
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    getMe()
      .then(setMe)
      .catch(() => setMe({ authenticated: false }))
  }, [])

  async function onLogout() {
    await logout().catch(() => {})
    setJob(null)
    setView('home')
    // 로그아웃 후 로그인 상태를 다시 받아온다(loginEnabled 유지).
    try {
      setMe(await getMe())
    } catch {
      setMe({ authenticated: false, loginEnabled: true })
    }
  }

  function startCreate() {
    setJob(null)
    setPostStage(null)
    setWizardStep(0)
    setView('create')
  }
  function goHome() {
    setJob(null)
    setPostStage(null)
    setView('home')
  }
  /**
   * 확정/결제 완료 후 흐름으로 진입한다.
   * 영상 포함 주문이면 목소리 등록(voice)부터, 아니면 바로 완료 안내(done).
   * 생성은 이미 백그라운드로 시작됐으므로 사용자는 기다릴 필요가 없다.
   */
  function enterPostFlow(j: JobResponse) {
    setJob(j)
    setPostStage(j.videoIncluded ? 'voice' : 'done')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function goMyPage() {
    setJob(null)
    setPostStage(null)
    setView('mypage')
  }
  /** 마이페이지에서 고른 동화책을 열어 결과 화면으로 이동한다. */
  async function openBook(id: number) {
    try {
      setJob(await getProject(id))
      setPostStage(null)
      setView('create')
    } catch (e) {
      alert('동화책을 불러오지 못했어요: ' + String((e as Error).message ?? e))
    }
  }
  // 발송 설정 확인용: 본인 이메일로 테스트 메일 발송.
  function handleTestEmail() {
    testEmail()
      .then((r) => {
        if (r.sent) {
          alert(`테스트 메일을 ${r.to} 로 보냈어요! 📬\n받은편지함(안 보이면 스팸함)을 확인하세요.`)
        } else {
          alert(
            `발송 실패 ❌\n원인: ${r.error ?? '알 수 없음'}\n(SMTP 설정: ${r.mailConfigured ? '됨' : '안 됨 — Railway 환경변수 확인'})`,
          )
        }
      })
      .catch((e) => alert(`오류: ${e.message}`))
  }

  // 게임(game.todayhero.co.kr) 보호자 화면의 "이번 주 이야기책 → 동화책으로 만들기":
  // ?story=…&title=… 로 오면 '직접 입력' 주제와 '스토리 방향' 칸을 미리 채우고 바로 만들기 흐름으로 간다.
  // 로그인(소셜) 리다이렉트로 페이지가 새로 떠도 남게 sessionStorage 에 둔다. 주문이 만들어지면 지운다.
  const prefill = useRef<{ story: string; title: string } | null>(null)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const fromUrl = (q.get('story') || '').trim()
    let saved: { story: string; title: string } | null = null
    if (fromUrl) {
      saved = { story: fromUrl.slice(0, 300), title: (q.get('title') || '').trim().slice(0, 60) || '친구들과 보낸 일주일' }
      try { sessionStorage.setItem('th_prefill', JSON.stringify(saved)) } catch { /* 무시 */ }
      window.history.replaceState(null, '', window.location.pathname)
    } else {
      try { saved = JSON.parse(sessionStorage.getItem('th_prefill') || 'null') } catch { saved = null }
    }
    if (!saved || !saved.story) return
    if (!BOOK_ORDER_OPEN) {
      // 새 주문을 쉬는 동안에는 만들기 대신 안내를 보여 준다.
      if (fromUrl) navigate('/book', { replace: true })
      return
    }
    prefill.current = saved
    setStoryDirection(saved.story)
    setCustomTheme(saved.title)
    setTheme(CUSTOM_THEME)
    startCreate()
  }, [])

  useEffect(() => {
    getOptions()
      .then((o) => {
        setOptions(o)
        setTheme(prefill.current ? CUSTOM_THEME : (o.themes[0]?.code ?? ''))
        setAgeGroup(o.ageGroups[0]?.code ?? '')
        setBookStyle(o.bookStyles[0]?.code ?? '')
        setBookPages(o.bookPageOptions[0] ?? null)
        setVideoStyle(o.videoStyles[0]?.code ?? '')
        setVideoDuration(o.videoDurationOptions[0] ?? null)
      })
      .catch((e) => setLoadError(String(e.message ?? e)))
    getStyleSamples().then(setStyleSamples).catch(() => setStyleSamples([]))
    getPayStatus().then(setPayStatus).catch(() => setPayStatus({ enabled: false, ready: false }))

    // 결제창에서 돌아온 랜딩(/pay/return|fail|cancel?job=ID) 처리:
    // 배너를 띄우고 해당 주문을 다시 불러온다(결제 완료면 전체 생성이 시작됨).
    const path = window.location.pathname
    const m = path.match(/^\/pay\/(return|fail|cancel)$/)
    if (m) {
      const search = new URLSearchParams(window.location.search)
      // 가상계좌(?vacct=1)는 계좌만 받은 상태 — 입금이 확인돼야 제작이 시작된다.
      const kind = (m[1] === 'return' && search.get('vacct') === '1' ? 'vaccount' : m[1]) as 'return' | 'vaccount' | 'fail' | 'cancel'
      const jobId = Number(search.get('job'))
      // PC 결제 팝업(TYPE=P) 안에서 돌아온 경우: 부모창에 결과를 알리고 팝업을 닫는다.
      if (window.opener && window.opener !== window) {
        try {
          window.opener.postMessage({ __kiwoompay: true, kind, jobId }, window.location.origin)
        } catch {
          // 무시
        }
        window.close()
        return
      }
      landFromPay(kind, jobId)
      // 주소창을 정리해 새로고침 시 배너가 반복되지 않게 한다.
      navigate('/', { replace: true })
    }
  }, [])

  /** 결제창에서 돌아왔을 때(현재창 또는 팝업→부모창 메시지): 배너를 띄우고 주문을 다시 읽는다. */
  function landFromPay(kind: 'return' | 'vaccount' | 'fail' | 'cancel', jobId: number) {
    setPayLanding(kind)
    setPayVacct(null)
    if (!jobId) return
    getProject(jobId)
      .then((j) => {
        if (kind === 'return') {
          // 결제 성공: 통지로 전체 생성이 시작됨 → 목소리 등록/완료 안내 흐름으로.
          enterPostFlow(j)
        } else {
          setJob(j)
        }
      })
      .catch(() => {})
    if (kind === 'vaccount') {
      // 발급 통지가 조금 늦게 올 수 있어 몇 번 다시 읽는다.
      let tries = 0
      const pull = () => {
        getPayOrder(jobId)
          .then((o) => {
            if (o.vaccount?.accountNo || tries >= 5) setPayVacct(o)
            else { tries += 1; window.setTimeout(pull, 1500) }
          })
          .catch(() => {})
      }
      pull()
    }
  }

  // PC 결제 팝업(TYPE=P)에서 결제 완료/취소 후 보내온 결과 메시지 처리(부모창).
  useEffect(() => {
    function onMsg(e: MessageEvent) {
      if (e.origin !== window.location.origin) return
      const d = e.data as { __kiwoompay?: boolean; kind?: 'return' | 'vaccount' | 'fail' | 'cancel'; jobId?: number }
      if (!d || !d.__kiwoompay || !d.kind) return
      landFromPay(d.kind, d.jobId ?? 0)
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [])

  // 스타일 샘플이 아직 생성 중이면(첫 방문 시 백그라운드 생성) 준비될 때까지 잠깐씩 다시 불러온다.
  useEffect(() => {
    if (styleSamples.length === 0 || styleSamples.every((s) => s.ready)) return
    const t = window.setTimeout(() => {
      getStyleSamples().then(setStyleSamples).catch(() => {})
    }, 8000)
    return () => window.clearTimeout(t)
  }, [styleSamples])

  // 생성 후 완료까지 폴링
  useEffect(() => {
    if (!job || job.status === 'COMPLETED' || job.status === 'FAILED') return
    pollRef.current = window.setInterval(async () => {
      try {
        setJob(await getProject(job.id))
      } catch {
        // 일시 오류는 무시하고 다음 폴링에서 재시도
      }
    }, 700)
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current)
    }
  }, [job])

  // 낭독 영상 생성 중이면 준비될 때까지 폴링(완료 화면에서만 트리거됨).
  useEffect(() => {
    if (!job || job.narrationVideoStatus !== 'generating') return
    const t = window.setInterval(async () => {
      try {
        setJob(await getProject(job.id))
      } catch {
        // 일시 오류 무시
      }
    }, 2500)
    return () => window.clearInterval(t)
  }, [job])

  // 영상 포함 주문이 완성되면 낭독 영상 생성을 자동 시작한다(수동 버튼도 유지).
  useEffect(() => {
    if (
      job &&
      job.status === 'COMPLETED' &&
      job.outputType === 'BOOK' &&
      job.videoIncluded &&
      (!job.narrationVideoStatus || job.narrationVideoStatus === 'none') &&
      narrationTriggeredRef.current !== job.id
    ) {
      narrationTriggeredRef.current = job.id
      setJob({ ...job, narrationVideoStatus: 'generating' })
      startNarrationVideo(job.id).catch(() => {})
    }
  }, [job])

  /** 부모 목소리가 등록되면 그 목소리로 낭독 영상을 다시 만든다. */
  async function handleParentVoiceRegistered(updated: JobResponse) {
    narrationTriggeredRef.current = updated.id
    setJob({ ...updated, narrationVideoStatus: 'generating' })
    try {
      await startNarrationVideo(updated.id)
    } catch (e) {
      alert('영상 재생성을 시작하지 못했어요: ' + String((e as Error).message ?? e))
    }
  }

  async function handleMakeNarration() {
    if (!job) return
    try {
      narrationTriggeredRef.current = job.id
      await startNarrationVideo(job.id)
      setJob({ ...job, narrationVideoStatus: 'generating' })
    } catch (e) {
      alert('영상 만들기를 시작하지 못했어요: ' + String((e as Error).message ?? e))
    }
  }

  const isBook = outputType === 'BOOK'

  // 주제: 목록 선택 또는 직접입력(문구 필수). 인물: 이름·사진 필수, 직접입력 관계면 문구도 필수.
  const themeReady = theme === CUSTOM_THEME ? !!customTheme.trim() : !!theme
  const canSubmit =
    themeReady &&
    !!ageGroup &&
    (isBook ? !!bookStyle && !!bookPages : !!videoStyle && !!videoDuration) &&
    characters.every(
      (c) =>
        c.name.trim() &&
        c.photos.length > 0 &&
        (c.role !== 'CUSTOM' || !!c.customRole?.trim()),
    ) &&
    !submitting

  // 마법사 단계별 진행 가능 여부.
  const charactersReady = characters.every(
    (c) => c.name.trim() && c.photos.length > 0 && (c.role !== 'CUSTOM' || !!c.customRole?.trim()),
  )
  const stepValid = [themeReady && !!ageGroup, !!bookStyle && !!bookPages, charactersReady, true]
  const WIZARD_TITLES = ['주제', '스타일 · 분량', '등장인물', '특별한 요청']

  function updateCharacter(idx: number, patch: Partial<CharacterDraft>) {
    setCharacters((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)))
  }

  function addCharacter() {
    setCharacters((prev) => [
      ...prev,
      { name: '', role: 'YOUNGER_SIBLING', photos: [], previews: [] },
    ])
  }

  function removeCharacter(idx: number) {
    setCharacters((prev) => prev.filter((_, i) => i !== idx))
  }

  function onPhotosPick(idx: number, files: FileList | null) {
    if (!files || files.length === 0) return
    // 바로 담지 않고 크롭 모달로 보냄(부모+자녀 사진에서 자녀만 자르도록)
    setCropQueue({ charIdx: idx, files: Array.from(files), pos: 0 })
  }

  function addPhotoToChar(idx: number, file: File) {
    setCharacters((prev) =>
      prev.map((c, i) =>
        i === idx
          ? { ...c, photos: [...c.photos, file], previews: [...c.previews, URL.createObjectURL(file)] }
          : c,
      ),
    )
  }

  function advanceCrop() {
    setCropQueue((q) => {
      if (!q) return null
      const next = q.pos + 1
      return next < q.files.length ? { ...q, pos: next } : null
    })
  }

  function onCropConfirm(cropped: File) {
    if (cropQueue) addPhotoToChar(cropQueue.charIdx, cropped)
    advanceCrop()
  }

  function onCropSkip() {
    if (cropQueue) addPhotoToChar(cropQueue.charIdx, cropQueue.files[cropQueue.pos])
    advanceCrop()
  }

  function removePhoto(idx: number, photoIdx: number) {
    setCharacters((prev) =>
      prev.map((c, i) =>
        i === idx
          ? {
              ...c,
              photos: c.photos.filter((_, p) => p !== photoIdx),
              previews: c.previews.filter((_, p) => p !== photoIdx),
            }
          : c,
      ),
    )
  }

  async function onSubmit() {
    if (!options) return
    setSubmitError(null)
    setSubmitting(true)
    try {
      // 각 인물의 사진을 서버에 업로드해 URL을 받는다.
      const chars: CharacterInput[] = []
      for (const c of characters) {
        const urls = await uploadPhotos(c.photos)
        chars.push({
          name: c.name.trim(),
          role: c.role,
          customRole: c.role === 'CUSTOM' ? c.customRole?.trim() || undefined : undefined,
          photoUrls: urls,
        })
      }
      // 헌정 페이지용 가족 사진(선택) — 변환 없이 원본 그대로 삽입.
      let dedicationPhotoUrl: string | undefined
      if (dedicationPhoto) {
        const [url] = await uploadPhotos([dedicationPhoto])
        dedicationPhotoUrl = url
      }
      const isCustomTheme = theme === CUSTOM_THEME
      const created = await createProject({
        outputType,
        // 직접입력이면 enum 대신 customTheme으로 보낸다(백엔드가 기본 분류를 채운다).
        theme: isCustomTheme ? null : theme,
        customTheme: isCustomTheme ? customTheme.trim() : undefined,
        ageGroup,
        dedication: dedication.trim() || undefined,
        dedicationPhotoUrl,
        storyDirection: storyDirection.trim() || undefined,
        physicalBookRequested: isBook ? physical : false,
        bookStyle: isBook ? bookStyle : null,
        bookPages: isBook ? bookPages : null,
        bookLanguage: isBook && withEnglish ? 'KO_EN' : 'KO',
        videoStyle: isBook ? null : videoStyle,
        videoDurationSec: isBook ? null : videoDuration,
        characters: chars,
      })
      setJob(created)
      prefill.current = null
      try { sessionStorage.removeItem('th_prefill') } catch { /* 무시 */ }
    } catch (e) {
      setSubmitError(String((e as Error).message ?? e))
    } finally {
      setSubmitting(false)
    }
  }

  function reset() {
    setJob(null)
    setSubmitError(null)
  }

  async function onConfirm() {
    if (!job) return
    setSubmitError(null)
    // 이메일은 기본, 책자는 배송 정보 필수.
    if (!email.trim()) {
      setSubmitError('완성본을 받을 이메일을 입력해 주세요.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setSubmitError('이메일 주소 형식을 확인해 주세요. (예: parent@example.com)')
      return
    }
    if (
      purchaseType === 'PDF_VIDEO_BOOK' &&
      (!recipientName.trim() || !recipientPhone.trim() || !shippingAddress.trim())
    ) {
      setSubmitError('책자 배송을 위해 받는 사람 이름·연락처·주소를 입력해 주세요.')
      return
    }
    setConfirming(true)
    try {
      const updated = await confirmProject(job.id, {
        purchaseType,
        deliveryEmail: email.trim() || undefined,
        ...(job.bookLanguage === 'KO_EN' && purchaseType !== 'PDF' ? { narrationLanguage } : {}),
        ...(purchaseType === 'PDF_VIDEO_BOOK'
          ? {
              recipientName: recipientName.trim(),
              recipientPhone: recipientPhone.trim(),
              postalCode: postalCode.trim() || undefined,
              shippingAddress: shippingAddress.trim(),
              shippingAddressDetail: shippingAddressDetail.trim() || undefined,
            }
          : {}),
      })
      if (payStatus?.enabled) {
        // 결제 활성화: 확정만 되고 생성은 아직. 결제 화면(PaymentCheckout)으로 전환.
        setJob(updated)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else {
        // 결제 미사용: 확정 즉시 생성 시작 → 목소리 등록/완료 안내 흐름으로.
        enterPostFlow(updated)
      }
    } catch (e) {
      setSubmitError(String((e as Error).message ?? e))
    } finally {
      setConfirming(false)
    }
  }

  // 홈(랜딩) 화면. 서버 답을 기다리지 않고 바로 보여 준다(서버가 잠깐 쉬어도 홈페이지와 게임 접속 단추는 열린다).
  if (view === 'home') {
    return (
      <Site
        me={me}
        onStart={startCreate}
        onBooks={me?.authenticated ? goMyPage : startCreate}
        onLogout={onLogout}
        onAdmin={me?.isAdmin ? () => setView('admin') : undefined}
        onMyPage={me?.authenticated ? () => setView('mypage') : undefined}
      />
    )
  }

  if (loadError) {
    return (
      <main className="app">
        <div className="card error">
          <h2>백엔드에 연결할 수 없습니다</h2>
          <p>{loadError}</p>
          <p className="muted">백엔드(:8080)가 실행 중인지 확인해 주세요.</p>
        </div>
      </main>
    )
  }

  if (!options || me === null) {
    return (
      <main className="app">
        <div className="card">불러오는 중…</div>
      </main>
    )
  }

  // 주제를 갈래별로 묶는다(배경·모험 먼저, 생활 습관 다음). options가 확정된 이후라 안전.
  const themeGroups: [string, ThemeOption[]][] = (['BACKGROUND', 'HABIT'] as const)
    .map((cat) => [cat, options.themes.filter((t) => t.category === cat)] as [string, ThemeOption[]])
    .filter(([, list]) => list.length > 0)

  if (view === 'admin') {
    return <AdminDashboard onHome={goHome} />
  }

  // 새 주문을 쉬는 동안 만들기 화면으로 오면(주문을 고르지 않은 채) 내 동화책을 보여 준다.
  if (view === 'mypage' || (view === 'create' && !job && !BOOK_ORDER_OPEN && me.authenticated)) {
    return (
      <MyPage
        me={me}
        onHome={goHome}
        onStart={BOOK_ORDER_OPEN ? startCreate : undefined}
        onLogout={onLogout}
        onOpenBook={openBook}
      />
    )
  }

  // (여기부터는 view === 'create') 로그인 안 했으면 → 로그인 화면.
  if (!me.authenticated && (me.loginEnabled || me.testLoginEnabled)) {
    return (
      <main className="app">
        <div className="login-bar">
          <button className="btn ghost small" onClick={goHome}>← 홈</button>
        </div>
        <div className="login-screen">
          <header className="hero">
            <h1>TodayHero</h1>
            <p>아이 사진으로 만드는 우리 아이 주인공 동화책</p>
          </header>
          <section className="card login-card">
            <p className="login-lead">{BOOK_ORDER_OPEN ? '로그인하고 우리 아이 동화를 만들어보세요' : '로그인하면 주문하신 동화책을 볼 수 있어요'}</p>
            {me.loginEnabled && (
              <>
                {KAKAO_LOGIN_ENABLED && (
                  <a className="btn login-kakao" href={loginUrl('kakao')}>카카오로 시작하기</a>
                )}
                <a className="btn login-google" href={loginUrl('google')}>구글로 시작하기</a>
              </>
            )}
            {me.testLoginEnabled && (
              <>
                {me.loginEnabled && <div className="login-divider">또는</div>}
                <TestLoginForm onSuccess={() => getMe().then(setMe).catch(() => {})} />
              </>
            )}
            <p className="muted small center">로그인하면 만든 동화를 내 계정에 안전하게 보관해요</p>
          </section>
        </div>
      </main>
    )
  }

  // 확정/결제 이후 흐름: 목소리 등록(영상 주문) → 완료 안내. 생성은 백그라운드로 진행 중.
  if (job && postStage === 'done') {
    return <CompletionScreen job={job} onHome={goHome} onMyPage={goMyPage} />
  }
  if (job && postStage === 'voice') {
    return (
      <main className="app">
        <header className="hero">
          <h1>TodayHero</h1>
          <p>우리 아이가 주인공인 동화</p>
        </header>
        <div className="card result">
          <div className="check">🎙️</div>
          <h2>엄마·아빠 목소리로 읽어드릴까요?</h2>
          <p className="muted">
            영상의 <b>이야기 서술</b>을 부모님 목소리로 들려드려요. (등장인물 대사는 캐릭터 목소리)
            <br />
            아래 글을 30초만 읽어 녹음하면 돼요. 원치 않으시면 건너뛰어도 좋아요.
          </p>
          <ParentVoiceRecorder
            jobId={job.id}
            hasParentVoice={job.hasParentVoice}
            onRegistered={(j) => {
              setJob(j)
              setVoicePending(false)
            }}
            onPendingChange={setVoicePending}
          />
          <div className="done-actions">
            <button
              className="btn primary"
              onClick={() => {
                if (
                  voicePending &&
                  !window.confirm(
                    '녹음하신 목소리를 아직 등록하지 않았어요.\n"이 목소리로 등록하기" 버튼을 눌러야 저장됩니다.\n\n그래도 목소리 없이 넘어갈까요?',
                  )
                )
                  return
                setPostStage('done')
              }}
            >
              다음
            </button>
            {!job.hasParentVoice && (
              <button
                className="btn ghost"
                onClick={() => {
                  if (
                    voicePending &&
                    !window.confirm('녹음을 등록하지 않고 건너뛰면 목소리가 저장되지 않아요. 건너뛸까요?')
                  )
                    return
                  setPostStage('done')
                }}
              >
                건너뛰기
              </button>
            )}
          </div>
        </div>
      </main>
    )
  }

  // 생성 진행/완료 화면
  if (job) {
    const done = job.status === 'COMPLETED'
    const failed = job.status === 'FAILED'
    // 줄거리 확인 단계(그림 생성 전)
    const isOutline = done && job.outputType === 'BOOK' && job.bookPhase === 'OUTLINE'
    // 책 미리보기 완료 = 확정(구매) 단계
    const isPreview = done && job.outputType === 'BOOK' && job.bookPhase === 'PREVIEW'
    const isFinal = done && !isOutline && !isPreview
    return (
      <main className="app">
        <header className="hero">
          <h1>TodayHero</h1>
          <p>우리 아이가 주인공인 동화</p>
        </header>
        <div className="card result">
          {payLanding && (
            <div className={`pay-banner ${payLanding === 'return' || payLanding === 'vaccount' ? 'ok' : 'warn'}`}>
              {payLanding === 'return' ? (
                <>💳 결제가 접수되었어요. 결제가 확인되면 전체 책 제작이 자동으로 시작됩니다.</>
              ) : payLanding === 'vaccount' ? (
                <div>
                  🏦 가상계좌가 발급되었어요. 아래 계좌로 입금하면 전체 책 제작이 자동으로 시작됩니다.
                  {payVacct?.vaccount?.accountNo ? (
                    <div className="pay-vacct">
                      <b>{payVacct.vaccount.bankName} {payVacct.vaccount.accountNo}</b>
                      {payVacct.vaccount.receiverName && <> · 예금주 {payVacct.vaccount.receiverName}</>}
                      {payVacct.amount != null && <> · {payVacct.amount.toLocaleString()}원</>}
                      {payVacct.vaccount.depositEndDate && (
                        <> · 입금 기한 {payVacct.vaccount.depositEndDate.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2}).*$/, '$1.$2.$3 $4:$5')}</>
                      )}
                    </div>
                  ) : (
                    <div className="pay-vacct">계좌 번호는 결제창에 안내된 것과 같고, 잠시 뒤 이 자리에도 표시돼요.</div>
                  )}
                </div>
              ) : payLanding === 'fail' ? (
                <>결제에 실패했어요. 다시 시도하거나 다른 카드로 결제해 주세요.</>
              ) : (
                <>결제가 취소되었어요. 준비되면 다시 결제하실 수 있어요.</>
              )}
              <button className="linklike" onClick={() => setPayLanding(null)}>닫기</button>
            </div>
          )}
          {!done && !failed && (() => {
            const order = job.outputType === 'BOOK' ? BOOK_STEPS_UI : VIDEO_STEPS_UI
            const curIdx = Math.max(0, order.findIndex((s) => s.code === job.currentStep))
            const pct = Math.round(((curIdx + 0.5) / order.length) * 100)
            const hint =
              job.bookPhase === 'OUTLINE'
                ? '먼저 이야기의 줄거리를 지어 보여드릴게요. 잠깐이면 돼요 ✍️'
                : job.currentStep === 'PAGE_ILLUSTRATION'
                  ? '삽화는 페이지마다 한 장씩 정성껏 그려서 가장 오래 걸려요. 조금만 기다려 주세요 🎨'
                  : job.bookPhase === 'PREVIEW'
                    ? '표지와 앞부분을 먼저 보여드릴게요. 보통 1~3분 걸려요.'
                    : '완성본을 만드는 중이에요. 페이지가 많아 몇 분 걸릴 수 있어요.'
            return (
              <>
                <div className="spinner" />
                <h2>{STEP_LABELS[job.currentStep] ?? '만드는 중'}</h2>
                <div className="gen-bar">
                  <div className="gen-bar-fill" style={{ width: `${pct}%` }} />
                </div>
                <ol className="gen-steps">
                  {order.map((s, i) => (
                    <li
                      key={s.code}
                      className={i < curIdx ? 'done' : i === curIdx ? 'active' : ''}
                    >
                      <span className="gen-dot">{i < curIdx ? '✓' : i + 1}</span>
                      {s.label}
                    </li>
                  ))}
                </ol>
                <p className="muted small">{hint}</p>
              </>
            )
          })()}
          {failed && (
            <>
              <h2>생성에 실패했어요</h2>
              <p className="error-text">{job.errorMessage}</p>
            </>
          )}
          {isOutline && (
            <OutlineReview
              job={job}
              onUpdated={(j) => {
                setJob(j)
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            />
          )}
          {isPreview && job.confirmed && !job.paid && payStatus?.enabled && (
            <PaymentCheckout job={job} ready={!!payStatus.ready} methods={payStatus.methods ?? []} onProceed={enterPostFlow} />
          )}
          {isPreview && !(job.confirmed && !job.paid && payStatus?.enabled) && (
            <>
              <div className="check">👀</div>
              <h2>{job.generatedTitle ?? '미리보기가 나왔어요!'}</h2>
              <p className="muted">표지와 앞부분을 먼저 보여드려요. 마음에 들면 전체 책을 만들어 드릴게요.</p>
              {job.resultUrl && (
                <a className="btn ghost" href={apiUrl(job.resultUrl)} target="_blank" rel="noreferrer">
                  미리보기 열어보기
                </a>
              )}
              <label className="field-label">받는 방법</label>
              <div className="tier-list">
                {(options?.pricing.bundles ?? []).map((b) => {
                  const price = b.prices.find((p) => p.pages === job.bookPages)?.priceKrw
                  return (
                    <button
                      key={b.code}
                      className={`tier ${purchaseType === b.code ? 'on' : ''}`}
                      onClick={() => {
                        setPurchaseType(b.code as typeof purchaseType)
                        setSubmitError(null)
                      }}
                    >
                      <span className="tier-label">{b.label}</span>
                      <span className="tier-price">
                        {price != null ? `${price.toLocaleString()}원` : ''}
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="muted small center">모든 금액 VAT 포함 · 영상은 "읽어주는 동화 영상"으로 함께 제공</p>
              {job.bookLanguage === 'KO_EN' && purchaseType !== 'PDF' && (
                <>
                  <label className="field-label">영상은 어떤 말로 읽어 드릴까요?</label>
                  <div className="chips">
                    {(
                      [
                        ['KO', '한국어'],
                        ['BOTH', '둘 다'],
                      ] as const
                    ).map(([code, label]) => (
                      <button
                        key={code}
                        className={`chip ${narrationLanguage === code ? 'on' : ''}`}
                        onClick={() => setNarrationLanguage(code)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {narrationLanguage === 'BOTH' && (
                    <p className="muted small">장면마다 한국어로 읽은 뒤 영어로 한 번 더 읽어요. 영상이 두 배쯤 길어져요.</p>
                  )}
                </>
              )}
              <label className="field-label">완성본 받을 이메일 (필수)</label>
              <input
                className="text"
                type="email"
                placeholder="이메일 주소"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setSubmitError(null)
                }}
              />
              {purchaseType === 'PDF_VIDEO_BOOK' && (
                <div className="ship-box">
                  <p className="muted small ship-note">
                    📦 실물 하드커버로 배송해 드려요. <b>PDF·영상도 이메일로 함께 보내드립니다.</b>
                  </p>
                  <label className="field-label">받는 사람 이름</label>
                  <input
                    className="text"
                    placeholder="이름"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                  />
                  <label className="field-label">연락처</label>
                  <input
                    className="text"
                    type="tel"
                    placeholder="010-0000-0000"
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                  />
                  <label className="field-label">배송 주소</label>
                  <input
                    className="text"
                    placeholder="우편번호"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                  />
                  <input
                    className="text ship-addr"
                    placeholder="주소 (도로명/지번)"
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                  />
                  <input
                    className="text ship-addr"
                    placeholder="상세주소 (동/호수 등)"
                    value={shippingAddressDetail}
                    onChange={(e) => setShippingAddressDetail(e.target.value)}
                  />
                </div>
              )}
              {submitError && <p className="error-text center">{submitError}</p>}
              <button className="btn primary" disabled={confirming} onClick={onConfirm}>
                {confirming ? '주문 확정 중…' : payStatus?.enabled ? '주문 확정하고 결제하기' : '이걸로 전체 만들기'}
              </button>
              <p className="muted small">
                {payStatus?.enabled
                  ? '주문을 확정하면 결제 화면으로 넘어가요. 결제 완료 후 전체 책이 만들어집니다.'
                  : '전체 생성은 몇 분 걸려요.'}
              </p>
            </>
          )}
          {isFinal && (
            <>
              <div className="check">✓</div>
              <h2>{job.generatedTitle ?? '완성되었어요!'}</h2>
              <p className="muted">
                {job.outputType === 'BOOK' ? '동화책' : '영상'}
                {job.physicalBookRequested && ' · 실물(인쇄본) 요청됨'}
              </p>
              {job.outputType === 'BOOK' && job.resultUrl ? (
                <a className="btn primary" href={apiUrl(job.resultUrl)} target="_blank" rel="noreferrer">
                  전체 책 다운로드
                </a>
              ) : (
                <p className="muted">영상 다운로드는 준비 중입니다.</p>
              )}
              {job.deliveryEmail && (
                <p className={`email-status ${job.emailSent ? 'ok' : 'fail'}`}>
                  {job.emailSent
                    ? `✅ 완성본을 ${job.deliveryEmail} 로 이메일로 보냈어요. (스팸함도 확인해 주세요)`
                    : `⚠️ 이메일(${job.deliveryEmail}) 발송이 아직 안 됐어요. 위 다운로드 버튼으로 받아주세요.`}
                </p>
              )}
              {job.physicalBookRequested && (
                <p className="notice">
                  실물 인쇄본으로 요청하셨습니다. 결제 후 인쇄·배송됩니다. (결제 연동 준비 중)
                </p>
              )}
              {job.outputType === 'BOOK' && job.videoIncluded && (
                <div className="narration-box">
                  <h3>🎬 읽어주는 동화 영상</h3>
                  {job.narrationVideoStatus === 'ready' && job.narrationVideoUrl ? (
                    <>
                      <video
                        className="narration-video"
                        src={apiUrl(job.narrationVideoUrl)}
                        controls
                        playsInline
                      />
                      <a
                        className="btn ghost"
                        href={apiUrl(job.narrationVideoUrl)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        영상 다운로드
                      </a>
                      <button className="btn ghost small" onClick={handleMakeNarration}>
                        🔄 영상 다시 만들기
                      </button>
                    </>
                  ) : job.narrationVideoStatus === 'generating' ? (
                    <p className="muted">영상을 만들고 있어요… 목소리를 나눠 녹음하는 중이라 몇 분 걸려요. ⏳</p>
                  ) : job.narrationVideoStatus === 'voice_failed' ? (
                    <div className="voice-fail-box">
                      <p className="email-status fail">
                        🎙️ 녹음하신 <b>부모님 목소리를 처리하지 못했어요.</b> 목소리 없이 영상을 보내드리지
                        않고 기다리고 있어요.
                      </p>
                      <p className="muted small">
                        아래에서 <b>다시 녹음</b>해 주시면, 그 목소리로 영상을 완성해 바로 보내드립니다.
                      </p>
                    </div>
                  ) : (
                    <>
                      <p className="muted">
                        페이지 그림에 목소리를 입혀 동화를 읽어주는 영상으로 만들어 드려요.
                        (인물마다 목소리가 달라요)
                      </p>
                      {job.narrationVideoStatus === 'failed' && (
                        <p className="email-status fail">
                          ⚠️ 지난번 생성이 실패했어요. 다시 시도해 주세요.
                        </p>
                      )}
                      <button className="btn primary" onClick={handleMakeNarration}>
                        읽어주는 영상 만들기
                      </button>
                    </>
                  )}
                  <ParentVoiceRecorder
                    jobId={job.id}
                    hasParentVoice={job.hasParentVoice}
                    onRegistered={handleParentVoiceRegistered}
                  />
                </div>
              )}
            </>
          )}
          <button className="btn ghost" onClick={reset}>
            새로 만들기
          </button>
        </div>
      </main>
    )
  }

  // 생성 폼
  return (
    <main className="app">
      <div className="login-bar">
        <button className="btn ghost small" onClick={goHome}>← 홈</button>
        <span className="login-bar-spacer" />
        {me?.authenticated ? (
          <>
            {me.isAdmin && (
              <button className="btn ghost small" onClick={() => setView('admin')}>📊 관리자</button>
            )}
            <button className="btn ghost small" onClick={handleTestEmail}>✉️ 메일테스트</button>
            <span className="muted small">{me.name ?? '회원'}님</span>
            <button className="btn ghost small" onClick={onLogout}>로그아웃</button>
          </>
        ) : null}
      </div>
      <header className="hero">
        <h1>TodayHero</h1>
        <p>아이 사진으로 만드는 우리 아이 주인공 동화책</p>
      </header>

      <div className="wiz-steps">
        {WIZARD_TITLES.map((t, i) => (
          <div
            key={t}
            className={`wiz-step ${i === wizardStep ? 'on' : ''} ${i < wizardStep ? 'done' : ''}`}
          >
            <span className="wiz-dot">{i < wizardStep ? '✓' : i + 1}</span>
            <span className="wiz-label">{t}</span>
          </div>
        ))}
      </div>

      {wizardStep === 0 && (
      <section className="card">
        <h3 className="step">주제를 골라주세요</h3>
        {themeGroups.map(([cat, list]) => (
          <div key={cat} className="theme-group">
            <p className="theme-group-label">
              {cat === 'HABIT' ? '🪥 생활 습관 (아이 습관 들이기)' : '🏰 배경 · 모험'}
            </p>
            <div className="chips">
              {list.map((o) => (
                <button
                  key={o.code}
                  className={`chip ${theme === o.code ? 'on' : ''}`}
                  onClick={() => setTheme(o.code)}
                >
                  {o.label}
                </button>
              ))}
              {cat === 'HABIT' && (
                <button
                  className={`chip ${theme === CUSTOM_THEME ? 'on' : ''}`}
                  onClick={() => setTheme(CUSTOM_THEME)}
                >
                  ✏️ 직접입력
                </button>
              )}
            </div>
          </div>
        ))}
        {theme === CUSTOM_THEME && (
          <input
            className="text"
            placeholder="원하는 주제를 적어주세요 (예: 발레리나가 되는 날, 첫 등원)"
            value={customTheme}
            maxLength={60}
            onChange={(e) => setCustomTheme(e.target.value)}
          />
        )}
        <label className="field-label">대상 연령 (글의 분량·표현이 맞춰집니다)</label>
        <div className="chips">
          {options.ageGroups.map((o) => (
            <button
              key={o.code}
              className={`chip ${ageGroup === o.code ? 'on' : ''}`}
              onClick={() => setAgeGroup(o.code)}
            >
              {o.label}
            </button>
          ))}
        </div>
      </section>
      )}

      {wizardStep === 1 && (
      <section className="card">
        <h3 className="step">그림 스타일 &amp; 분량</h3>
        {isBook ? (
          <>
            <label className="field-label">그림 스타일 <span className="muted small">— 예시를 보고 골라주세요</span></label>
            <div className="style-grid">
              {options.bookStyles.map((o) => {
                const sample = styleSamples.find((s) => s.code === o.code)
                return (
                  <button
                    key={o.code}
                    type="button"
                    className={`style-card ${bookStyle === o.code ? 'on' : ''}`}
                    onClick={() => setBookStyle(o.code)}
                  >
                    <div className="style-thumb">
                      {sample?.url ? (
                        <img
                          src={apiUrl(sample.url)}
                          alt={o.label}
                          loading="lazy"
                          onError={(e) => {
                            ;(e.currentTarget as HTMLImageElement).style.visibility = 'hidden'
                          }}
                        />
                      ) : (
                        <span className="style-thumb-ph">🎨</span>
                      )}
                    </div>
                    <span className="style-card-label">{o.label}</span>
                  </button>
                )
              })}
            </div>
            <label className="field-label">페이지 수</label>
            <div className="chips">
              {options.bookPageOptions.map((p) => (
                <button
                  key={p}
                  className={`chip ${bookPages === p ? 'on' : ''}`}
                  onClick={() => setBookPages(p)}
                >
                  {withEnglish ? `${p}장면 · ${p * 2}쪽` : `${p}페이지`}
                </button>
              ))}
            </div>
            <label className="check-row">
              <input
                type="checkbox"
                checked={withEnglish}
                onChange={(e) => setWithEnglish(e.target.checked)}
              />
              영어도 함께 (왼쪽 한글 · 오른쪽 영어, 쪽수 2배)
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={physical}
                onChange={(e) => setPhysical(e.target.checked)}
              />
              실물 인쇄본으로 받기 (배송)
            </label>
          </>
        ) : (
          <>
            <label className="field-label">애니메이션 스타일</label>
            <div className="chips">
              {options.videoStyles.map((o) => (
                <button
                  key={o.code}
                  className={`chip ${videoStyle === o.code ? 'on' : ''}`}
                  onClick={() => setVideoStyle(o.code)}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <label className="field-label">길이</label>
            <div className="chips">
              {options.videoDurationOptions.map((d) => (
                <button
                  key={d}
                  className={`chip ${videoDuration === d ? 'on' : ''}`}
                  onClick={() => setVideoDuration(d)}
                >
                  약 {Math.round(d / 60)}분
                </button>
              ))}
            </div>
          </>
        )}
      </section>
      )}

      {wizardStep === 2 && (
      <section className="card">
        <h3 className="step">등장인물</h3>
        <p className="muted small">
          첫 번째 인물이 주인공이에요. 둘째나 친구를 함께 추가할 수 있어요.
        </p>
        <div className="photo-guide">
          <b>📸 사진 잘 올리는 법</b>
          <ul>
            <li><b>정면 1장 + 다른 각도(살짝 옆) 1~2장</b>을 함께 올리면 더 닮게 나와요.</li>
            <li>밝고 선명한 <b>최근 사진</b>, 얼굴이 크게 나온 걸 추천해요.</li>
            <li>여러 장이면 좋지만 <b>2~4장이면 충분</b>해요. (많아도 비용은 거의 안 늘어요)</li>
            <li>선글라스·마스크·심한 필터, 아기 때 사진 섞기는 피해주세요.</li>
          </ul>
        </div>
        {characters.map((c, idx) => (
          <div className="character-card" key={idx}>
            <div className="character-top">
              <input
                className="text"
                placeholder={idx === 0 ? '주인공 이름 (예: 소영)' : '이름 (예: 상우)'}
                value={c.name}
                onChange={(e) => updateCharacter(idx, { name: e.target.value })}
              />
              <select
                className="text role"
                value={idx === 0 ? 'MAIN' : c.role}
                disabled={idx === 0}
                onChange={(e) => updateCharacter(idx, { role: e.target.value })}
              >
                {options.characterRoles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.label}
                  </option>
                ))}
              </select>
              {idx > 0 && (
                <button className="remove" onClick={() => removeCharacter(idx)} aria-label="인물 삭제">
                  ×
                </button>
              )}
            </div>
            {idx > 0 && c.role === 'CUSTOM' && (
              <input
                className="text"
                placeholder="관계를 적어주세요 (예: 할머니, 이모, 사촌)"
                value={c.customRole ?? ''}
                maxLength={20}
                onChange={(e) => updateCharacter(idx, { customRole: e.target.value })}
              />
            )}
            <div className="photos">
              {c.previews.map((src, p) => (
                <div className="thumb" key={p}>
                  <img src={src} alt="" />
                  <button className="thumb-x" onClick={() => removePhoto(idx, p)} aria-label="사진 삭제">
                    ×
                  </button>
                </div>
              ))}
              <label className="thumb add">
                <span>+ 사진</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    onPhotosPick(idx, e.target.files)
                    e.currentTarget.value = ''
                  }}
                />
              </label>
            </div>
          </div>
        ))}
        <button className="btn ghost small" onClick={addCharacter}>
          + 인물 추가
        </button>
        <p className="muted small">
          ※ 얼굴이 또렷한 사진 3~5장을 올리면 더 닮게 나와요.
        </p>
      </section>
      )}

      {wizardStep === 3 && (
      <section className="card">
        <h3 className="step">특별한 요청 <span className="muted small">(선택)</span></h3>
        <label className="field-label">헌정 메세지 <span className="muted small">— 책 첫 장에 들어가요</span></label>
        <textarea
          className="text area"
          placeholder="예: 사랑하는 소영이에게, 언제나 반짝반짝 빛나렴. — 엄마아빠가"
          value={dedication}
          maxLength={200}
          rows={2}
          onChange={(e) => setDedication(e.target.value)}
        />
        <label className="field-label">가족 사진 <span className="muted small">— 헌정 페이지에 실제 사진 그대로 들어가요 (선택)</span></label>
        <div className="ded-photo">
          <label className="ded-photo-pick">
            {dedicationPhotoPreview ? (
              <img src={dedicationPhotoPreview} alt="가족 사진" />
            ) : (
              <span>사진 추가</span>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (!f) return
                setDedicationPhoto(f)
                setDedicationPhotoPreview((prev) => {
                  if (prev) URL.revokeObjectURL(prev)
                  return URL.createObjectURL(f)
                })
                e.target.value = ''
              }}
            />
          </label>
          {dedicationPhotoPreview && (
            <button
              type="button"
              className="btn ghost small"
              onClick={() => {
                if (dedicationPhotoPreview) URL.revokeObjectURL(dedicationPhotoPreview)
                setDedicationPhoto(null)
                setDedicationPhotoPreview(null)
              }}
            >
              사진 빼기
            </button>
          )}
        </div>
        <label className="field-label">스토리 방향 <span className="muted small">— 원하는 이야기 틀 (없으면 비워두세요)</span></label>
        <textarea
          className="text area"
          placeholder="예: 동생과 함께 용기를 내어 잃어버린 강아지를 찾아주는 이야기"
          value={storyDirection}
          maxLength={300}
          rows={3}
          onChange={(e) => setStoryDirection(e.target.value)}
        />
      </section>
      )}

      <section className="card wiz-nav">
        {wizardStep > 0 ? (
          <button
            className="btn ghost"
            onClick={() => {
              setWizardStep((s) => s - 1)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          >
            ← 이전
          </button>
        ) : (
          <span />
        )}
        {wizardStep < 3 ? (
          <button
            className="btn primary"
            disabled={!stepValid[wizardStep]}
            onClick={() => {
              setWizardStep((s) => s + 1)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          >
            다음 →
          </button>
        ) : (
          <button className="btn primary" disabled={!canSubmit} onClick={onSubmit}>
            {submitting ? '만드는 중…' : '만들기 시작'}
          </button>
        )}
      </section>
      {submitError && <p className="error-text center">{submitError}</p>}
      {cropQueue && (
        <ImageCropper
          file={cropQueue.files[cropQueue.pos]}
          index={cropQueue.pos}
          total={cropQueue.files.length}
          onCancel={onCropSkip}
          onConfirm={onCropConfirm}
        />
      )}
    </main>
  )
}

export default App
