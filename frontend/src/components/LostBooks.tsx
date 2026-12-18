import { Check } from 'lucide-react'

/**
 * 박물관 도서관의 잃어버린 책(게임의 Strings/Notes 0~20). 책은 찾은 순서대로 꽂히므로 찾은 수만 알면 어떤 책인지 안다.
 * 글은 게임의 것이라 옮기지 않고 제목만 손으로 적었다.
 */
const LOST_BOOKS = [
  '농부를 위한 팁',
  '마니가 쓴 책',
  '채집에 관하여',
  '낚시꾼, 제1막',
  '광산은 어디까지 이어지는가?',
  '오래된 농부의 일기',
  '허수아비',
  '별방울의 비밀',
  '대초원의 왕의 모험',
  '다이아몬드 획득량 연구',
  '양조기술자의 가이드',
  '드워프의 미스테리',
  '요바의 책, 발췌록',
  '농부를 위한 결혼 가이드',
  '낚시꾼, 제2막',
  '기술 보고!',
  '전설적인 물고기의 비밀',
  '터널에서 본 이상한 문',
  '건터의 쪽지',
  '고블린',
  '드워프어로 쓴 글',
]

export const TOTAL_LOST_BOOKS = LOST_BOOKS.length

/** found: 모은 책의 수. 모르면 null. */
export default function LostBooks({ found }: { found: number | null | undefined }) {
  const known = found != null
  const count = Math.min(found ?? 0, TOTAL_LOST_BOOKS)
  return (
    <div className="stack-sm">
      <div>
        <h3 className="group-title">
          잃어버린 책 <span className="muted">{known ? `${count} / ${TOTAL_LOST_BOOKS}` : `${TOTAL_LOST_BOOKS}권`}</span>
        </h3>
        <p className="muted small">
          유물 자리(꿈틀거리는 땅)를 파거나 낚시 보물 상자에서 나와요. 찾은 순서대로 박물관 도서관 책장에 꽂히고, 거기서 읽을 수 있어요.
        </p>
        {!known && (
          <p className="muted small">
            몇 권 찾았는지는 아직 알 수 없어요. 세이브 파일을 다시 올리거나 Valley Log 모드가 업데이트되면 보여요.
          </p>
        )}
      </div>
      <div className="goal-grid">
        {LOST_BOOKS.map((title, i) => {
          const done = known && i < count
          return (
            <div key={i} className={`card goal${done ? ' done' : ''}`}>
              <div className="bundle-head">
                <span className="bundle-name">{i + 1}. {title}</span>
                {done && <span className="status-pill done"><Check size={12} strokeWidth={3} /> 찾음</span>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
