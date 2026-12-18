// PreToolUse 훅: 배포된 Flyway 마이그레이션을 고치지 못하게 막는다.
// 배포된 파일을 바꾸면 체크섬이 달라져 서버가 시작하지 못한다(CLAUDE.md 참고).
// origin/main 에 있는 마이그레이션을 배포된 것으로 본다(main 푸시가 곧 배포다).
// 막을 때는 종료 코드 2 와 stderr 로 이유를 Claude 에게 알린다.
import { execFileSync } from 'node:child_process'
import path from 'node:path'

const MIGRATIONS = 'src/main/resources/db/migration/'

let input = ''
for await (const chunk of process.stdin) input += chunk

let filePath
try {
  filePath = JSON.parse(input).tool_input?.file_path
} catch {
  process.exit(0)
}
if (!filePath) process.exit(0)

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd()
const rel = path.relative(root, path.resolve(root, filePath)).split(path.sep).join('/')
if (!rel.startsWith(MIGRATIONS) || !rel.endsWith('.sql')) process.exit(0)

function inRef(ref) {
  try {
    execFileSync('git', ['cat-file', '-e', `${ref}:${rel}`], { cwd: root, stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

if (inRef('origin/main')) {
  process.stderr.write(
    `${rel} 는 이미 배포된 마이그레이션이라 고칠 수 없다(주석 포함). ` +
      'Flyway 체크섬이 달라져 서버가 시작하지 못한다. 바꿀 내용은 다음 번호의 새 마이그레이션으로 만든다.\n',
  )
  process.exit(2)
}
