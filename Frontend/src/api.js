import { categoryClassName } from './data/recruitments.js'

const API_BASE_URL = __API_BASE_URL__
const ACCESS_TOKEN_KEY = 'haema-access-token'
const USER_ID_KEY = 'haema-user-id'

export { API_BASE_URL, ACCESS_TOKEN_KEY, USER_ID_KEY }

export function readRawStorage(key, fallback = '') {
  if (typeof window === 'undefined') return fallback
  return window.localStorage.getItem(key) || fallback
}

export function clearAuthStorage() {
  window.localStorage.removeItem(ACCESS_TOKEN_KEY)
  window.localStorage.removeItem(USER_ID_KEY)
  window.localStorage.removeItem('haema-account-email')
}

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

function getDaysLeft(deadlineValue) {
  const dateParts = String(deadlineValue ?? '').match(/^(\d{4})[-/](\d{2})[-/](\d{2})/)
  if (!dateParts) return 0

  const year = Number(dateParts[1])
  const month = Number(dateParts[2])
  const day = Number(dateParts[3])
  const deadlineDay = Date.UTC(year, month - 1, day)
  const now = new Date()
  const todayDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.max(0, Math.round((deadlineDay - todayDay) / 86400000))
}

export function mapBoard(board) {
  const daysLeft = getDaysLeft(board.deadline)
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

export function getApplicationStatusLabel(status) {
  if (status === 'accepted') return '합격'
  if (status === 'rejected') return '탈락'
  return '검토 중'
}
