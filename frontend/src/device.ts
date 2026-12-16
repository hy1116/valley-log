/** Phones and tablets, where the game's mods cannot be installed. iPads say they are Macs, but Macs have no touch screen. */
export function isMobile() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
}
