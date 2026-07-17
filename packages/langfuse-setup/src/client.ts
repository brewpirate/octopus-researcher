/**
 * Thin typed wrapper over the Langfuse public REST API for the resources `provision`
 * reconciles. Handles Basic auth and error surfacing; the reconcile modules own the
 * get-or-create/update logic.
 *
 * Path quirk (Langfuse's `unstable` API, verified against a live 3.x instance):
 *   - READ  evaluators / rules:  GET  /unstable/evaluators, /unstable/evaluation-rules
 *   - CREATE evaluators / rules: POST /unstable-evaluators,  /unstable-evaluation-rules
 *   - UPDATE rule:               PATCH /unstable/evaluation-rules/{id}
 * The hyphen/slash split is intentional, not a typo — the create and read routes differ.
 */
import { LangfuseClient } from '@langfuse/client'

export interface AdminClientConfig {
  baseUrl: string
  publicKey: string
  secretKey: string
}

export interface ApiConnection {
  id: string
  provider: string
  adapter: string
  baseURL: string | null
  customModels: string[]
  withDefaultModels: boolean
  extraHeaderKeys: string[]
}

export interface ApiEvaluator {
  id: string
  name: string
  version: number
  type: string
  prompt: string
  variables: string[]
  outputDefinition: {
    dataType: string
    reasoning: { description: string }
    score: { description: string }
  }
  modelConfig: { provider: string; model: string }
}

export interface ApiRule {
  id: string
  name: string
  evaluator: { id: string; name: string; scope: string; type: string }
  target: string
  enabled: boolean
  status: string
  sampling: number
  filter: unknown[]
  mapping: unknown[]
}

export interface ApiDataset {
  id: string
  name: string
}

export class LangfuseAdminClient {
  /** For dataset + item upsert (the stable SDK path the seed scripts already use). */
  readonly datasets: LangfuseClient
  readonly baseUrl: string
  readonly #auth: string

  constructor(cfg: AdminClientConfig) {
    this.baseUrl = cfg.baseUrl.replace(/\/+$/, '')
    this.#auth = `Basic ${Buffer.from(`${cfg.publicKey}:${cfg.secretKey}`).toString('base64')}`
    this.datasets = new LangfuseClient({
      baseUrl: this.baseUrl,
      publicKey: cfg.publicKey,
      secretKey: cfg.secretKey,
    })
  }

  async #req<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}/api/public${path}`, {
      method,
      headers: {
        Authorization: this.#auth,
        'content-type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    if (!res.ok) {
      throw new Error(
        `${method} ${path} -> ${res.status}: ${text.slice(0, 400)}`,
      )
    }
    return (text ? JSON.parse(text) : undefined) as T
  }

  /** Page through a list endpoint (the API caps `limit` at 100). */
  async #listAll<T>(basePath: string): Promise<T[]> {
    const limit = 100
    const out: T[] = []
    let page = 1
    let more = true
    while (more) {
      const sep = basePath.includes('?') ? '&' : '?'
      const r = await this.#req<{ data: T[]; meta?: { totalPages?: number } }>(
        'GET',
        `${basePath}${sep}limit=${limit}&page=${page}`,
      )
      out.push(...r.data)
      const totalPages = r.meta?.totalPages
      more =
        r.data.length === limit &&
        (totalPages === undefined || page < totalPages)
      page += 1
    }
    return out
  }

  async health(): Promise<{ status?: string }> {
    return this.#req('GET', '/health')
  }

  // --- LLM connections (upsert by provider) ---
  async listConnections(): Promise<ApiConnection[]> {
    return this.#listAll<ApiConnection>('/llm-connections')
  }

  async upsertConnection(body: {
    provider: string
    adapter: string
    secretKey: string
    baseURL?: string
    customModels?: string[]
    withDefaultModels?: boolean
    extraHeaderKeys?: string[]
  }): Promise<ApiConnection> {
    return this.#req('PUT', '/llm-connections', body)
  }

  // --- Evaluators (read slash, create hyphen) ---
  async listEvaluators(): Promise<ApiEvaluator[]> {
    return this.#listAll<ApiEvaluator>('/unstable/evaluators')
  }

  async createEvaluator(body: unknown): Promise<ApiEvaluator> {
    return this.#req('POST', '/unstable-evaluators', body)
  }

  // --- Evaluation rules ---
  async listRules(): Promise<ApiRule[]> {
    return this.#listAll<ApiRule>('/unstable/evaluation-rules')
  }

  async createRule(body: unknown): Promise<ApiRule> {
    return this.#req('POST', '/unstable-evaluation-rules', body)
  }

  async updateRule(id: string, body: unknown): Promise<ApiRule> {
    return this.#req('PATCH', `/unstable/evaluation-rules/${id}`, body)
  }

  // --- Datasets (id lookup for rule filters) ---
  async listDatasets(): Promise<ApiDataset[]> {
    return this.#listAll<ApiDataset>('/v2/datasets')
  }
}
