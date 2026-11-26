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
