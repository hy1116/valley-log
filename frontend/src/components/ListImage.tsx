import { useState } from 'react'

/** Small image beside a name in a list; takes no space when the server does not have it. */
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
