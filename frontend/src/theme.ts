import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

/** 이용자가 고른 테마. 고르지 않았으면 없고, 기기 설정을 따른다. 처음 값은 public/theme.js가 같은 방법으로 정한다. */
const KEY = 'valleylog.theme'
const system = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

const current = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

function apply() {
  const chosen = localStorage.getItem(KEY)
  const root = document.documentElement
  // 카드와 버튼의 색 애니메이션이 섞여 깜빡이지 않도록 한 번에 바꾼다.
  root.classList.add('theme-changing')
  root.dataset.theme = chosen === 'light' || chosen === 'dark' ? chosen : system.matches ? 'dark' : 'light'
  void getComputedStyle(root).color
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-changing')))
  listeners.forEach((listener) => listener())
}

system.addEventListener('change', apply)
// 다른 탭에서 바꿨을 때.
window.addEventListener('storage', (e) => { if (e.key === KEY) apply() })

export const useTheme = () => useSyncExternalStore((listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}, current)

export function toggleTheme() {
  localStorage.setItem(KEY, current() === 'dark' ? 'light' : 'dark')
  apply()
}
