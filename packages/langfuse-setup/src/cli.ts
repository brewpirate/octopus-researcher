#!/usr/bin/env -S npx --yes tsx
/**
 * CLI for the Langfuse setup package.
 *
 *   langfuse-setup <up|provision|setup|status> --manifest <path>
 *
 *   up         docker compose up + wait for health
 *   provision  reconcile connections/evaluators/rules/datasets from the manifest
 *   setup      up, then provision (zero → working)
 *   status     read-only report of the running instance
 */
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { LangfuseAdminClient } from './client.ts'
import { setupInfra } from './infra.ts'
import type { Manifest } from './manifest.ts'
import type { Change } from './reconcile/index.ts'
import { provision } from './reconcile/index.ts'

const COMMANDS = ['up', 'provision', 'setup', 'status'] as const
type Command = (typeof COMMANDS)[number]

function isCommand(value: string | undefined): value is Command {
  return value !== undefined && (COMMANDS as readonly string[]).includes(value)
}

function flag(args: readonly string[], name: string): string | undefined {
  const idx = args.indexOf(name)
  return idx >= 0 ? args[idx + 1] : undefined
}

/** The manifest path is a runtime CLI argument, not a specifier known at author time —
 *  a dynamic import is the only option here (the static-import rule's runtime-selected
 *  exception). The module's default export is the built Manifest. */
async function loadManifest(path: string): Promise<Manifest> {
  const url = pathToFileURL(resolve(path)).href
  const mod: { default?: unknown } = await import(url)
  if (mod.default === undefined) {
    throw new Error(`manifest "${path}" must \`export default\` a Manifest`)
  }
  return mod.default as Manifest
}

function requireEnv(name: string): string {
  // biome-ignore lint/style/noProcessEnv: the CLI is the composition root; reading env here is intentional.
  const value = process.env[name]
  if (!value) throw new Error(`env var ${name} is unset or empty`)
  return value
}

function clientFor(manifest: Manifest): LangfuseAdminClient {
  return new LangfuseAdminClient({
    baseUrl: requireEnv(manifest.target.baseUrlEnv),
    publicKey: requireEnv(manifest.target.publicKeyEnv),
    secretKey: requireEnv(manifest.target.secretKeyEnv),
  })
}

function printChanges(changes: readonly Change[]): void {
  for (const c of changes) {
    const detail = c.detail === undefined ? '' : ` (${c.detail})`
    process.stdout.write(
      `  ${c.action.padEnd(8)} ${c.resource}/${c.name}${detail}\n`,
    )
  }
  const counts = { created: 0, updated: 0, skipped: 0 }
  for (const c of changes) counts[c.action] += 1
  process.stdout.write(
    `\n${counts.created} created, ${counts.updated} updated, ${counts.skipped} unchanged\n`,
  )
}

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const command = args[0]
  const manifestPath = flag(args, '--manifest')
  if (!isCommand(command) || manifestPath === undefined) {
    process.stderr.write(
      'usage: langfuse-setup <up|provision|setup|status> --manifest <path>\n',
    )
    process.exit(1)
  }
  const manifest = await loadManifest(manifestPath)

  if (command === 'up' || command === 'setup') {
    const result = await setupInfra(manifest.infra)
    process.stdout.write(
      `infra: healthy=${result.healthy} (waited ${Math.round(result.waitedMs / 1000)}s)\n`,
    )
    if (!result.healthy) {
      process.stderr.write(
        'Langfuse did not become healthy within the timeout\n',
      )
      process.exit(1)
    }
  }

  if (command === 'status') {
    const client = clientFor(manifest)
    const health = await client.health()
    const [connections, evaluators, rules, datasets] = await Promise.all([
      client.listConnections(),
      client.listEvaluators(),
      client.listRules(),
      client.listDatasets(),
    ])
    process.stdout.write(`health: ${JSON.stringify(health)}\n`)
    process.stdout.write(
      `connections=${connections.length} evaluators=${evaluators.length} rules=${rules.length} datasets=${datasets.length}\n`,
    )
    return
  }

  if (command === 'provision' || command === 'setup') {
    const client = clientFor(manifest)
    printChanges(await provision(client, manifest))
  }
}

await main()
