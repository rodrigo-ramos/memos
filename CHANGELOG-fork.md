# Fork changelog

Changes carried by this fork on top of upstream [`usememos/memos`](https://github.com/usememos/memos).
`CHANGELOG.md` is upstream's release-please output and is left untouched, so this file is the
only place where fork-specific changes are listed.

## On `main` (upstream 0.30.0+) — 2026-07-29

### Editor: formatting shortcuts

0.30.0 rebuilt the editor on CodeMirror and ships the formatting toggles (`Editor/formatting.ts`)
plus a toolbar to run them, but no keyboard shortcuts. These bind the platform's text-editing
conventions to those same toggles, so button and shortcut cannot drift.

| Shortcut (macOS / other) | Result |
| --- | --- |
| `⌘B` / `Ctrl+B` | `**bold**` |
| `⌘I` / `Ctrl+I` | `*italic*` |
| `⌘U` / `Ctrl+U` | `<u>underline</u>` |
| `⌘E` / `Ctrl+E` | `` `inline code` `` |
| `⇧⌘X` / `Ctrl+Shift+X` | `~~strikethrough~~` |
| `⌘K` / `Ctrl+K` | `[text](url)` |

How they behave:

- **Toggle.** Pressing the same shortcut again removes the markers — the mark toggles walk the
  syntax tree, so this works from a cursor inside the mark, from a selection of its content, or
  from a selection that includes the delimiters. `⌘I` inside bold gives `***text***` instead of
  breaking the bold markers.
- **No selection.** The marks insert an empty delimiter pair and leave the cursor inside it, which
  is what the toolbar buttons already do.
- **Links.** `⌘K` inserts `[selection]()` with an empty target (again matching the toolbar button);
  inside an existing link it unwraps it back to its label.
- **Undo.** Every edit is a normal CodeMirror dispatch, so it is one `⌘Z` step.
- Bound ahead of `defaultKeymap` so these win, and declared with `Mod-` rather than `Meta-`+`Ctrl-`
  so macOS keeps its emacs-style `Ctrl-B`/`Ctrl-E` cursor movement.

Underline is the one inline style that is not a catalog verb (no toolbar button, no active state):
markdown has no underline, so it writes the raw `<u>` tag, matched as text since the syntax tree has
no wrapper node for it. Rendering it needs `u` in `SANITIZE_SCHEMA`
(`web/src/components/MemoContent/constants.ts`) — the GitHub sanitize schema upstream extends strips
the tag, which would render `⌘U` as plain text. The tag takes no attributes, so allowing it adds no
XSS surface (covered in `web/tests/memo-content-security.test.tsx`).

### Link previews: YouTube titles and URLs surrounded by text

- Link metadata is fetched with a browser `User-Agent`, and YouTube titles fall back to the oEmbed
  endpoint, since YouTube does not serve OpenGraph tags to non-browser clients.
- The preview card also renders for bare URLs that appear alongside other text in a paragraph
  (appended below it), not only for URL-only paragraphs. Labelled links and repeats are skipped, and
  the cards stay behind the same `useNearViewport` gate and link-preview setting as the existing one.

Nothing to enable: both apply to memos as they are rendered.

### Tests

`web/tests/editor-keys.test.ts`, `web/tests/memo-content-paragraph.test.tsx`,
`web/tests/memo-content-security.test.tsx` and `internal/httpgetter/html_meta_test.go`
(`pnpm test` from `web/`, `go test ./internal/httpgetter/`). Note that
`web/tests/filtered-memo-stats.test.ts` fails on upstream `main` as well — it is unrelated to this
fork.

## Branch `custom/0.29.1` — 2026-07-29

Same four changes on top of upstream tag `v0.29.1`, which is what runs in production (Mictlan,
image `memos-custom:0.29.1-linkpreview-shortcuts`). That release predates the CodeMirror rewrite, so
the editor work there is a different implementation: it wires up the unused `Editor/shortcuts.ts`
helper of the `textarea` editor and rewrites its toggle (asterisk-run counting, formatting applies to
the word under the cursor when nothing is selected, `document.execCommand` to keep the native undo
history). `⌘K` there preselects a `url` placeholder.

Building either branch:

```bash
git clone -b <branch> https://github.com/rodrigo-ramos/memos.git
cd memos
docker build -f scripts/Dockerfile -t memos-custom:<tag> .
```
