# ZPLab

<img src="public/favicon.png" alt="ZPLab logo" width="64" align="right" />

[![Deploy](https://github.com/u8array/ZPLab/actions/workflows/deploy.yml/badge.svg?branch=prod)](https://github.com/u8array/ZPLab/actions/workflows/deploy.yml?query=branch%3Aprod)
[![CI](https://github.com/u8array/ZPLab/actions/workflows/pr.yml/badge.svg)](https://github.com/u8array/ZPLab/actions/workflows/pr.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

ZPLab is a visual label designer and ZPL editor for ZPL-compatible printers, available in the browser or as a desktop app.

Drag objects onto the canvas, edit their properties, then copy or export the ZPL. Imported ZPL stays editable source.

**[Try it](https://app.zplab.org/)** · [Download](#download) · [Getting started](#getting-started) · [Working with ZPL](#working-with-zpl) · [Self-hosting](#self-hosting) · [Report an issue](https://github.com/u8array/ZPLab/issues)

> **Disclaimer:** This is an independent open-source tool, not affiliated with, endorsed by or associated with Zebra Technologies Corp. Zebra is a trademark of Zebra Technologies Corp. All other trademarks belong to their owners.

---

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshot-light.png">
  <img alt="ZPLab with a release label on the canvas, the object palette on the left and the Properties tab on the right" src="docs/screenshot-light.png">
</picture>

---

## Features

- Visual canvas with layers, alignment guides, text, serial counters, 28 barcode symbologies, shapes, images and graphic symbols
- Editable ZPL source and a reference for every ZPL II command
- Variables, CSV, Excel and database batches
- GS1 and EAN/UPC content builders with validation
- Content builder for QR, Data Matrix and Aztec: URLs, Wi-Fi, contacts, email, phone, SMS and coordinates, plus GS1 Digital Links on QR and Data Matrix
- 32 interface languages, light and dark theme
- MCP server on desktop for a local AI assistant

## Download

| Platform | [v0.8.1](https://github.com/u8array/ZPLab/releases/tag/v0.8.1) |
|---|---|
| Windows | [x64 installer](https://github.com/u8array/ZPLab/releases/download/v0.8.1/ZPLab_0.8.1_x64-setup.exe) |
| macOS | [Apple Silicon](https://github.com/u8array/ZPLab/releases/download/v0.8.1/ZPLab_0.8.1_aarch64.dmg) · [Intel](https://github.com/u8array/ZPLab/releases/download/v0.8.1/ZPLab_0.8.1_x64.dmg) |
| Linux | [AppImage](https://github.com/u8array/ZPLab/releases/download/v0.8.1/ZPLab_0.8.1_amd64.AppImage) · [deb](https://github.com/u8array/ZPLab/releases/download/v0.8.1/ZPLab_0.8.1_amd64.deb) · [rpm](https://github.com/u8array/ZPLab/releases/download/v0.8.1/ZPLab-0.8.1-1.x86_64.rpm) |
| Web (self-hosted) | [zip](https://github.com/u8array/ZPLab/releases/download/v0.8.1/ZPLab_0.8.1_web.zip) · [Docker](#self-hosting) |

On macOS, the first launch may be blocked. Allow ZPLab under **System Settings → Privacy & Security**.

On Windows, SmartScreen warns when you first run the unsigned installer. Choose **More info**, then **Run anyway**.

## Getting started

### 1. Set up the label

Click the empty canvas to deselect everything, then set the label size and print resolution in the **Properties** tab. The web app also shows them in the header.

Match the print resolution to your printer, 8 dpmm on most models: 6 dpmm (152 dpi), 8 dpmm (203 dpi), 12 dpmm (300 dpi) or 24 dpmm (600 dpi).

### 2. Add objects

Drag items from the object palette onto the canvas, or double-click an item to add it at the centre.

<details>
<summary>Barcodes in the palette</summary>

**1D Linear:** Code 128, GS1-128, Code 39, Code 93, EAN-13, EAN-8, UPC-A, UPC-E, UPC/EAN extension, GS1 Databar, Interleaved 2 of 5

**2D Matrix:** QR Code, Data Matrix, GS1 DataMatrix, PDF417, MicroPDF417, Aztec, Maxicode, CODABLOCK

**Legacy:** Codabar, Code 11, Code 49, Industrial 2 of 5, Standard 2 of 5, LOGMARS, MSI, Plessey, Planet Code, POSTNET, TLC39

</details>

### 3. Edit properties

Select an object to edit its content, size, font and barcode options in the **Properties** tab.

Select several objects with Shift-click or a lasso. Position and size changes apply to every selected object. A locked object blocks resizing for the selection.

### 4. Print or export

The **ZPL** panel at the bottom shows the generated ZPL, **Copy** puts it on the clipboard. **Output** opens the output dialog. On desktop the panel shows the print target. A click shows its state and offers to read its configuration. The canvas is ZPLab's rendering of the label. A second rendering comes from the preview renderer under **File → Settings… → App → Preview**: the connected printer (desktop) or, with consent, the third-party service [Labelary](https://labelary.com/). **Preview** shows it for comparison.

- **File → Export ZPL:** saves a `.zpl` file, or `.prn` where the save dialog offers file types
- **File → Output:** opens the output dialog with two destinations.
  - **Print** sends the code to a Zebra over the network, through the Zebra Browser Print agent in the browser, or through the system spooler or USB on desktop. Its **Other printer** way always renders the label from the local canvas and hands it to the operating system's print dialog, so local font files work without being installed on the printer and any printer with an OS driver can be used. The print page requests the label's physical dimensions; choose the matching label stock and 100% scale in the print dialog. This image route prints the current page and active data row, not printer-native editable text. On desktop, **Check printer** asks a directly connected printer for its state over the network or USB.
  - **File** writes a **PDF** with one page per label page, rendered by the chosen **Renderer**. With **Built-in**, the PDF holds the current page only. The **Scope** option **One label per data row** needs the renderer and holds one page per row. For that batch scope, **Arrange batch labels on sheets** makes a multi-sheet A4, A3 or Letter PDF; it fills rows left to right using 5 mm page margins and 2 mm label gaps by default. **PNG** saves the canvas drawing of the current label.

### 5. Save the design

**File → Save design** writes a `.json` file with the imported source and the editor settings, that is groups, object names, lock and visibility, export exclusions and variable bindings.

## Working with ZPL

### Editing the ZPL source

The **ZPL** panel highlights syntax and collapses long blocks of image data. Selecting a canvas object marks its ZPL lines. A notice above the code lists commands that change saved printer settings or control the printer.

The **command list** left of the code filters as you search. The **ZPL reference** on the right follows the cursor. Click a command to pin its details. The details also show the syntax, a parameter table and an example where the reference has them. A double-click or the right-click menu inserts the command at the cursor. A chevron folds each pane to a rail. Click the rail to bring it back.

While you edit, the canvas renders the source. Canvas editing and the **Properties** tab are disabled. Page switching stays enabled. The editor refuses source that is too large or has mismatched `^XA`/`^XZ` commands, and marks the mismatches. Click a mark to insert the missing command.

- **Apply** or leaving the panel commits your changes.
- `Esc` or **Cancel** discards them.
- ZPLab asks for confirmation when parsing finds problems, when editor settings would be lost, or when fonts or graphics move into the printer profile. It also asks when you discard a changed source. **Apply** on an emptied source asks whether to start a new design.
- Applying re-imports the ZPL under the [Import guarantees](#import-guarantees).

### Importing existing ZPL

**File → Import ZPL** takes pasted ZPL, a `.zpl` file or a `.prn` file.

Import covers text, barcodes, shapes, label settings and `^FN` fields. Images include printer-stored and compressed graphics. `^FN` slots appear in the **Variables** tab. `^FE` embeds such as `^FD#1#-#2#` import as `«name»` markers. A stream that stores a format with `^DF` and declares `^FN` fields in it opens as that page. Its `^XF` recall blocks that carry only field data become the rows of a dataset, one row per block.

- Unrecognised commands are listed in the import report and do not appear on the canvas.
- Commands between fields survive export.
- Commands inside a field survive until you edit that object.
- Whole-page regeneration drops every unrecognised command on that page.

### Import guarantees

Export reuses the original source where possible:

- **Unchanged source:** where ZPLab keeps the source, importing and exporting without edits reproduces it byte-for-byte, including fields, label settings, comments, whitespace and unsupported commands.
- **Object edits:** ZPLab generates ZPL for added and changed objects and removes deleted ones. Changing a label setting regenerates every page when it changes the emitted ZPL. So does changing a variable's `^FN` slot number or default value. Renaming a variable does not.
- **Whole-page regeneration:** some commands affect other fields or must be rewritten on export. The first object edit then regenerates the page. See [the triggers](docs/regeneration-triggers.md).

When the parser cannot match source fields to objects, export regenerates the page from the imported objects and settings. Formatting can change and unsupported commands are dropped. A source saved in an older, incompatible format falls back the same way.

### Variables

The **Variables** tab adds a variable with a name, an `^FN` slot and a default value. Bind it from a field's **Edit content** dialog in the **Properties** tab, opened by the `{x}` button beside the content field. A field holding one variable exports as `^FN`, a variable inside other content as `^FE`.

### Fonts

The **Fonts** tab uploads TrueType fonts and assigns their `^CW` alias. On the desktop the tab also offers the fonts installed on this computer.
Text properties include point sizes from 4–120 pt, font-family and weight/style controls, case transformation, superscript/subscript and baseline shift, character and line spacing, text/highlight colors, overline/underline/strikethrough, and configurable text shadows. Formatting is saved with the design, applied to multiple selected text objects, and captured in local-rendered PDF or **Other printer** output. Native ZPL cannot preserve most of this typography; the send dialog warns before sending a styled object as ZPL. Named text-style presets are saved in this browser and can be reused across designs. Formatting applies to each whole text object; mixed styles inside one text object and OpenType feature controls are not yet supported.

For text field blocks (`^FB` and `^TB`), choose whether canvas resizing changes the **Frame**, **Text**, or **both**. The Properties panel also reports the selected object or selection's model-space bounds in the current unit; text bounds based on fallback measurements are marked approximate. `^TB` reports when estimated wrapped content exceeds its clip height.

Geometry stays type-aware: edit position numerically and change size through each object's native settings, so a text frame, glyph size and barcode module width are not treated as interchangeable dimensions. Multi-selection provides alignment, distribution and tidy-up tools. Set a label's **Safe area** inset to show a margin guide; align-to-label and tidy-up use it, and preflight marks objects outside the label.

### Pages

**File → Add page** creates another page. The page controls below the canvas switch and remove pages. All pages share one size. Export and import treat each page as a separate label.

### Batch printing

**File → Import CSV data** (web) or **File → Connect data** (desktop) loads a CSV. Assign a column to each variable in the mapping dialog. **File → Export batch ZPL** writes one label per row and names the row count. **File → Output** sends the same rows to the printer, and the dialog names the labels it will produce.

The batch stores the page as a format on the printer and recalls it per row. A page that names a stored format keeps that name when the name itself is at most 8 characters. Longer names fall back to `R:LBL.ZPL`.

Objects and groups expose a **Scripts** section for template-level, row-aware behavior. Scripts are declarative JSON rules, not executable JavaScript: bounded expressions can read dataset fields, variables, object/group state, label dimensions, and row/page indexes, then update permitted object properties such as content, position, size, visibility, and export inclusion. Group rules can target descendants, so one rule can control multiple objects. String operators support transformations such as phrase removal, conditional truncation with an ellipsis, and dynamic formatting or font sizing. Scripts run in the canvas and rendered previews and in batch generation; scripted batches expand to concrete labels so each row gets its own resolved object tree. Saved design files preserve scripts; raw ZPL cannot represent these app-side rules. The sandbox has no JavaScript runtime, network, filesystem, clock, or printer access.

**Connect data** also reads Excel worksheets (`.xlsx`, `.xls`, `.xlsm`, `.ods`) in the web and desktop apps. Choose a worksheet and whether its first row contains headers. Values use spreadsheet-formatted text; ODS date values use ISO text because date-style formats are not consistently preserved by the parser. Formula cells use their last saved result and are not recalculated. Imports are limited to 100,000 data rows, 100 MB per file and 256 MB uncompressed. **File → Settings… → App → Database connection** loads rows from a read-only SQLite, PostgreSQL or MySQL database, with the password in the OS keychain. The design saves the assignments and the connection.

### Printer settings

**File → Settings… → Per Label** configures media, print quality, output and RFID. The **Setup Script** covers clock, encoding, fonts, printer identity, maintenance, sensors and interfaces.

- The **Objects** group selects the fonts and graphics the **Setup Script** uploads.
- It lists cached images and deletes the unused ones.
- On desktop it reads what the printer holds, so every row says where its file stands. A bar shows how full each drive is. Show a stored graphic or let the printer draw a font sample. Delete objects on the printer.
- Saved designs and label exports exclude **Setup Script** values such as printer name and locale.
- **Clear** resets the **Setup Script** values and keeps the uploads.

The **App → Printer** tab sets how labels are sent and to which printer. On desktop, **Adopt from printer** reads the printer's own settings and asks which of the differing values to adopt. **File → Output** opens with that method selected. The **App → Preview** tab selects the renderer: the connected printer (desktop), Labelary, or **Built-in**. It takes a premium Labelary endpoint and API key. The key is stored in the OS keychain on desktop and in browser storage on the web.

### MCP server

On desktop, **File → Settings… → App → MCP** starts a local MCP server, so an AI assistant can read and edit the open label.

### Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl/⌘+Z` / `Ctrl/⌘+Shift+Z` | Undo / Redo |
| `Ctrl/⌘+A` | Select all |
| `Ctrl/⌘+C` / `Ctrl/⌘+V` | Copy / Paste |
| `Ctrl/⌘+D` | Duplicate selection |
| `Ctrl/⌘+G` / `Ctrl/⌘+Shift+G` | Group / Ungroup selection |
| `Ctrl/⌘+L` / `Ctrl/⌘+Shift+L` | Lock / Unlock selection |
| `Del` / `Backspace` | Delete selection |
| Arrow keys | Move by the snap step, 1 dot with snap off |
| `Shift`+Arrow | Move by 10 mm |
| `G` | Toggle grid |
| `S` | Toggle snap |
| `R` | Rotate the view by 90° |
| `Page Up` / `Page Down` | Previous / Next page |
| `Alt/⌥`+click | Cycle selection through stacked objects |
| Scroll, middle mouse or `Space`+drag | Pan canvas |
| `Ctrl/⌘`+Scroll | Zoom |
| `↑` / `↓` in the command list | Move through the list |
| `Enter` in the command list | Insert the highlighted command |
| `Esc` in the command list or the ZPL reference | Follow the cursor again |

## Coverage

<!-- coverage:start (generated from the command catalog by scripts/gen-coverage.mjs; run `pnpm coverage:gen`) -->
132 of the 225 ZPL II commands are modelled in the browser; desktop covers 9 more with a connected printer. 2 more are planned for both builds. 60 need a connected printer and are planned for desktop. See per-command coverage: [docs/zpl-coverage.md](docs/zpl-coverage.md).

| Area | Modelled |
|---|---|
| Layout & flow | 15 / 15 |
| Templates & variables | 3 / 3 |
| Barcodes | 29 / 29 |
| Fields | 16 / 17 |
| Serialisation | 2 / 2 |
| Encoding & language | 3 / 3 |
| Clock & time | 4 / 4 |
| Identity & access | 2 / 2 |
| Graphics | 10 / 14 |
| Media & feed | 9 / 9 |
| Text & fonts | 14 / 15 |
| Print quality | 10 / 18 |
| Configuration & persistence | 4 / 5 |
| Hardware / Host comm / RFID / Network | 11 / 89 |
<!-- coverage:end -->

## Limitations

- The GS1 builders skip the multi-part identifiers GDTI (253), GCN (255), GRAI (8003) and ITIP (8006), as barcode data and as Digital Link keys.

## Self-hosting

Extract the web release zip and serve its contents from your web server's root, not a subdirectory, or run the container:

```sh
docker run -p 8080:8080 ghcr.io/u8array/zplab:latest
```

Then open `http://localhost:8080`. The image is published with each release from v0.7.0. To build it yourself:

```sh
docker build -t zplab .
```

- The container serves static files only. Printing and previews run in the browser. Server-side features are planned but not scheduled.
- Outbound calls go to `api.labelary.com` for previews and to the printer or Zebra Browser Print agent a user configures.
- `VITE_THIRD_PARTY_LABELARY=false` switches Labelary previews off for every user of that build. `VITE_LABELARY_API_URL` only sets the default endpoint, which a user can still change in Settings.
- Both are read at build time. Rebuild the image to change them, see the [build options](docs/development.md#build-options).
- A premium Labelary key entered in the web app is stored in that browser.

## Development

```sh
pnpm install
pnpm dev
pnpm build   # output goes to dist/
```

Requires Node.js ≥ 24 and pnpm. The desktop app prints over raw TCP or the system spooler, and over USB on Linux and macOS. Stack, architecture and build options: [docs/development.md](docs/development.md).

## Contributing

Issues and pull requests are welcome. If a ZPL file imports incorrectly, attach it to the issue and describe the expected result.

## License

MIT, see [LICENSE](LICENSE). The app sends no data to the developer, see [PRIVACY.md](PRIVACY.md).



# Project audit: general-purpose potential

## Summary

ZPLab is a mature, cross-platform label-design application built around a visual canvas and ZPL generation. It runs as:

- A React web application.
- A Tauri desktop application for Windows, macOS, and Linux.
- A standalone MCP server for AI-assisted label creation.
- A Docker-hosted static web build.

The implementation is separated into:

- **Core domain engine:** ZPL parsing/generation, barcode validation, geometry, import/export, and design models in `packages/core/`.
- **React UI:** Canvas, properties, printer settings, datasets, and output dialogs in `src/`.
- **Desktop services:** Printing, USB, databases, credentials, preview, fonts, updates, and MCP integration in `src-tauri/src/`.
- **Automation:** MCP tools for creating, validating, modifying, importing, exporting, and editing labels in `packages/mcp-server/src/tools.ts`.

## Current functionalities

### Label design

- Multi-page Konva canvas.
- Text, shapes, images, symbols, and many barcode symbologies.
- Alignment, grouping, locking, layers, snapping, rotation, guides, undo/redo, and keyboard shortcuts.
- GS1 and Digital Link builders.

### ZPL and compatibility

- Editable ZPL source with syntax highlighting and command reference.
- Lossless reuse of unchanged imported ZPL where possible.
- Import preservation for unsupported commands and source fields.
- Page and object preflight validation.
- Coverage is tracked for 225 ZPL II commands:
  - 132 modelled in the browser.
  - Additional desktop printer-dependent capabilities.
  - Several commands remain planned or unsupported.
- Full command coverage is documented in [docs/zpl-coverage.md](docs/zpl-coverage.md).

### Data and batching

- CSV, Excel, SQLite, PostgreSQL, and MySQL sources.
- Variable-to-column mappings.
- One label per dataset row.
- Batch ZPL, PDF, and printer output.
- Database passwords stored through the operating-system keychain.
- Read-only database access and result-size limits.

### Printing and export

- Zebra TCP printing.
- Browser, system-spooler, USB, and “other printer” output.
- PDF and PNG export.
- Built-in, connected-printer, and Labelary preview/rendering.
- Printer setup scripts and stored-font/graphic management.

### Desktop and automation

- Native file dialogs and menus.
- Printer discovery and state checks.
- Updater support.
- Local MCP server with loopback protection and bearer authentication.
- In-app MCP editing with one undo step.
- 31 interface locales.

## Strengths

- Strong separation between UI and domain logic.
- Extensive automated coverage: 373 test files, 6,120 passing tests, and 1 skipped test.
- Production build passes successfully.
- Carefully handled design migrations and persistent state compatibility.
- Security-conscious native file grants and database credentials.
- Intentional MCP boundaries and bounded geometry/import payloads.
- Rich ZPL import guarantees and source-preservation model.
- Licensing and ZPL coverage checks are integrated into CI.

The CI gate also performs linting, frontend tests, build validation, Playwright tests, license checks, and Rust dependency advisories in [gates.yml](.github/workflows/gates.yml).

## Observed limitations

- The product is specialized for ZPL and Zebra-compatible ecosystems.
- Browser and Docker builds cannot access desktop-only USB, native spooler, database, and credential features.
- Docker currently serves static files only; server-side printer operations are not implemented.
- Some ZPL commands remain planned or require a connected printer.
- A few GS1 identifiers are explicitly unsupported.
- The web build is large: the production build reports a roughly 3.5 MB main JavaScript chunk.
- Printer management and setup operations are deep for Zebra devices but not designed as vendor-neutral abstractions.

## Recommended general-purpose modifications

### Priority 1: Product generalization

- Add a printer/backend interface rather than leaving ZPL calls spread across the application.
- Add generic EPL/CPCL or another label format through a format adapter.
- Introduce label-format-neutral document objects while retaining ZPL as one renderer/exporter.
- Replace printer-specific assumptions in setup, media, and storage profiles with configurable capabilities.

### Priority 2: Template and workflow support

- Add reusable template libraries and organization categories.
- Add template variables, required fields, and validation presets.
- Add document and print-job history.
- Add recent files and configurable autosave/recovery.
- Add import/export presets for common industries.

### Priority 3: Data connectivity

- Add REST/API and OData-style JSON sources.
- Add live refresh, scheduled refresh, and source status.
- Add data preview, filtering, sorting, joins, and derived variables.
- Extend batching with pagination and export cancellation/resume.
- Add secrets and connection profiles that are independent of a particular design.

### Priority 4: Printing operations

- Add print queues, job status, retries, and duplicate/split detection.
- Add printer discovery profiles by vendor and transport.
- Add calibration and test-label presets.
- Improve batch preflight before the first physical label is printed.
- Introduce explicit renderer/printer capability negotiation.

### Priority 5: MCP and automation

- Add scoped MCP permissions rather than exposing the complete hosted tool surface.
- Add read-only and print-disabled automation modes.
- Add project/resource tools for templates and printer profiles.
- Add MCP prompt and tool examples for common workflows.
- Expose structured print and export jobs with job IDs.

### Priority 6: User experience

- Audit keyboard navigation and screen-reader support.
- Improve mobile/tablet editing while preserving the desktop canvas as the primary workflow.
- Split the 3.5 MB frontend bundle with route and feature lazy-loading.
- Make the settings structure and cross-platform differences clearer.
- Add guided workflows for first-time printing and file recovery.

### Priority 7: Deployment and administration

- Add server-side Docker deployments for rendering and print-agent services.
- Add central printer, template, and data-source profiles.
- Add enterprise authentication and role-based access.
- Improve signed and verified desktop packages.
- Consider an optional cloud project service for sync and collaboration.

## Suggested roadmap

1. Stabilize the ZPL core and define format-neutral document interfaces.
2. Add printer-format plugin adapters.
3. Add a template library and job-history system.
4. Add REST/API data sources and live refresh.
5. Split and optimize the web bundle.
6. Introduce server-side Docker printer/rendering features.
7. Add enterprise profiles, collaboration, and permissions.
