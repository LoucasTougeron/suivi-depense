import { readFile, writeFile } from 'node:fs/promises'
import { BrowserWindow, dialog, ipcMain, nativeTheme, type IpcMainInvokeEvent } from 'electron'
import { IPC } from '@shared/api'
import { parseTransactionsCsv, transactionsToCsv } from '@shared/csv'
import { todayISO } from '@shared/dates'
import type { ImportResult, Settings } from '@shared/types'
import { loadDemoData } from './demo'
import type { Repository } from './repo'

type Handler = (...args: never[]) => unknown

export function registerIpc(repo: Repository, dbPath: string): void {
  const handle = (channel: string, fn: Handler): void => {
    ipcMain.handle(channel, (_e: IpcMainInvokeEvent, ...args: unknown[]) => (fn as (...a: unknown[]) => unknown)(...args))
  }

  handle(IPC.categoriesList, () => repo.listCategories())
  handle(IPC.categoriesCreate, (input: Parameters<Repository['createCategory']>[0]) => repo.createCategory(input))
  handle(IPC.categoriesUpdate, (id: number, input: Parameters<Repository['updateCategory']>[1]) => repo.updateCategory(id, input))
  handle(IPC.categoriesRemove, (id: number) => repo.removeCategory(id))
  handle(IPC.categoriesUsage, (id: number) => repo.categoryUsage(id))

  handle(IPC.transactionsList, (filter?: Parameters<Repository['listTransactions']>[0]) => repo.listTransactions(filter))
  handle(IPC.transactionsCreate, (input: Parameters<Repository['createTransaction']>[0]) => repo.createTransaction(input))
  handle(IPC.transactionsUpdate, (id: number, input: Parameters<Repository['updateTransaction']>[1]) =>
    repo.updateTransaction(id, input)
  )
  handle(IPC.transactionsRemove, (id: number) => repo.removeTransaction(id))
  handle(IPC.transactionsRestore, (tx: Parameters<Repository['restoreTransaction']>[0]) => repo.restoreTransaction(tx))

  handle(IPC.recurringList, () => repo.listRecurring())
  handle(IPC.recurringCreate, (input: Parameters<Repository['createRecurring']>[0]) => {
    const rec = repo.createRecurring(input)
    repo.generateRecurring()
    return repo.getRecurring(rec.id)
  })
  handle(IPC.recurringUpdate, (id: number, input: Parameters<Repository['updateRecurring']>[1]) => {
    repo.updateRecurring(id, input)
    repo.generateRecurring()
    return repo.getRecurring(id)
  })
  handle(IPC.recurringRemove, (id: number) => repo.removeRecurring(id))
  handle(IPC.recurringRun, () => repo.generateRecurring())

  handle(IPC.settingsGet, () => repo.getSettings())
  handle(IPC.settingsSet, (patch: Partial<Settings>) => {
    const settings = repo.setSettings(patch)
    if (patch.theme) nativeTheme.themeSource = patch.theme
    return settings
  })

  handle(IPC.dataExport, async () => {
    const win = BrowserWindow.getFocusedWindow()
    const options = {
      title: 'Exporter les transactions',
      defaultPath: `depenses-${todayISO()}.csv`,
      filters: [{ name: 'CSV', extensions: ['csv'] }]
    }
    const result = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
    if (result.canceled || !result.filePath) return null
    await writeFile(result.filePath, transactionsToCsv(repo.listTransactions(), repo.listCategories()), 'utf8')
    return result.filePath
  })

  handle(IPC.dataImport, async (): Promise<ImportResult | null> => {
    const win = BrowserWindow.getFocusedWindow()
    const options = {
      title: 'Importer un fichier CSV',
      properties: ['openFile' as const],
      filters: [{ name: 'CSV', extensions: ['csv', 'txt'] }]
    }
    const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return null

    const buffer = await readFile(result.filePaths[0])
    // Les relevés bancaires français sont souvent en Windows-1252 : on bascule si l'UTF-8 est invalide.
    let text = new TextDecoder('utf-8').decode(buffer)
    if (text.includes('�')) text = new TextDecoder('windows-1252').decode(buffer)

    const parsed = parseTransactionsCsv(text)
    let createdCategories = 0
    repo.transaction(() => {
      const fallback = repo.listCategories().find((c) => c.name === 'Autre') ?? null
      for (const row of parsed.rows) {
        let categoryId: number | null = null
        if (row.categoryName) {
          const { category, created } = repo.findOrCreateCategory(row.categoryName)
          categoryId = category.id
          if (created) createdCategories++
        } else if (row.type === 'expense') categoryId = fallback?.id ?? null
        repo.createTransaction({ type: row.type, amount: row.amount, categoryId, date: row.date, note: row.note })
      }
    })
    return {
      imported: parsed.rows.length,
      skipped: parsed.errors.length,
      createdCategories,
      errors: parsed.errors.slice(0, 20)
    }
  })

  handle(IPC.dataDemo, () => loadDemoData(repo))
  handle(IPC.dataReset, () => repo.resetData())
  handle(IPC.dataLocation, () => dbPath)

  ipcMain.on(IPC.titleBar, (e, colors: { background: string; symbol: string }) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (win && process.platform !== 'darwin') {
      try {
        win.setTitleBarOverlay({ color: colors.background, symbolColor: colors.symbol, height: 40 })
      } catch {
        // titleBarOverlay non disponible : on ignore.
      }
    }
  })
}
