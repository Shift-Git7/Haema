export const categories = ['전체', '해커톤', '공모전', '프로젝트', '기타']

// 공고 분야에 맞는 CSS 클래스 이름을 반환합니다.
export function categoryClassName(category) {
  return ['해커톤', '공모전', '프로젝트', '기타'].includes(category) ? `category--${category}` : 'category--기타'
}

// 모집 인원 숫자에 '명'을 붙여 화면 표시용 문자열로 만듭니다.
export function formatPeople(people) {
  const value = String(people ?? '').trim()
  return /^\d+$/.test(value) ? `${value}명` : value
}
