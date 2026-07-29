import type { EditorRefActions } from "./index";

interface TextStyle {
  key: string;
  shift?: boolean;
  prefix: string;
  suffix: string;
}

// macOS-style formatting shortcuts: ⌘B, ⌘I, ⌘U, ⌘E and ⇧⌘X (plus ⌘K for links).
const TEXT_STYLES: TextStyle[] = [
  { key: "b", prefix: "**", suffix: "**" },
  { key: "i", prefix: "*", suffix: "*" },
  { key: "u", prefix: "<u>", suffix: "</u>" },
  { key: "e", prefix: "`", suffix: "`" },
  { key: "x", shift: true, prefix: "~~", suffix: "~~" },
];

const LINK_KEY = "k";
const URL_PLACEHOLDER = "url";
const URL_REGEX = /^https?:\/\/[^\s]+$/;
const LINK_OFFSET = 3; // Length of "]()"
const WORD_BOUNDARY_REGEX = /[\s,;:!?()[\]{}"']/;

export function handleMarkdownShortcuts(event: React.KeyboardEvent, editor: EditorRefActions): boolean {
  if (!(event.metaKey || event.ctrlKey) || event.altKey) {
    return false;
  }

  const key = event.key.toLowerCase();
  if (key === LINK_KEY && !event.shiftKey) {
    event.preventDefault();
    insertHyperlink(editor);
    return true;
  }

  const style = TEXT_STYLES.find((candidate) => candidate.key === key && (candidate.shift ?? false) === event.shiftKey);
  if (!style) {
    return false;
  }

  event.preventDefault();
  toggleTextStyle(editor, style);
  return true;
}

export function insertHyperlink(editor: EditorRefActions, url?: string): void {
  const cursorPosition = editor.getCursorPosition();
  const selectedContent = editor.getSelectedContent();
  const isUrlSelected = !url && URL_REGEX.test(selectedContent.trim());

  if (isUrlSelected) {
    editor.insertText(`[](${selectedContent})`);
    editor.setCursorPosition(cursorPosition + 1, cursorPosition + 1);
    return;
  }

  const href = url ?? URL_PLACEHOLDER;
  editor.insertText(`[${selectedContent}](${href})`);

  if (href === URL_PLACEHOLDER) {
    const urlStart = cursorPosition + selectedContent.length + LINK_OFFSET;
    editor.setCursorPosition(urlStart, urlStart + href.length);
  }
}

function toggleTextStyle(editor: EditorRefActions, style: TextStyle): void {
  const textarea = editor.getEditor();
  if (!textarea) {
    return;
  }

  const value = textarea.value;
  const hasSelection = textarea.selectionStart !== textarea.selectionEnd;
  const selection: [number, number] = hasSelection
    ? [textarea.selectionStart, textarea.selectionEnd]
    : expandToWord(value, textarea.selectionStart);
  // Keep delimiters out of the range so both "**[text]**" and "[**text**]" toggle off.
  const [start, end] = excludeDelimiters(value, selection, style);
  const content = value.slice(start, end);

  const wrapping = getWrappingWidth(value, start, end, style);
  if (wrapping) {
    const unwrappedStart = start - wrapping.before;
    replaceRange(editor, textarea, [unwrappedStart, end + wrapping.after], content, [unwrappedStart, unwrappedStart + content.length]);
    return;
  }

  const wrappedStart = start + style.prefix.length;
  replaceRange(editor, textarea, [start, end], `${style.prefix}${content}${style.suffix}`, [wrappedStart, wrappedStart + content.length]);
}

/** Widths to strip when the range is already wrapped by the style delimiters. */
function getWrappingWidth(value: string, start: number, end: number, style: TextStyle): { before: number; after: number } | undefined {
  if (isAsteriskStyle(style)) {
    // Asterisk runs are ambiguous: "*" is italic, "**" bold, "***" both.
    const level = style.prefix.length;
    const before = countAsterisks(value, start, -1);
    const after = countAsterisks(value, end, 1);
    const isApplied = level === 2 ? before >= 2 && after >= 2 : before % 2 === 1 && after % 2 === 1;
    return isApplied ? { before: level, after: level } : undefined;
  }

  const hasPrefix = start >= style.prefix.length && value.startsWith(style.prefix, start - style.prefix.length);
  const hasSuffix = value.startsWith(style.suffix, end);
  return hasPrefix && hasSuffix ? { before: style.prefix.length, after: style.suffix.length } : undefined;
}

function excludeDelimiters(value: string, [start, end]: [number, number], style: TextStyle): [number, number] {
  if (isAsteriskStyle(style)) {
    while (start < end && value[start] === "*") start++;
    while (end > start && value[end - 1] === "*") end--;
    return [start, end];
  }

  const content = value.slice(start, end);
  const isWrapped =
    content.length >= style.prefix.length + style.suffix.length && content.startsWith(style.prefix) && content.endsWith(style.suffix);
  return isWrapped ? [start + style.prefix.length, end - style.suffix.length] : [start, end];
}

function isAsteriskStyle(style: TextStyle): boolean {
  return style.prefix === "*" || style.prefix === "**";
}

function countAsterisks(value: string, index: number, direction: -1 | 1): number {
  let count = 0;
  let cursor = direction === -1 ? index - 1 : index;
  while (cursor >= 0 && value[cursor] === "*") {
    count++;
    cursor += direction;
  }
  return count;
}

/** Formatting with no selection applies to the word under the cursor. */
function expandToWord(value: string, index: number): [number, number] {
  let start = index;
  let end = index;
  while (start > 0 && !WORD_BOUNDARY_REGEX.test(value[start - 1])) start--;
  while (end < value.length && !WORD_BOUNDARY_REGEX.test(value[end])) end++;
  return [start, end];
}

function replaceRange(
  editor: EditorRefActions,
  textarea: HTMLTextAreaElement,
  [from, to]: [number, number],
  text: string,
  selection: [number, number],
): void {
  textarea.focus();
  textarea.setSelectionRange(from, to);

  // execCommand keeps the native undo history; fall back to a plain rewrite when unavailable.
  const isNativeEditAvailable = typeof document.execCommand === "function";
  const isApplied =
    isNativeEditAvailable && (text === "" ? document.execCommand("delete") : document.execCommand("insertText", false, text));
  if (!isApplied) {
    editor.setContent(textarea.value.slice(0, from) + text + textarea.value.slice(to));
  }

  textarea.setSelectionRange(selection[0], selection[1]);
}

export function hyperlinkHighlightedText(editor: EditorRefActions, url: string): void {
  const selectedContent = editor.getSelectedContent();
  const cursorPosition = editor.getCursorPosition();

  editor.insertText(`[${selectedContent}](${url})`);

  const newPosition = cursorPosition + selectedContent.length + url.length + 4;
  editor.setCursorPosition(newPosition, newPosition);
}

export function getMarkdownLinkForPastedUrl(selectedContent: string, pastedText: string): string | undefined {
  const url = pastedText.trim();

  if (!selectedContent || !URL_REGEX.test(url) || URL_REGEX.test(selectedContent.trim())) {
    return undefined;
  }

  return `[${selectedContent}](${url})`;
}
