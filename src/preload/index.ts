import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type Api } from '@shared/api'

/** Désérialise les erreurs IPC : Electron préfixe le message par « Error invoking remote method … ». */
async function invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  try {
    return (await ipcRenderer.invoke(channel, ...args)) as T
  } catch (err) {
    const message = err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (\w+Error: )?/, '') : String(err)
    throw new Error(message)
  }
}

const api: Api = {
  categories: {
    list: () => invoke(IPC.categoriesList),
    create: (input) => invoke(IPC.categoriesCreate, input),
    update: (id, input) => invoke(IPC.categoriesUpdate, id, input),
    remove: (id) => invoke(IPC.categoriesRemove, id),
    usage: (id) => invoke(IPC.categoriesUsage, id)
  },
  transactions: {
    list: (filter) => invoke(IPC.transactionsList, filter),
    create: (input) => invoke(IPC.transactionsCreate, input),
    update: (id, input) => invoke(IPC.transactionsUpdate, id, input),
    remove: (id) => invoke(IPC.transactionsRemove, id),
    restore: (tx) => invoke(IPC.transactionsRestore, tx)
  },
  recurring: {
    list: () => invoke(IPC.recurringList),
    create: (input) => invoke(IPC.recurringCreate, input),
    update: (id, input) => invoke(IPC.recurringUpdate, id, input),
    remove: (id) => invoke(IPC.recurringRemove, id),
    run: () => invoke(IPC.recurringRun)
  },
  accounts: {
    list: () => invoke(IPC.accountsList),
    create: (input) => invoke(IPC.accountsCreate, input),
    update: (id, input) => invoke(IPC.accountsUpdate, id, input),
    remove: (id) => invoke(IPC.accountsRemove, id),
    usage: (id) => invoke(IPC.accountsUsage, id)
  },
  savings: {
    list: () => invoke(IPC.savingsList),
    create: (input) => invoke(IPC.savingsCreate, input),
    update: (id, input) => invoke(IPC.savingsUpdate, id, input),
    remove: (id) => invoke(IPC.savingsRemove, id),
    usage: (id) => invoke(IPC.savingsUsage, id)
  },
  goals: {
    list: () => invoke(IPC.goalsList),
    create: (input) => invoke(IPC.goalsCreate, input),
    update: (id, input) => invoke(IPC.goalsUpdate, id, input),
    remove: (id) => invoke(IPC.goalsRemove, id)
  },
  debts: {
    list: () => invoke(IPC.debtsList),
    create: (input) => invoke(IPC.debtsCreate, input),
    update: (id, input) => invoke(IPC.debtsUpdate, id, input),
    remove: (id) => invoke(IPC.debtsRemove, id),
    usage: (id) => invoke(IPC.debtsUsage, id)
  },
  settings: {
    get: () => invoke(IPC.settingsGet),
    set: (patch) => invoke(IPC.settingsSet, patch)
  },
  data: {
    exportCsv: () => invoke(IPC.dataExport),
    importCsv: () => invoke(IPC.dataImport),
    loadDemo: () => invoke(IPC.dataDemo),
    reset: () => invoke(IPC.dataReset),
    location: () => invoke(IPC.dataLocation)
  },
  window: {
    setTitleBarColors: (colors) => ipcRenderer.send(IPC.titleBar, colors),
    platform: process.platform
  }
}

contextBridge.exposeInMainWorld('api', api)
