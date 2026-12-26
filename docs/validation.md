# Validation notes

The recovered generator and Studio rendered matching drawing elements for one generated identifier across all four geometries. Metadata differs by origin and generation time.

Automated checks cover web/CLI TypeScript, index mapping for four geometries, ten synthetic Phyllotaxis PNG round trips, URL validation, duplicate submissions, SVG output, debug-route isolation, 404s and redirect persistence after process restart. The browser review also exercised transparent SVG, white SVG, HTML downloads and local Save/restore.

## Remaining work

- The independent strict core check reports 189 diagnostics at this baseline. Most concern possibly undefined indexed reads in alignment code. Inspect alignment, sample tags and Rose center calculations before shipping a decoder. The main CI type check covers the app and CLI with their own compiler settings.
- The historical e2e_id_roundtrip and render_styles_gallery scripts reference an absent render_svg_v1_styled module. Use npm run geometry for the current formats. The CLI generates legacy ring test output only.
- Camera capture, real print tests, other geometry decoders, browser interoperability and load testing remain open. Never infer camera compatibility from SVG generation alone.
- Existing JSON, SQLite and PostgreSQL records are excluded. Inventory and reconcile legacy IDs and URLs on a private staging copy before advertising compatibility. Do not overwrite duplicate destinations or repoint existing IDs.
- SQLite is suitable for this single-host evaluation. Plan a shared database if scaling to multiple hosts. There is no automated link moderation, remote account sync or self-service deletion.
