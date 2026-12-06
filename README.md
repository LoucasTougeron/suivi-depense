# Suivi Dépenses

Application de bureau pour suivre ses dépenses mensuelles. Hors-ligne, sans compte ni serveur : les données restent dans un fichier SQLite sur votre ordinateur.

Au-delà des dépenses : budget prévu / réel, vue annuelle, comptes et moyens de paiement, épargne et objectifs, crédits (capital restant, taux d'endettement, méthodes boule de neige et avalanche). Un guide est intégré à l'appli.

Electron · Vite · React · TypeScript · Tailwind CSS · Recharts · better-sqlite3

## Installation

Prérequis : Node.js 22 ou plus récent.

```bash
npm install
```

## Développement

```bash
npm run dev        # lance l'appli avec rechargement à chaud
npm test           # tests unitaires (calculs, récurrences, budgets, CSV, base de données)
npm run typecheck  # vérification TypeScript
```

## Générer l'installeur

```bash
npm run dist:win    # Windows (.exe NSIS)
npm run dist:mac    # macOS (.dmg), à lancer sur un Mac
npm run dist:linux  # Linux (AppImage)
```

Les fichiers sont créés dans `release/`.

## Où sont mes données ?

Dans le fichier `depenses.sqlite`, situé dans le dossier de données de l'utilisateur :

- Windows : `%APPDATA%\suivi-depenses\`
- macOS : `~/Library/Application Support/suivi-depenses/`
- Linux : `~/.config/suivi-depenses/`

Le chemin exact s'affiche dans **Paramètres → Données**. Pour sauvegarder : **Exporter en CSV**, ou copiez simplement ce fichier.

## Import CSV

L'import accepte l'export de l'appli et la plupart des relevés bancaires :

- séparateur `;`, `,` ou tabulation (détecté automatiquement), UTF-8 ou Windows-1252 ;
- colonnes reconnues : `date`, `montant` (ou `débit` / `crédit`), `catégorie`, `note` / `libellé`, `type`, `compte`, `lien` ;
- dates `JJ/MM/AAAA` ou `AAAA-MM-JJ`, montants `1 234,56` ou `1234.56` ;
- sans colonne `type`, un montant négatif est une dépense et un montant positif un revenu ;
- les catégories et les comptes inconnus sont créés automatiquement ;
- la colonne `lien` de l'export (`epargne:Livret A`, `credit:Prêt auto`) rattache le mouvement à l'épargne ou au crédit du même nom, s'il existe déjà. L'export ne contient que les transactions : épargnes, objectifs et crédits eux-mêmes se sauvegardent en copiant le fichier SQLite.

## Architecture

```
src/
  shared/    types, calculs purs (totaux, budgets, récurrences, CSV, validation), testés avec Vitest
  main/      processus principal : SQLite (migrations), repository, handlers IPC, données de démo
  preload/   pont IPC typé exposé via contextBridge (window.api)
  renderer/  interface React (pages, composants, graphiques)
tests/       tests unitaires et d'intégration (base SQLite en mémoire)
```

Seul le processus principal accède à la base. L'interface passe par `window.api`, dont le contrat est défini dans `src/shared/api.ts`. Les montants sont stockés en centimes (entiers).

## Raccourcis

- **Ctrl+N** (⌘N sur Mac) : nouvelle transaction. Le curseur est placé sur le montant, **Entrée** valide.
- **Échap** : fermer la fenêtre de saisie.
- Double-clic sur une transaction : la modifier.
