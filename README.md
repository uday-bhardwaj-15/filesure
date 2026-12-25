# filesure.in — Company Search

A fast, calm company search page for CAs, lawyers, and business owners working on laptop or phone. It searches 600 sample Indian companies in `data/companies.csv` by current name, former name, or CIN — including spelling mistakes, swapped letters, joined or split words, and reversed word order — with State and Status filters synced to the URL.

Note: This repository uses root `app/` and `lib/` directories (no `src/` folder), matching the starter Next.js configuration.

## Commands

```bash
npm run dev     # Start the local dev server
npm test        # Run Vitest search tests (56 tests against data/companies.csv)
npm run lint    # Run ESLint
npm run build   # Build for production
```

## Files

- **`app/layout.tsx`**: Sets the page title and description for filesure.in, loads the Geist Sans and Geist Mono fonts, and applies the base light-theme document shell. It wraps every route in clean typography without dark-mode overrides.
- **`app/globals.css`**: Imports Tailwind CSS and defines the calm neutral color palette, font variables, and keyboard focus outline styles. It forces light color-scheme styling so native dropdowns match the rest of the page.
- **`app/page.tsx`**: Runs on the server to read and parse `data/companies.csv` with `papaparse`, turning capital values into numbers and building sorted state and status lists. It renders the compact page header and passes those rows into `SearchUI` inside a `Suspense` boundary.
- **`app/search-ui.tsx`**: Provides the interactive search box, native State and Status dropdowns, example searches, hidden-filter banner, tailored empty states, and 20-item "Show more" pagination. It keeps `q`, `state`, and `status` in the URL with `window.history.replaceState` and formats dates and Indian rupee capital deterministically so there are no hydration mismatches.
- **`lib/search.ts`**: Contains the `Company` type and the pure `searchCompanies` function, using `fuse.js` with no file system, React, or Next.js imports. It normalizes names and CINs, ignores legal endings for matching only, ranks number, exact, starts-with, contains, and close matches (current name above old name), handles typos, joined/split words, and reversed words, and counts matches hidden by active filters.
- **`lib/search.test.ts`**: Runs 56 Vitest tests directly against the real 600 rows loaded from `data/companies.csv`. It checks empty input, full and partial CINs, exact and partial names, typos, swapped letters, missing/extra spaces, old-name precedence, near-twins, nonsense queries, partial legal suffixes, reversed word order, immutability, and `hiddenByFilters` counts.
- **`README.md`**: Summarizes how the project works, lists the main commands, and explains every file in plain language. It also notes that the app uses the repository's root `app/` and `lib/` layout.
- **`data/companies.csv`**: Holds the 600 made-up Indian company records (CIN, name, optional former name, state, incorporation date, status, and paid-up capital in INR). It is read-only input data and is never edited by the app or tests.
- **`package.json`**: Declares the project scripts (including `"test": "vitest run"`) and runtime/dev dependencies. Only `fuse.js`, `papaparse`, `@types/papaparse`, and `vitest@4` were added on top of the starter dependencies.
