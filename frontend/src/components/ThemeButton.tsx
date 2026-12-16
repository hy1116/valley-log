import { Moon, Sun } from 'lucide-react'
import { toggleTheme, useTheme } from '../theme'

/** 라이트·다크 모드를 바꾼다. {@code className}을 주면 이름도 함께 보이는 사이드바 항목이 된다. */
export default function ThemeButton({ className }: { className?: string }) {
  const next = useTheme() === 'dark' ? '라이트 모드' : '다크 모드'
  const Icon = next === '라이트 모드' ? Sun : Moon
  return (
    <button type="button" className={className ?? 'theme-button'} onClick={toggleTheme} aria-label={`${next}로 바꾸기`} title={`${next}로 바꾸기`}>
      <Icon size={16} />{className && <span>{next}</span>}
    </button>
  )
}
