import type { Writer } from '../useWriter'

/** 글에 보일 농장 이름. 농장이 여러 개면 고를 수 있다. */
export default function WriterName({ writer }: { writer: Writer }) {
  if (writer.farms.length === 1) return <span className="comment-author-name">{writer.farms[0].name}</span>
  return (
    <label className="select">
      <select value={writer.farmId} aria-label="글을 쓸 농장" onChange={(e) => writer.choose(e.target.value)}>
        {writer.farms.map((farm) => <option key={farm.id} value={farm.id}>{farm.name}</option>)}
      </select>
    </label>
  )
}

/** 글을 쓸 수 없는 브라우저에 쓰기 칸 대신 보여 준다. */
export function NoWriter() {
  return <p className="card muted small">글은 내 농장의 모드를 받은 브라우저에서 쓸 수 있어요. 읽는 것은 누구나 할 수 있어요.</p>
}
