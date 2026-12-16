// 화면을 그리기 전에 테마를 정해서, 다른 색이 잠깐 보이지 않게 한다. 바꾸는 일은 src/theme.ts가 한다.
(function () {
  var theme = null
  try { theme = localStorage.getItem('valleylog.theme') } catch { /* 저장소를 막은 브라우저 */ }
  if (theme !== 'light' && theme !== 'dark') theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  document.documentElement.dataset.theme = theme
})()
