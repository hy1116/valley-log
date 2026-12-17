import { useState } from 'react'

/**
 * 목록에서 이름 옆에 놓는 작은 이미지. 서버에 없으면 fallback을 쓰고, 그것도 없으면 자리를 차지하지 않는다.
 */
export default function ListImage({ src, fallback, onLoad }: { src: string; fallback?: string; onLoad: () => void }) {
  const [tries, setTries] = useState(0)
  const current = tries === 0 ? src : tries === 1 ? fallback : undefined
  if (!current) return null
  return (
    <img key={current} className="list-image" src={current} alt="" width={32} height={32} loading="lazy"
      onLoad={onLoad} onError={() => setTries((t) => t + 1)} />
  )
}

export function ImageCredit() {
  return <p className="image-credit muted">이미지 © ConcernedApe</p>
}
