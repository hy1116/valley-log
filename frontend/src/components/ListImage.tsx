import { useState } from 'react'

/** 목록에서 이름 옆에 놓는 작은 이미지. 서버에 없으면 자리를 차지하지 않는다. */
export default function ListImage({ src, onLoad }: { src: string; onLoad: () => void }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return (
    <img className="list-image" src={src} alt="" width={32} height={32} loading="lazy"
      onLoad={onLoad} onError={() => setFailed(true)} />
  )
}

export function ImageCredit() {
  return <p className="image-credit muted">이미지 © ConcernedApe</p>
}
