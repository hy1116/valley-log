/** 게임 모드를 설치할 수 없는 휴대폰과 태블릿. iPad는 자신을 Mac이라고 알리지만, Mac에는 터치스크린이 없다. */
export function isMobile() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
}
