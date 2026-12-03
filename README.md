# Markly

Lightweight Markdown viewer and editor for Windows built with **Tauri 2** (Rust + TypeScript).
The application is distributed as a single executable file (`markly.exe`).

![Markly](docs/screenshot.png)

## Features

### Viewing and editing

- Preview, edit and create Markdown files in three view modes: source, split view and preview.
- Direct (WYSIWYG) editing in the preview. Toolbar formatting applies to the preview or the source,
  whichever you are working in, and preview edits are converted back to Markdown.
- Diagrams, formulas and charts are edited in the source: double-click one in the preview to jump to its code.
- Ctrl+click follows links while editing; multi-line plain text pasted into the preview is rendered as Markdown.
- Table editing in the preview: insert / delete rows and columns, column alignment,
  Tab / Shift+Tab between cells, Enter moves to the cell below.
- Undo / redo shared by the source editor and the preview. Fast typing is merged into one step;
  the number of remembered steps is set in the settings (default 50).

### Preview plugins

Each plugin can be turned off in the settings.

| Plugin | Syntax | Notes |
| --- | --- | --- |
| **Mermaid** | ` ```mermaid ` | Flowcharts, sequence, class, Gantt and other diagrams |
| **PlantUML** | ` ```plantuml `, ` ```puml ` | Rendered as SVG by a PlantUML server (see below) |
| **KaTeX** | `$inline$`, `$$display$$`, ` ```math ` | Prices like `$5 and $10` are not treated as math |
| **Chart.js** | ` ```chart ` | Chart.js configuration in JSON (bar, line, pie, radar ...) |
| **Shiki** | ` ```js `, ` ```csharp `, ` ```rust ` ... | Syntax highlighting with VS Code grammars, light and dark colors |

> **PlantUML and privacy:** the diagram text is sent to the configured server, by default the public
> `https://www.plantuml.com/plantuml`. For private documents set a local PlantUML server in the settings.

### Files

- Open a file (Ctrl+O) or a folder (Ctrl+Shift+O); the sidebar shows the folder tree.
- Start page with favorite files and folders, and recently opened items below them.
- Star files and folders in the sidebar, on the start page or in the toolbar to keep them as favorites.
- Drag and drop of files; a file passed on the command line is opened (`markly.exe file.md`).
- Relative links to other Markdown files open in Markly; local images are displayed.
- Export to PDF (Ctrl+P): the rendered document in light colors, A4, written directly by WebView2.

### Interface

- Minimal toolbar. View mode, preview editing, theme and settings are always visible;
  tools that do not fit into the window width move to the **⋯** drop-down list.
- Collapsible sidebar, status bar with word and line count.
- Light, dark and automatic (system) theme.
- User interface in English, Polish, German, Spanish, French and Italian; by default the language
  of the operating system (English when it is not one of them), changeable in the settings without a restart.
- Separate settings window.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| Ctrl+N / Ctrl+O / Ctrl+S / Ctrl+Shift+S | New / Open / Save / Save as |
| Ctrl+Shift+O | Open folder |
| Ctrl+P | Export to PDF |
| Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) | Undo / Redo |
| Ctrl+B / Ctrl+I / Ctrl+K | Bold / Italic / Link |
| Ctrl+E | Cycle view mode (source, split, preview) |
| Ctrl+\\ | Toggle sidebar |
| Ctrl+= / Ctrl+- / Ctrl+0 | Font size larger / smaller / reset |
| Ctrl+, | Settings |

## Settings

Settings are stored in `%APPDATA%\app.markly.editor\settings.json`, favorites and recent items
in `library.json` and the last window size and position in `window-state.json` in the same folder.

| Setting | Default |
| --- | --- |
| Language | System language |
| Theme | Auto (follows the system) |
| Preview font / editor font / font size | Segoe UI / Cascadia Code / 15 |
| Window at startup | Last state (size, position, maximized); or maximized, or default size |
| View mode | Preview |
| Undo history (steps) | 50 (1 - 1000) |
| Edit directly in the preview | On |
| Wrap long lines / synchronize preview scrolling | On / On |
| Show recently opened files on the start page | On |
| Show all files in the sidebar (not only Markdown) | Off |
| Plugins | All on |
| PlantUML server | `https://www.plantuml.com/plantuml` |

## Requirements

