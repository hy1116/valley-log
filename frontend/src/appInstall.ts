import { useEffect, useSyncExternalStore } from 'react'

/** 사이트를 앱으로 설치하라는 Chromium의 제안. 다른 브라우저에는 자체 메뉴만 있다. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let offer: InstallPromptEvent | null = null
const listeners = new Set<() => void>()

function setOffer(next: InstallPromptEvent | null) {
  offer = next
  listeners.forEach((notify) => notify())
}

// 일찍 한 번만 오기 때문에 페이지를 불러올 때 받아 둔다(main.tsx가 이 파일을 불러온다).
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  setOffer(e as InstallPromptEvent)
})
window.addEventListener('appinstalled', () => setOffer(null))

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => { listeners.delete(notify) }
}

/** 브라우저의 설치 창을 연다. 이 브라우저가 (지금) 제안하지 않으면 null. */
export function useInstallPrompt(): (() => Promise<void>) | null {
  const current = useSyncExternalStore(subscribe, () => offer)
  return current && (async () => {
    // 제안은 한 번만 쓸 수 있다.
    setOffer(null)
    await current.prompt()
  })
}

/** 이미 설치된 앱으로 실행 중이다. */
export function isInstalledApp() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}

/**
 * 홈 화면 앱은 매니페스트의 시작 주소로 열린다. iPhone에서는 설치된 앱이 Safari와 저장소를 나눠 쓰지 않아서
 * 첫 화면으로 열리면 최근 농장도 없으므로, 농장 화면에서는 시작 주소를 지금 화면으로 맞춘다.
 * 페이지를 처음 열 때는 public/app-manifest.js가 같은 일을 먼저 한다.
 */
export function useAppManifestStart(pathname: string) {
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel=manifest]')
    if (!link) return
    link.href = `/manifest.json?start=${encodeURIComponent(pathname)}`
    return () => { link.href = '/manifest.json' }
  }, [pathname])
}
