import { useEffect, useSyncExternalStore } from 'react'

/** Chromium's offer to install the site as an app; other browsers have only their own menus. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let offer: InstallPromptEvent | null = null
const listeners = new Set<() => void>()

function setOffer(next: InstallPromptEvent | null) {
  offer = next
  listeners.forEach((notify) => notify())
}

// It comes once, early, so it is caught when the page loads (main.tsx imports this).
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  setOffer(e as InstallPromptEvent)
})
window.addEventListener('appinstalled', () => setOffer(null))

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => { listeners.delete(notify) }
}

/** Opens the browser's install dialog; null when this browser offers none (now). */
export function useInstallPrompt(): (() => Promise<void>) | null {
  const current = useSyncExternalStore(subscribe, () => offer)
  return current && (async () => {
    // An offer can be used once.
    setOffer(null)
    await current.prompt()
  })
}

/** Already running as an installed app. */
export function isInstalledApp() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}

/** iPads say they are Macs, but Macs have no touch screen. */
function isIos() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

/**
 * On iPhones an installed app does not share storage with Safari, so it would open without the recent farms. Without
 * a manifest the app opens at the page it was added from: farm pages take the manifest away there.
 */
export function useOpenAppHere() {
  useEffect(() => {
    if (!isIos()) return
    const manifest = document.querySelector('link[rel=manifest]')
    manifest?.remove()
    return () => { if (manifest) document.head.append(manifest) }
  }, [])
}
