/** 게임을 켤 때 모드가 SMAPI 콘솔에 출력하는 내용을 콘솔 모양으로 그리고, 농장 주소를 표시한다. */
export default function SmapiConsole() {
  return (
    <figure className="console">
      <pre>
        [10:24:31 INFO  Valley Log] Valley Log install ID: VL-ABCD-2345{'\n'}
        <mark>[10:24:31 INFO  Valley Log] Valley Log dashboard: {window.location.origin}/farms/1a2b3c4d-…</mark>
      </pre>
      <figcaption className="muted small">예시 화면이에요. 강조한 줄의 주소가 내 농장 대시보드예요.</figcaption>
    </figure>
  )
}
