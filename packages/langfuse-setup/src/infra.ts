import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { InfraSpec } from './manifest.ts'

const exec = promisify(execFile)

export interface InfraResult {
  healthy: boolean
  waitedMs: number
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms))

/** `docker compose up -d` (idempotent — a no-op if the stack is already running) then
 *  poll the public health endpoint until ready or the timeout elapses. */
export async function setupInfra(infra: InfraSpec): Promise<InfraResult> {
  const args = ['compose', '-f', infra.composeFile]
  if (infra.envFile !== undefined) args.push('--env-file', infra.envFile)
  args.push('up', '-d')
  await exec('docker', args, { maxBuffer: 32 * 1024 * 1024 })

  const start = Date.now()
  while (Date.now() - start < infra.readyTimeoutMs) {
    try {
      const res = await fetch(infra.healthUrl, {
        signal: AbortSignal.timeout(5000),
      })
      if (res.ok) return { healthy: true, waitedMs: Date.now() - start }
    } catch {
      // not accepting connections yet
    }
    await sleep(3000)
  }
  return { healthy: false, waitedMs: Date.now() - start }
}
