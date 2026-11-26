import { join } from 'node:path'
import { app, BrowserWindow, Menu, nativeTheme, shell } from 'electron'
import { openDatabase } from './db'
import { registerIpc } from './ipc'
import { Repository } from './repo'

const isMac = process.platform === 'darwin'

function createWindow(): BrowserWindow {
  const dark = nativeTheme.shouldUseDarkColors
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    show: false,
    title: 'Suivi Dépenses',
    backgroundColor: dark ? '#0f1115' : '#f7f7f8',
    titleBarStyle: 'hidden',
    ...(isMac
      ? { trafficLightPosition: { x: 18, y: 14 } }
      : { titleBarOverlay: { color: dark ? '#14161b' : '#fbfbfc', symbolColor: dark ? '#e4e4e7' : '#3f3f46', height: 40 } }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  win.once('ready-to-show', () => win.show())

  // Liens externes : navigateur système, jamais dans l'appli.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    if (url !== win.webContents.getURL()) e.preventDefault()
  })

  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void win.loadFile(join(__dirname, '../renderer/index.html'))

  return win
}

app.whenReady().then(() => {
  const dbPath = join(app.getPath('userData'), 'depenses.sqlite')
  const db = openDatabase(dbPath)
  const repo = new Repository(db)
  nativeTheme.themeSource = repo.getSettings().theme
  repo.generateRecurring()
  registerIpc(repo, dbPath)

  // Menu minimal : sur macOS il est nécessaire pour copier/coller et quitter.
  Menu.setApplicationMenu(isMac ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null)

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })

  app.on('will-quit', () => db.close())
})

app.on('window-all-closed', () => {
  if (!isMac) app.quit()
})
