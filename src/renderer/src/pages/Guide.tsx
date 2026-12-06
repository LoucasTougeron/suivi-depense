import { ArrowLeftRight, CalendarRange, Landmark, LayoutDashboard, PiggyBank, Repeat, Settings, Target, TrendingUp, type LucideIcon } from 'lucide-react'
import { PageHeader } from '@/components/Shell'
import { Button, Card } from '@/components/ui'
import { useApp, type Page } from '@/lib/store'

const isMac = window.api.window.platform === 'darwin'

const STEPS: { title: string; text: string; page: Page; action: string }[] = [
  {
    title: 'Réglez vos comptes et catégories',
    text: 'Dans Paramètres, ajoutez vos moyens de paiement (carte, espèces, compte joint…) et adaptez les catégories à vos habitudes.',
    page: 'settings',
    action: 'Ouvrir les paramètres'
  },
  {
    title: 'Automatisez ce qui revient chaque mois',
    text: 'Salaire, loyer, abonnements, virement vers l’épargne, mensualité de crédit : créez une récurrence, elle sera saisie toute seule à la date choisie.',
    page: 'recurring',
    action: 'Créer une récurrence'
  },
  {
    title: 'Fixez votre budget',
    text: 'Indiquez votre revenu prévu et un plafond par catégorie. La page Budget compare ensuite le prévu et le réel, mois après mois.',
    page: 'budgets',
    action: 'Définir le budget'
  },
  {
    title: 'Saisissez vos dépenses au fil de l’eau',
    text: `Le bouton Ajouter (${isMac ? '⌘N' : 'Ctrl+N'}) est disponible partout. Vous pouvez aussi importer un relevé bancaire au format CSV depuis Transactions.`,
    page: 'transactions',
    action: 'Voir les transactions'
  }
]

const PAGES: { icon: LucideIcon; page: Page; title: string; text: string }[] = [
  { icon: LayoutDashboard, page: 'dashboard', title: 'Tableau de bord', text: 'Le mois en un coup d’œil : revenus, dépenses, épargne, crédits, reste, répartition par catégorie et comparaison avec le mois précédent.' },
  { icon: ArrowLeftRight, page: 'transactions', title: 'Transactions', text: 'Toutes vos écritures, avec recherche, filtres par catégorie, par compte et par nature, import et export CSV.' },
  { icon: Repeat, page: 'recurring', title: 'Récurrentes', text: 'Les mouvements automatiques. Une récurrence en pause n’est plus générée ; celles déjà créées restent.' },
  { icon: Target, page: 'budgets', title: 'Budget', text: 'Le prévu contre le réel du mois, puis un plafond par catégorie : orange à 80 %, rouge au-delà de 100 %.' },
  { icon: CalendarRange, page: 'annual', title: 'Vue annuelle', text: 'Le récapitulatif de l’année : tableau mois par mois, fixe et variable, dépenses par moyen de paiement, abonnements et budgets dépassés.' },
  { icon: PiggyBank, page: 'savings', title: 'Épargne et objectifs', text: 'Vos enveloppes d’épargne avec leur solde, et vos objectifs avec le montant à mettre de côté chaque mois pour tenir l’échéance.' },
  { icon: Landmark, page: 'debts', title: 'Crédits', text: 'Capital restant dû, date de fin estimée, taux d’endettement et comparaison des méthodes boule de neige et avalanche.' },
  { icon: TrendingUp, page: 'projection', title: 'Projection', text: 'Un simulateur pour voir où mènent vos versements dans 5, 10 ou 20 ans, intérêts composés et inflation compris.' },
  { icon: Settings, page: 'settings', title: 'Paramètres', text: 'Thème, devise, comptes, catégories, sauvegarde CSV et données d’exemple.' }
]

const NOTIONS: { term: string; text: string }[] = [
  { term: 'Épargne', text: 'Un versement vers une épargne n’est pas une dépense : il est compté à part et augmente le solde de l’enveloppe. Un retrait fait l’inverse.' },
  { term: 'Crédits', text: 'Chaque remboursement paie d’abord les intérêts du mois (taux annuel ÷ 12 sur le capital restant), le reste diminue le capital restant dû.' },
  { term: 'Reste', text: 'Revenus − dépenses − crédits − épargne. C’est ce qui n’a été ni dépensé ni mis de côté.' },
  { term: 'Fixe et variable', text: 'Une dépense est dite fixe quand elle vient d’une récurrence ; toutes les autres sont variables.' },
  { term: 'Taux d’endettement', text: 'Mensualités des crédits en cours ÷ revenu mensuel. Les banques retiennent en général un repère de 35 %.' },
  { term: 'Vos données', text: 'Tout est enregistré sur cet ordinateur, sans compte ni serveur. Pensez à exporter vos transactions de temps en temps.' }
]

export function GuidePage() {
  const { setPage } = useApp()
  return (
    <>
      <PageHeader title="Guide" subtitle="Prendre l’appli en main en quelques minutes" />

      <h2 className="mb-3 text-[13px] font-semibold tracking-wide text-faint uppercase">Pour bien démarrer</h2>
      <div className="grid grid-cols-2 gap-4">
        {STEPS.map((step, i) => (
          <Card key={step.title} className="flex gap-4 px-5 py-5">
            <span className="num flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/12 text-sm font-semibold text-indigo-600 dark:text-indigo-400">{i + 1}</span>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold">{step.title}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">{step.text}</p>
              <Button size="sm" className="mt-3" onClick={() => setPage(step.page)}>
                {step.action}
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <h2 className="mt-10 mb-3 text-[13px] font-semibold tracking-wide text-faint uppercase">Les pages</h2>
      <Card className="divide-y divide-line">
        {PAGES.map(({ icon: Icon, page, title, text }) => (
          <button key={page} type="button" onClick={() => setPage(page)} className="flex w-full items-start gap-4 px-5 py-4 text-left transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-surface-2/60">
            <Icon size={18} className="mt-0.5 shrink-0 text-indigo-500" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{title}</span>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{text}</span>
            </span>
          </button>
        ))}
      </Card>

      <h2 className="mt-10 mb-3 text-[13px] font-semibold tracking-wide text-faint uppercase">Comment sont faits les calculs</h2>
      <Card className="divide-y divide-line">
        {NOTIONS.map((n) => (
          <div key={n.term} className="grid grid-cols-[180px_1fr] gap-4 px-5 py-4">
            <span className="text-sm font-semibold">{n.term}</span>
            <span className="text-[13px] leading-relaxed text-muted">{n.text}</span>
          </div>
        ))}
      </Card>
    </>
  )
}
