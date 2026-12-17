import { Moon, Sun } from 'lucide-react'
import { toggleTheme, useTheme } from '../theme'

/** 라이트·다크 모드를 바꾼다. {@code floating}이면 화면 오른쪽 아래에 떠 있다. */
export default function ThemeButton({ floating }: { floating?: boolean }) {
  const next = useTheme() === 'dark' ? '라이트 모드' : '다크 모드'
  const Icon = next === '라이트 모드' ? Sun : Moon
  return (
    <button type="button" className={floating ? 'theme-button floating' : 'theme-button'} onClick={toggleTheme} aria-label={`${next}로 바꾸기`} title={`${next}로 바꾸기`}>
      <Icon size={floating ? 18 : 16} />
    </button>
  )
}
