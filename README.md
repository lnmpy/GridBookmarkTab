# GridBookmarkTab (GBKTab)

A Chrome extension that turns your new tab page into a clean, customizable bookmark grid with instant search, a macOS-style dock, and built-in productivity tools.

![GridBookmarkTab preview](webstore/screenshots/01-hero.png)

## Features

- **Bookmark Grid** — Organize bookmarks and folders in a customizable grid with drag-and-drop reordering, crisp favicons, and keyboard navigation (`Arrows` / `hjkl`).
- **Instant Search** — Press `Space` (customizable) for fuzzy bookmark search scoped to all bookmarks, your root folder, or a custom folder list.
- **Launch Dock** — Persistent macOS-style bottom dock backed by any bookmark folder.
- **Themes & Wallpapers** — Light/dark themes, Bing daily or custom wallpapers, and adjustable frosted-glass effects.
- **Built-in Toolbox** — Calculator, Notes, Text Diff, Pomodoro Timer, QR Code Generator, and Color Picker, available from the new tab page and toolbar popup.
- **Internationalization** — Available in 11 languages (`en`, `zh_CN`, `ja`, `ko`, `de`, `fr`, `es`, `pt`, `pt_BR`, `pt_PT`, `ru`).

## Getting Started

### Prerequisites

- Node.js 22+
- Google Chrome (or any Chromium-based browser)

### Build & Load in Chrome

```bash
npm install
npm run build
```

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select the `dist/GridBookmarkTab` directory.

## Development

| Command                | Description                                                   |
| ---------------------- | ------------------------------------------------------------- |
| `npm run start`        | Build in watch mode (`development`); reload extension to test |
| `npm run build`        | Create a production build in `dist/GridBookmarkTab/`          |
| `npm run test`         | Run unit tests with Vitest                                    |
| `npm run lint`         | Lint TypeScript and HTML templates with ESLint                |
| `npm run format`       | Format files with Prettier                                    |
| `npm run format:check` | Check formatting with Prettier                                |

## Tech Stack

- **Framework**: Angular 22 (standalone components, zoneless change detection)
- **UI**: Tailwind CSS 4, DaisyUI 5, Angular CDK, Heroicons
- **Platform**: Chrome Extension Manifest V3
- **Testing & Tooling**: Vitest, ESLint, Prettier

## License

[MIT](LICENSE)