- [Rust](https://rustup.rs) (stable, MSVC toolchain)
- [Node.js](https://nodejs.org) 20+
- Visual Studio 2026 with the *Desktop development with C++* workload (MSVC linker)
- WebView2 runtime (built into Windows 10/11)

## Building

### Visual Studio 2026

Open `Markly.slnx`. The `Markly` project is a Makefile project that runs the Tauri build:

- **Debug** - `npm run app:build:debug`, output `src\backend\target\debug\markly.exe`
- **Release** - `npm run app:build`, output `src\backend\target\release\markly.exe`

F5 starts the built executable.

### Command line

```powershell
cd src
npm install
npm run app:dev     # development with hot reload
npm run app:build   # single executable: backend\target\release\markly.exe
```

### npm scripts (in `src`)

| Script | Purpose |
| --- | --- |
| `app:dev` | Runs the application with hot reload |
| `app:build` | Release build of the single executable |
| `app:build:debug` | Debug build of the executable |
| `build` | Type check and build of the frontend only (`dist`) |

## Project structure

All TypeScript, CSS and HTML is in `src/frontend`, all Rust in `src/backend`:

```
Markly.slnx                    Visual Studio 2026 solution
src/
  Markly.vcxproj               Visual Studio project (Makefile project running the Tauri build)
  package.json                 npm dependencies and scripts
  frontend/
    vite.config.ts             Vite build configuration
    tsconfig.json              TypeScript configuration
    index.html                 Main window page
    settings.html              Settings window page
    styles/                    CSS (theme variables, layout, Markdown, settings)
    ts/                        TypeScript only
      main.ts                  Main window entry point
      settings.ts              Settings window entry point
      app/                     Main window controller, document state, undo history, keyboard shortcuts
      i18n/                    Translations: I18n class, one dictionary per language in locales/
      core/                    Backend API, Markdown <-> HTML conversion, plugin markup, theme, paths, fonts
      models/                  Shared types (settings, library, view mode, theme)
      plugins/                 Plugin interface, registry; Mermaid, PlantUML, KaTeX, Chart.js, Shiki
      settings/                Settings window controller
      types/                   Type declarations for untyped packages
      ui/
        editor/                Markdown source editor
        preview/               Preview, WYSIWYG formatting, table editor, link dialog
        layout/                Toolbar (with overflow list), sidebar (file tree), status bar
        start/                 Start page (favorites, recently opened)
  backend/                     Rust (Tauri)
    Cargo.toml, tauri.conf.json, capabilities/
    icons/                     Application icon: app-icon.svg and the generated .ico / .png / .icns
    src/
      main.rs                  Application entry point
      commands/                Tauri commands (files, settings, library, windows, PDF export)
      models/                  Settings, library and directory entry models
      services/                File, settings, library, PDF and startup services
```

## Visual Studio project

`src/Markly.vcxproj` lists every file explicitly, so Solution Explorer shows the same folders as the disk
(`frontend`, `frontend\ts\...`, `backend\src\...`). When files are added, moved or deleted, update the file
list in `Markly.vcxproj` and the folders in `Markly.vcxproj.filters` accordingly.

## Application icon

The source of the icon is `src/backend/icons/app-icon.svg` (script "M", dark gray gradient,
transparent background). After changing it regenerate the icon set in `src`:

```
npx tauri icon backend/icons/app-icon.svg -o backend/icons
```

and delete the `android` and `ios` folders the command creates (they are not used).

## Adding a plugin

1. Implement `MarkdownPlugin` (`src/frontend/ts/plugins/MarkdownPlugin.ts`):
   - `languages` - fenced code block languages the plugin handles,
   - `renderCodeBlock` - placeholder HTML produced during Markdown rendering,
   - `markdownExtensions` - optional own Markdown syntax (marked extensions); renderers wrap
     their output with `PluginMarkup` so the original Markdown survives editing in the preview,
   - `afterRender` - final rendering after the sanitized HTML is in the page
     (it may also post-process ordinary content, like Shiki does with code blocks),
   - `snippets` - optional templates shown as toolbar buttons.
2. Register it in `PluginCatalog.createRegistry()`.
3. Add its texts to the dictionaries in `src/frontend/ts/i18n/locales`:
   `plugin.<id>.description` and `snippet.<snippet id>` for each snippet.

The plugin appears automatically in the settings window, where it can be turned off.

## Translations

Texts live in `src/frontend/ts/i18n/locales`, one file per language. `en.ts` defines the keys;
every other dictionary has the type `Translations`, so a missing or misspelled key is a compile error.

- Static HTML uses attributes: `data-i18n` (text), `data-i18n-title` (tooltip), `data-i18n-placeholder`.
- Code uses `I18n.t("key", { name: value })`; `{name}` placeholders are replaced.
- A new language: add a dictionary file, then register it in `I18n` (dictionaries and native names),
  in the `Locale` type and in `SUPPORTED_LANGUAGES` in `src/backend/src/models/app_settings.rs`.

## License

See [LICENSE](LICENSE).
