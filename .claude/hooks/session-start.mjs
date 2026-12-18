// SessionStart 훅: 원격 main 보다 뒤처졌는지, 남아 있는 로컬 변경이 있는지 Claude 에게 알린다.
// 보여 주기만 하고 pull 이나 stash 는 하지 않는다. 로컬 변경은 다른 세션의 작업일 수 있다.
import { execFileSync } from 'node:child_process'

const cwd = process.env.CLAUDE_PROJECT_DIR || process.cwd()

function git(args, timeout = 5000) {
  return execFileSync('git', args, {
    cwd,
    timeout,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  }).trimEnd()
}

const lines = []
try {
  git(['fetch', '-q', 'origin', 'main'], 10000)
} catch {
  lines.push('git fetch 에 실패해서 원격과 비교한 결과가 오래됐을 수 있다.')
}
try {
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'])
  const behind = Number(git(['rev-list', '--count', 'HEAD..origin/main']))
  const ahead = Number(git(['rev-list', '--count', 'origin/main..HEAD']))
  if (behind > 0) lines.push(`${branch} 가 origin/main 보다 ${behind}커밋 뒤처져 있다. 작업 전에 git pull --ff-only 한다.`)
  if (ahead > 0) lines.push(`${branch} 에 origin/main 에 없는 커밋이 ${ahead}개 있다.`)
  const status = git(['status', '--short'])
  if (status) {
    lines.push('작업 폴더에 커밋하지 않은 변경이 있다. 다른 세션의 작업일 수 있으니 버리거나 stash 하지 말고, 관련 있으면 사용자에게 묻는다:')
    lines.push(status)
  }
} catch {
  // git 저장소가 아니거나 origin/main 이 없으면 아무것도 알리지 않는다
}

if (lines.length) console.log(lines.join('\n'))
