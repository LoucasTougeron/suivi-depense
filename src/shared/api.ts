import type {
  Category,
  CategoryInput,
  ImportResult,
  Recurring,
  RecurringInput,
  Settings,
  Transaction,
  TransactionFilter,
  TransactionInput
} from './types'

/** Contrat IPC entre le preload et l'interface. Tous les appels passent par le processus principal. */
export interface Api {
  categories: {
    list(): Promise<Category[]>
    create(input: CategoryInput): Promise<Category>
    update(id: number, input: CategoryInput): Promise<Category>
    remove(id: number): Promise<void>
    usage(id: number): Promise<number>
  }
  transactions: {
    list(filter?: TransactionFilter): Promise<Transaction[]>
    create(input: TransactionInput): Promise<Transaction>
    update(id: number, input: TransactionInput): Promise<Transaction>
    /** Supprime et renvoie la transaction pour permettre l'annulation. */
    remove(id: number): Promise<Transaction>
    restore(tx: Transaction): Promise<Transaction>
  }
  recurring: {
    list(): Promise<Recurring[]>
    create(input: RecurringInput): Promise<Recurring>
    update(id: number, input: RecurringInput): Promise<Recurring>
    remove(id: number): Promise<void>
    /** Génère les occurrences manquantes jusqu'au mois courant ; renvoie le nombre créé. */
    run(): Promise<number>
  }
  settings: {
    get(): Promise<Settings>
    set(patch: Partial<Settings>): Promise<Settings>
  }
  data: {
    exportCsv(): Promise<string | null>
    importCsv(): Promise<ImportResult | null>
    loadDemo(): Promise<void>
    reset(): Promise<void>
    location(): Promise<string>
  }
  window: {
    setTitleBarColors(colors: { background: string; symbol: string }): void
    platform: string
  }
}

export const IPC = {
  categoriesList: 'categories:list',
  categoriesCreate: 'categories:create',
  categoriesUpdate: 'categories:update',
  categoriesRemove: 'categories:remove',
  categoriesUsage: 'categories:usage',
  transactionsList: 'transactions:list',
  transactionsCreate: 'transactions:create',
  transactionsUpdate: 'transactions:update',
  transactionsRemove: 'transactions:remove',
  transactionsRestore: 'transactions:restore',
  recurringList: 'recurring:list',
  recurringCreate: 'recurring:create',
  recurringUpdate: 'recurring:update',
  recurringRemove: 'recurring:remove',
  recurringRun: 'recurring:run',
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
  dataExport: 'data:export',
  dataImport: 'data:import',
  dataDemo: 'data:demo',
  dataReset: 'data:reset',
  dataLocation: 'data:location',
  titleBar: 'window:titlebar'
} as const
