// 홈 화면 앱이 추가한 농장 화면으로 열리도록 매니페스트 주소에 지금 경로를 붙인다(서버의 AppManifestController).
// Safari는 페이지를 열 때 매니페스트를 읽으므로 React보다 먼저 실행한다. 농장 안에서 화면을 옮기면 src/appInstall.ts가 바꾼다.
(function () {
  var link = document.querySelector('link[rel=manifest]')
  if (link && location.pathname.indexOf('/farms/') === 0) {
    link.href = '/manifest.json?start=' + encodeURIComponent(location.pathname)
  }
})()
