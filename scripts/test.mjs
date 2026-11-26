// Lance Vitest avec une lettre de lecteur en majuscule : sous Windows, « d:\ » fait charger Vitest deux fois.
import { spawnSync } from 'node:child_process'

const cwd = process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase())
const result = spawnSync('npx', ['vitest', 'run', ...process.argv.slice(2)], { cwd, stdio: 'inherit', shell: true })
process.exit(result.status ?? 1)
