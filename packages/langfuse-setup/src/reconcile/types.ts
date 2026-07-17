export type ChangeAction = 'created' | 'updated' | 'skipped'

export interface Change {
  resource: 'connection' | 'evaluator' | 'rule' | 'dataset'
  name: string
  action: ChangeAction
  detail?: string
}
