# AGENTS.md

## Project Overview

GridBookmarkTab (GBKTab) is a Chrome Extension (Manifest V3) that replaces the
new tab page with a customizable bookmark grid, instant fuzzy search, a
macOS-style launch dock, wallpapers/frosted-glass theming, and a built-in
productivity toolbox. Built with Angular 22, standalone components, and zoneless
change detection.

## Commands

```bash
npm run start         # Build in watch mode (development)
npm run build         # Production build -> dist/GridBookmarkTab/
npm run test          # Run unit tests via Vitest (jsdom)
npm run lint          # Run ESLint on src/**/*.ts and src/**/*.html
npm run format        # Format code with Prettier
npm run format:check  # Check formatting with Prettier
```

Load `dist/GridBookmarkTab/` as an unpacked extension in `chrome://extensions`
to test manually.

## Architecture

### Entry Points & Routing

A single Angular app (hash routing via `withHashLocation()` in
`src/app/app.config.ts`) serves six lazy-loaded routes intercepted by
`TargetGuard` (`src/app/app.routes.ts`) via `?target=<route>` or hash path:

- `/new-tab` — Main bookmark grid, search bar, dock, and toolbox popover
- `/popup` — Toolbar popup for quick access to inline tools (`pomodoro`,
  `qrCode`, `colorPicker`) and opening standalone tools
- `/options` — Extension settings page (redirected from `src/options.html`)
- `/calculator`, `/note`, `/textDiff` — Standalone full-page tools

### Background Service Worker

- `src/background.js` runs in the extension service worker to keep Pomodoro
  countdowns alive with `chrome.alarms` and sync the toolbar badge/title via
  `chrome.storage.local` (`gbk_pomodoro_state_v1`).

### Key Services (`src/app/services/`)

- **BookmarkService** (`bookmark.service.ts`) — Wraps `chrome.bookmarks` CRUD,
  exposes `bookmarks$` / dock bookmarks, caches root & dock trees in
  `localStorage` for fast first paint, and lazy-loads icons via
  `FaviconService`.
- **BookmarkSearchEngineService** (`bookmark-search-engine.service.ts`) —
  Indexes bookmark trees, filters by `SearchScope`, fuzzy-ranks matches, and
  returns XSS-safe `HighlightSegment[]` tokens.
- **SettingsService** (`settings.service.ts`) — Persists `Setting` in
  `chrome.storage.sync` with a `localStorage` mirror (`gbk_settings_cache`),
  exposed via `settingsSource` (`BehaviorSubject`) / `onSettingsChange()`.
- **FaviconService** (`favicon.service.ts`) — Fetches, selects sharpest
  available favicon, and caches icons in Chrome storage.
- **ToolboxService** (`toolbox.service.ts`) — Signal-backed catalog, ordering,
  hidden/pinned state, and per-tool persistent data.
- **PomodoroService** (`pomodoro.service.ts`) — Signal-backed Pomodoro timer
  state synced with `src/background.js` through `chrome.storage.local`.
- **NoteService** (`note.service.ts`) — Persists and normalizes notes, folders,
  sorting, and grouping state (`gbk_notes_v1`).
- **WallpaperService** (`wallpaper.service.ts`) — Resolves `none`, Bing daily,
  custom upload, or URL wallpapers and emits `activeWallpaper$`.
- **TabService** (`tab.service.ts`) — Thin wrapper around `chrome.tabs`,
  `chrome.windows`, and `chrome.tabGroups` for opening/updating tabs and
  creating windows or tab groups.
- **I18nService** (`i18n.service.ts`) — Signal-backed translations loaded from
  `src/_locales/*/messages.json` (11 locales).
- **ModalService** (`modal.service.ts`) & **ToastService** (`toast.service.ts`)
  — Dynamic modal rendering via `ModalHostComponent` (`ViewContainerRef`,
  supports `open()` and `openLazy()`) and global toast notifications via
  `ToastContainerComponent`.

### UI Systems

- **Modals & Overlays**: `ModalHostComponent` hosts dynamic modals; context
  menus use Angular CDK `Overlay`.
- **Drag & Drop**: Angular CDK drag-drop handles bookmark/folder reordering and
  dropping items into folders (`draggedItem` and `dropTargetId` signals in
  `NewTabComponent`) as well as toolbox item reordering.
- **Styling**: Tailwind CSS 4, DaisyUI 5, component SCSS, and early theme
  application via `src/theme_inject.js` (`data-theme` on `<html>`).

## Domain Concepts

- **Bookmark / BookmarkFolder**: Leaf URL node and container folder node from
  the Chrome bookmark tree (`src/app/services/types.ts`).
- **SearchScope**: Active search boundary (`root`, `all`, `custom` whitelist, or
  `default`).
- **SearchResult / HighlightSegment**: Ranked search match with breadcrumb
  `path` and `{ text, isMatch }` spans for XSS-safe highlighting.
- **BookmarkDock / DockFolder**: Persistent bottom launch bar backed by a single
  Chrome bookmark folder (see `docs/adr/0001-bookmark-folder-dock.md`), with
  distance-attenuated hover magnification.
- **Toolbox (`ToolId`)**: Built-in utilities — `calculator`, `note`, `textDiff`
  (standalone routes) and `pomodoro`, `qrCode`, `colorPicker` (inline in popup /
  popover).
- **Wallpaper & GlassEffect**: Configurable background (`none` | `bing` |
  `custom` | `url`) paired with frosted-glass blur/opacity (`GLASS_PRESETS`).

## Important Patterns & Conventions

- **Chrome API Boundary**: All `chrome.*` calls (bookmarks, tabs, tabGroups,
  windows, storage) must go through service classes, never directly from
  components.
- **Zoneless Reactivity**: No `zone.js` (`provideZonelessChangeDetection()` in
  `src/app/app.config.ts`). Any state mutated after `await`, timers, or Chrome
  API callbacks must live in an Angular signal (or trigger `markForCheck()`),
  otherwise the view will not update.
- **First-Paint Caching**: `SettingsService`, `BookmarkService`, and
  `ToolboxService` hydrate synchronously from `localStorage` before reconciling
  with `chrome.storage` to avoid loading flashes on new tab open.
- **Type Safety**: Shared domain types live in `src/app/services/types.ts`;
  feature-specific models live alongside their services (`toolbox.service.ts`,
  `pomodoro.service.ts`, `note.service.ts`).
- **Reload Parameter**: Mutation methods in services accept an optional `reload`
  flag (default `true`) so callers can batch mutations or apply optimistic UI
  updates.
- **Comments**: Write all code comments in English.
