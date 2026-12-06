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

  handle(IPC.accountsList, () => repo.listAccounts())
  handle(IPC.accountsCreate, (input: Parameters<Repository['createAccount']>[0]) => repo.createAccount(input))
  handle(IPC.accountsUpdate, (id: number, input: Parameters<Repository['updateAccount']>[1]) => repo.updateAccount(id, input))
  handle(IPC.accountsRemove, (id: number) => repo.removeAccount(id))
  handle(IPC.accountsUsage, (id: number) => repo.accountUsage(id))

  handle(IPC.savingsList, () => repo.listSavings())
  handle(IPC.savingsCreate, (input: Parameters<Repository['createSaving']>[0]) => repo.createSaving(input))
  handle(IPC.savingsUpdate, (id: number, input: Parameters<Repository['updateSaving']>[1]) => repo.updateSaving(id, input))
  handle(IPC.savingsRemove, (id: number) => repo.removeSaving(id))
  handle(IPC.savingsUsage, (id: number) => repo.savingUsage(id))

  handle(IPC.goalsList, () => repo.listGoals())
  handle(IPC.goalsCreate, (input: Parameters<Repository['createGoal']>[0]) => repo.createGoal(input))
  handle(IPC.goalsUpdate, (id: number, input: Parameters<Repository['updateGoal']>[1]) => repo.updateGoal(id, input))
  handle(IPC.goalsRemove, (id: number) => repo.removeGoal(id))

  handle(IPC.debtsList, () => repo.listDebts())
  handle(IPC.debtsCreate, (input: Parameters<Repository['createDebt']>[0]) => repo.createDebt(input))
  handle(IPC.debtsUpdate, (id: number, input: Parameters<Repository['updateDebt']>[1]) => repo.updateDebt(id, input))
  handle(IPC.debtsRemove, (id: number) => repo.removeDebt(id))
  handle(IPC.debtsUsage, (id: number) => repo.debtUsage(id))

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
    const names = { accounts: repo.listAccounts(), savings: repo.listSavings(), debts: repo.listDebts() }
    await writeFile(result.filePath, transactionsToCsv(repo.listTransactions(), repo.listCategories(), names), 'utf8')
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
      const byName = <T extends { id: number; name: string }>(list: T[], name: string): number | null =>
        list.find((x) => x.name.toLowerCase() === name.toLowerCase())?.id ?? null
      const savings = repo.listSavings()
      const debts = repo.listDebts()
      for (const row of parsed.rows) {
        // Un lien vers une épargne ou un crédit n'est repris que si celui-ci existe déjà sous le même nom.
        const savingId = row.link?.kind === 'saving' ? byName(savings, row.link.name) : null
        const debtId = row.link?.kind === 'debt' && row.type === 'expense' ? byName(debts, row.link.name) : null
        const accountId = row.accountName ? repo.findOrCreateAccount(row.accountName).id : null
        let categoryId: number | null = null
        if (savingId !== null || debtId !== null) categoryId = null
        else if (row.categoryName) {
          const { category, created } = repo.findOrCreateCategory(row.categoryName)
          categoryId = category.id
          if (created) createdCategories++
        } else if (row.type === 'expense') categoryId = fallback?.id ?? null
        repo.createTransaction({ type: row.type, amount: row.amount, categoryId, date: row.date, note: row.note, accountId, savingId, debtId })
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
