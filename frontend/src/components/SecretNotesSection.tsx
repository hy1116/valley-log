import { Check, Download } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { MOD_UPDATE_URL, type Catalog } from '../api'
import { NOTE_GROUPS, TOTAL_NOTES, readNotes } from '../secretNotes'
import { KeepFolder } from './ModUpdate'
import ProgressBar from './ProgressBar'

/** 비밀 쪽지와 일지 조각. {@code seen}은 읽은 쪽지의 번호이고, 모르면 null이다(1.11.0까지의 모드). */
export default function SecretNotesSection({ base, catalog, seen }: { base: string; catalog: Catalog; seen: number[] | null | undefined }) {
  const [onlyMissing, setOnlyMissing] = useState(false)
  const read = new Set(seen)
  const done = seen ? readNotes(seen) : 0
  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">비밀 쪽지</h2>
          {seen && <span className="muted small">{done} / {TOTAL_NOTES} 읽음</span>}
        </div>
        {seen && <ProgressBar done={done} total={TOTAL_NOTES} />}
        <p className="muted small">쪽지마다 무슨 내용인지 알려 줘요. 수수께끼의 답은 눌러야 보여요.</p>
      </div>
      {!seen && (
        <div className="card mod-update">
          <div className="mod-update-text">
            <strong>어떤 쪽지를 읽었는지는 아직 알 수 없어요</strong>
            <span className="muted small">Valley Log 모드를 최신 버전으로 업데이트하면 읽은 쪽지가 표시돼요.</span>
            <KeepFolder />
          </div>
          <a className="btn" href={MOD_UPDATE_URL} download><Download size={16} /> 업데이트 받기</a>
        </div>
      )}
      {seen && done < TOTAL_NOTES && (
        <div>
          <button type="button" className={`chip-toggle${onlyMissing ? ' active' : ''}`} aria-pressed={onlyMissing}
            onClick={() => setOnlyMissing(!onlyMissing)}>안 읽은 쪽지만 보기</button>
        </div>
      )}
      {NOTE_GROUPS.map((group) => {
        const notes = onlyMissing ? group.notes.filter((n) => !read.has(n.id)) : group.notes
        if (notes.length === 0) return null
        return (
          <section key={group.title} className="stack">
            <div>
              <h3 className="group-title">{group.title} <span className="muted">
                {seen ? `${group.notes.filter((n) => read.has(n.id)).length} / ${group.notes.length}` : `${group.notes.length}장`}
              </span></h3>
              <p className="muted small">{group.hint}</p>
            </div>
            <div className="goal-grid">
              {notes.map((n) => (
                <div key={n.id} className={`card goal${read.has(n.id) ? ' done' : ''}`}>
                  <div className="bundle-head">
                    <span className="bundle-name">{n.id - group.first + 1}. {n.title}</span>
                    {read.has(n.id) && <span className="status-pill done"><Check size={12} strokeWidth={3} /> 읽음</span>}
                  </div>
                  <p className="small">{n.summary}</p>
                  {n.gifts && (
                    <ul className="note-gifts small">
                      {Object.entries(n.gifts).map(([villager, items]) => (
                        <li key={villager}>
                          <Link to={`${base}/friends/${encodeURIComponent(villager)}`}>{catalog.details.villagers[villager]?.nameKo ?? villager}</Link>
                          {' '}<span className="muted">{items.map((id) => catalog.details.items[id] ?? id).join(', ')}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {n.answer && (
                    <details className="details small">
                      <summary>답 보기</summary>
                      <p className="note-answer">{n.answer}</p>
                    </details>
                  )}
                </div>
              ))}
            </div>
          </section>
        )
      })}
    </section>
  )
}
