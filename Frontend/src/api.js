import { categoryClassName } from './data/recruitments.js'

const API_BASE_URL = __API_BASE_URL__
const ACCESS_TOKEN_KEY = 'haema-access-token'
const USER_ID_KEY = 'haema-user-id'

export { API_BASE_URL, ACCESS_TOKEN_KEY, USER_ID_KEY }

// 브라우저 저장소에 접근할 수 없는 환경에서도 기본값을 반환합니다.
export function readRawStorage(key, fallback = '') {
  if (typeof window === 'undefined') return fallback
  return window.localStorage.getItem(key) || fallback
}

// 로그아웃이나 회원 탈퇴 후 남아 있는 인증 정보를 모두 지웁니다.
export function clearAuthStorage() {
  window.localStorage.removeItem(ACCESS_TOKEN_KEY)
  window.localStorage.removeItem(USER_ID_KEY)
  window.localStorage.removeItem('haema-account-email')
}

// API 요청에 필요한 인증 헤더를 공통으로 붙이고, 응답 오류를 화면에서 쓸 예외로 바꿉니다.
export async function apiRequest(path, { token, ...options } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  if (response.status === 204) return null
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || '요청을 처리하지 못했어요.')
  return data
}

// 마감일과 오늘 날짜의 차이를 계산해 남은 일수를 반환합니다.
function getDaysLeft(deadlineValue) {
  const dateParts = String(deadlineValue ?? '').match(/^(\d{4})[-/](\d{2})[-/](\d{2})/)
  if (!dateParts) return 0

  const year = Number(dateParts[1])
  const month = Number(dateParts[2])
  const day = Number(dateParts[3])
  const deadlineDay = Date.UTC(year, month - 1, day)
  const now = new Date()
  // 날짜만 비교해 시간대 차이 때문에 마감일이 하루 밀리는 문제를 막습니다.
  const todayDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.max(0, Math.round((deadlineDay - todayDay) / 86400000))
}

// 백엔드 공고 한 건을 카드와 상세 화면에서 쓰는 데이터 모양으로 바꿉니다.
export function mapBoard(board) {
  const daysLeft = getDaysLeft(board.deadline)
  // 백엔드 필드명을 화면 컴포넌트가 사용하는 이름으로 변환합니다.
  return {
    id: board.id,
    deadline: board.deadline,
    category: '모집 공고',
    daysLeft,
    title: board.title,
    organizer: board.eventName,
    description: board.recruitingContent,
    content: board.recruitingContent,
    people: board.recruitmentCount,
    contact: board.contactEmail,
    url: board.sourceUrl,
    createdAt: Date.parse(board.createdAt) || 0,
  }
}

// 공고 데이터를 작성·수정 폼에서 사용할 초기 입력값으로 바꿉니다.
export function getRecruitmentForm(recruitment) {
  if (!recruitment) return { organizer: '', deadline: '', url: '', title: '', people: '', contact: '', content: '' }
  return {
    organizer: recruitment.organizer ?? '',
    deadline: recruitment.deadline?.slice(0, 10) ?? '',
    url: recruitment.url ?? '',
    title: recruitment.title ?? '',
    people: String(recruitment.people ?? ''),
    contact: recruitment.contact ?? '',
    content: recruitment.content ?? '',
  }
}

// 백엔드의 지원 상태 코드를 화면에 표시할 한국어 문구로 바꿉니다.
export function getApplicationStatusLabel(status) {
  if (status === 'accepted') return '합격'
  if (status === 'rejected') return '탈락'
  return '검토 중'
}
