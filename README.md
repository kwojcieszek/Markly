# Markly

Lightweight Markdown viewer and editor for Windows built with **Tauri 2** (Rust + TypeScript).
The application is distributed as a single executable file (`markly.exe`).

## Features

- Preview, edit and create Markdown files (source, split view, preview).
- Direct (WYSIWYG) editing in the preview - toolbar formatting applies to the preview
  or the source, whichever you are working in. Preview edits are converted back to Markdown.
  Diagram blocks are edited in the source (double-click a diagram to jump to it);
  Ctrl+click follows links while editing; multi-line plain text pasted into the preview is rendered as Markdown.
- Preview plugins (each can be turned off in the settings):
  - **Mermaid** - diagrams in ` ```mermaid ` blocks,
  - **PlantUML** - diagrams in ` ```plantuml ` blocks, rendered as SVG by a PlantUML server
    (default `https://www.plantuml.com/plantuml`; the diagram text is sent to that server -
    set a local server in the settings for private documents),
  - **KaTeX** - math: `$inline$`, `$$display$$` and ` ```math ` blocks,
  - **Chart.js** - charts from ` ```chart ` blocks with a Chart.js JSON configuration,
  - **Shiki** - syntax highlighting of code blocks (VS Code grammars, light and dark colors).
- Plugin architecture for the preview (`src/frontend/ts/plugins`), ready for further plugins.
- Export to PDF (Ctrl+P) - the rendered document in light colors, A4, written directly by WebView2.
- Undo / redo shared by the source editor and the preview; fast typing is merged into one step,
  the number of steps is set in the settings (default 50).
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
| Ctrl+P | Export to PDF |
| Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) | Undo / Redo |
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

All TypeScript, CSS and HTML is in `src/frontend`, all Rust in `src/backend`:

```
Markly.slnx                    Visual Studio 2026 solution
tools/
  Update-VsProject.ps1         Refreshes the file list of the Visual Studio project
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
      app/                     Main window controller, document state, keyboard shortcuts
      core/                    Backend API, Markdown <-> HTML conversion, theme, paths, fonts
      models/                  Shared types (settings, library, view mode, theme)
      plugins/                 Plugin interface, registry; Mermaid, PlantUML, KaTeX, Chart.js, Shiki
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
      commands/                Tauri commands (files, settings, library, windows, PDF export)
      models/                  Settings, library and directory entry models
      services/                File, settings, library, PDF and startup services
```

## Visual Studio project

`src/Markly.vcxproj` lists every file explicitly, so Solution Explorer shows the same folders as the disk
(`frontend`, `frontend\ts\...`, `backend\src\...`). After adding, moving or deleting files run in `src`:

```
npm run vs:project
```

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

The plugin appears automatically in the settings window, where it can be turned off.
