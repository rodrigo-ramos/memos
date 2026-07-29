# Fork changelog

Changes carried by this fork on top of upstream [`usememos/memos`](https://github.com/usememos/memos).
`CHANGELOG.md` is upstream's release-please output and is left untouched, so this file is the
only place where fork-specific changes are listed.

## `custom/0.29.1` — 2026-07-29

Branch based on upstream tag `v0.29.1`.

### Editor: macOS-style formatting shortcuts

`Editor/shortcuts.ts` already existed upstream but was dead code: it was never wired to the
textarea, and its toggle only matched when the delimiters themselves were part of the selection.
It is now wired through `onKeyDown` and rewritten.

| Shortcut (macOS / other) | Result |
| --- | --- |
| `⌘B` / `Ctrl+B` | `**bold**` |
| `⌘I` / `Ctrl+I` | `*italic*` |
| `⌘U` / `Ctrl+U` | `<u>underline</u>` |
| `⌘E` / `Ctrl+E` | `` `inline code` `` |
| `⇧⌘X` / `Ctrl+Shift+X` | `~~strikethrough~~` |
| `⌘K` / `Ctrl+K` | `[text](url)` |

How they behave:

- **Toggle.** Pressing the same shortcut again removes the markers, whether they sit inside the
  selection (`[**text**]`) or around it (`**[text]**`).
- **No selection.** Formatting applies to the word under the cursor; on whitespace it inserts the
  markers and leaves the cursor between them.
- **Nesting.** Asterisk runs are counted instead of matched literally, so `⌘I` on bold text yields
  `***text***` rather than downgrading the bold markers, and `⌘I` on `***text***` leaves `**text**`.
- **Links.** `⌘K` wraps the selection and preselects the `url` placeholder; when the selection is
  already a URL it becomes `[](url)` with the cursor in the label.
- **Undo.** Edits go through `document.execCommand("insertText")`, so `⌘Z` still walks back through
  them one step at a time.

Underline needs `u` in `SANITIZE_SCHEMA` (`web/src/components/MemoContent/constants.ts`): the
GitHub sanitize schema that upstream extends strips the tag, which would render `⌘U` as plain text.

Covered by `web/tests/memo-editor-shortcuts.test.tsx` (`pnpm test` from `web/`). Note that
`web/tests/filtered-memo-stats.test.ts` fails on upstream `v0.29.1` as well — it is unrelated to
this fork.

### Link previews: YouTube titles and URLs surrounded by text

- Link metadata is fetched with a browser `User-Agent`, and YouTube titles fall back to the oEmbed
  endpoint, since YouTube does not serve OpenGraph tags to non-browser clients.
- The preview card also renders for bare URLs that appear alongside other text in a paragraph
  (added below the paragraph), not only for URL-only paragraphs.

Nothing to enable: both apply to memos as they are rendered.

### Building this branch

```bash
git clone -b custom/0.29.1 https://github.com/rodrigo-ramos/memos.git
cd memos
docker build -f scripts/Dockerfile -t memos-custom:0.29.1-linkpreview-shortcuts .
```

### Rebasing onto a newer upstream tag

```bash
git remote add upstream https://github.com/usememos/memos.git
git fetch upstream --tags
git switch -c custom/<new-tag> <new-tag>
git cherry-pick 0ec28cac 07372660   # link previews, editor shortcuts
```
