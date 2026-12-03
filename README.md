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
- Plugin architecture for the preview (`src/frontend/plugins`), ready for further plugins.
- Collapsible sidebar with the folder tree of the current file.
- Minimal toolbar: file actions, preview font and size, formatting, view mode, theme.
- Light, dark and automatic (system) theme.
- Separate settings window; settings are stored in `%APPDATA%\app.markly.editor\settings.json`.
- Drag and drop of files, opening a file passed on the command line (`markly.exe file.md`).
- Relative links to other Markdown files open in Markly; local images are displayed.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| Ctrl+N / Ctrl+O / Ctrl+S / Ctrl+Shift+S | New / Open / Save / Save as |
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

- **Debug** - `npm run app:build:debug`, output `src\src-tauri\target\debug\markly.exe`
- **Release** - `npm run app:build`, output `src\src-tauri\target\release\markly.exe`

F5 starts the built executable.

### Command line

```powershell
cd src
npm install
npm run app:dev     # development with hot reload
npm run app:build   # single executable: src-tauri\target\release\markly.exe
```

## Project structure

```
Markly.slnx                  Visual Studio 2026 solution
src/
  Markly.vcxproj             Visual Studio project (Makefile project)
  index.html, settings.html  Window pages
  frontend/
    app/                     Main window controller, document state, shortcuts
    core/                    Backend API, Markdown renderer, theme, path helpers
    models/                  Shared types (settings, view mode, theme)
    plugins/                 Plugin interface, registry and the Mermaid plugin
    settings/                Settings window controller
    ui/                      Toolbar, sidebar, editor, preview, status bar
    styles/                  CSS (theme variables, layout, Markdown)
  src-tauri/
    src/commands/            Tauri commands (files, settings, windows)
    src/models/              Settings and directory entry models
    src/services/            File, settings and startup services
```

## Adding a plugin

1. Implement `MarkdownPlugin` (`src/frontend/plugins/MarkdownPlugin.ts`):
   - `languages` - fenced code block languages the plugin handles,
   - `renderCodeBlock` - placeholder HTML produced during Markdown rendering,
   - `afterRender` - final rendering after the sanitized HTML is in the page,
   - `snippets` - optional templates shown as toolbar buttons.
2. Register it in `PluginCatalog.createRegistry()`.

The plugin appears automatically in the settings window, where it can be turned off.
