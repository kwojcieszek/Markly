# Markly

Lightweight Markdown viewer and editor for Windows built with **Tauri 2** (Rust + TypeScript).
The application is distributed as a single executable file (`markly.exe`).

## Features

- Preview, edit and create Markdown files (source, split view, preview).
- Direct (WYSIWYG) editing in the preview - toolbar formatting applies to the preview
  or the source, whichever you are working in. Preview edits are converted back to Markdown.
  Diagram blocks are edited in the source (double-click a diagram to jump to it);
  Ctrl+click follows links while editing; multi-line plain text pasted into the preview is rendered as Markdown.
- Mermaid diagrams in ` ```mermaid ` code blocks.
- Plugin architecture for the preview (`src/frontend/ts/plugins`), ready for further plugins.
- Collapsible sidebar with the folder tree of the current file.
- Minimal toolbar: file actions, preview font and size, formatting, view mode, theme.
- Light, dark and automatic (system) theme.
- Separate settings window; settings are stored in `%APPDATA%\app.markly.editor\settings.json`.
- Start page with favorite and recently opened files and folders (`library.json` next to the settings);
  showing recent items can be turned off in the settings.
- Open a folder (toolbar, Ctrl+Shift+O) to browse its Markdown files in the sidebar;
  star files and folders to keep them as favorites.
- Table editing in the preview: insert / delete rows and columns, column alignment,
  Tab / Shift+Tab between cells, Enter moves to the cell below.
- Drag and drop of files, opening a file passed on the command line (`markly.exe file.md`).
- Relative links to other Markdown files open in Markly; local images are displayed.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| Ctrl+N / Ctrl+O / Ctrl+S / Ctrl+Shift+S | New / Open / Save / Save as |
| Ctrl+Shift+O | Open folder |
| Ctrl+B / Ctrl+I / Ctrl+K | Bold / Italic / Link |
| Ctrl+E | Cycle view mode (editor, split, preview) |
| Ctrl+\\ | Toggle sidebar |
| Ctrl+= / Ctrl+- / Ctrl+0 | Font size larger / smaller / reset |
| Ctrl+, | Settings |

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

## Project structure

TypeScript (frontend) and Rust (backend) live in separate trees:

```
Markly.slnx                    Visual Studio 2026 solution
src/
  Markly.vcxproj               Visual Studio project (Makefile project running the Tauri build)
  package.json, tsconfig.json, vite.config.ts
  frontend/
    index.html                 Main window page
    settings.html              Settings window page
    styles/                    CSS (theme variables, layout, Markdown, settings)
    ts/                        TypeScript only
      main.ts                  Main window entry point
      settings.ts              Settings window entry point
      app/                     Main window controller, document state, keyboard shortcuts
      core/                    Backend API, Markdown <-> HTML conversion, theme, paths, fonts
      models/                  Shared types (settings, library, view mode, theme)
      plugins/                 Plugin interface, registry and the Mermaid plugin
      settings/                Settings window controller
      types/                   Type declarations for untyped packages
      ui/
        editor/                Markdown source editor
        preview/               Preview, WYSIWYG formatting, table editor, link dialog
        layout/                Toolbar, sidebar (file tree), status bar
        start/                 Start page (favorites, recently opened)
  backend/                     Rust (Tauri)
    Cargo.toml, tauri.conf.json, capabilities/, icons/
    src/
      main.rs                  Application entry point
      commands/                Tauri commands (files, settings, library, windows)
      models/                  Settings, library and directory entry models
      services/                File, settings, library and startup services
```

## Adding a plugin

1. Implement `MarkdownPlugin` (`src/frontend/ts/plugins/MarkdownPlugin.ts`):
   - `languages` - fenced code block languages the plugin handles,
   - `renderCodeBlock` - placeholder HTML produced during Markdown rendering,
   - `afterRender` - final rendering after the sanitized HTML is in the page,
   - `snippets` - optional templates shown as toolbar buttons.
2. Register it in `PluginCatalog.createRegistry()`.

The plugin appears automatically in the settings window, where it can be turned off.
