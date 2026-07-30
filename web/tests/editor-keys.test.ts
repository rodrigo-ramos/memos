import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MemoMarkdownRenderer } from "@/components/MemoContent/MemoMarkdownRenderer";
import { buildEditorExtensions } from "@/components/MemoEditor/Editor/extensions";

function makeView(doc: string, onSubmit: () => void = () => {}) {
  return new EditorView({
    state: EditorState.create({
      doc,
      extensions: buildEditorExtensions({
        placeholder: "",
        onChange: () => {},
        onFiles: () => {},
        onUpdate: () => {},
        onSubmit,
        getTags: () => [],
      }),
    }),
    parent: document.body,
  });
}

function press(view: EditorView, key: string, opts: KeyboardEventInit = {}) {
  view.contentDOM.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...opts }));
}

/** Place the cursor on the given 1-based line, then press Tab/Shift-Tab. */
function tabOnLine(view: EditorView, lineNumber: number, shiftKey = false) {
  const line = view.state.doc.line(lineNumber);
  view.dispatch({ selection: { anchor: line.to } });
  press(view, "Tab", { shiftKey });
}

describe("editor key bindings", () => {
  it("Cmd+Enter submits without inserting a blank line", () => {
    let submitted = 0;
    const view = makeView("hello", () => {
      submitted += 1;
    });
    view.dispatch({ selection: { anchor: 5 } });
    press(view, "Enter", { metaKey: true });
    // The save shortcut must outrank defaultKeymap's Mod-Enter (insertBlankLine).
    expect(submitted).toBe(1);
    expect(view.state.doc.toString()).toBe("hello");
    view.destroy();
  });

  it("Ctrl+Enter also submits without editing the document", () => {
    let submitted = 0;
    const view = makeView("hello", () => {
      submitted += 1;
    });
    press(view, "Enter", { ctrlKey: true });
    expect(submitted).toBe(1);
    expect(view.state.doc.toString()).toBe("hello");
    view.destroy();
  });

  it("plain Enter still inserts a newline", () => {
    const view = makeView("hello");
    view.dispatch({ selection: { anchor: 5 } });
    press(view, "Enter");
    expect(view.state.doc.toString()).toBe("hello\n");
    view.destroy();
  });

  it("Tab indents a non-list line by two spaces", () => {
    const view = makeView("hello");
    view.dispatch({ selection: { anchor: 0 } });
    press(view, "Tab");
    expect(view.state.doc.toString()).toBe("  hello");
    view.destroy();
  });

  it("Escape blurs the editor (keyboard escape hatch)", () => {
    const view = makeView("x");
    view.focus();
    expect(view.hasFocus).toBe(true);
    press(view, "Escape");
    expect(view.hasFocus).toBe(false);
    view.destroy();
  });

  it("Tab nests an ordered item: marker-aligned indent + renumbered to 1", () => {
    const view = makeView("1. a\n2. b");
    tabOnLine(view, 2);
    // 3-space indent (past "1. ") AND renumbered 2 -> 1 so CommonMark nests it.
    expect(view.state.doc.toString()).toBe("1. a\n   1. b");
    view.destroy();
  });

  it("Tab nests a bullet item to two spaces", () => {
    const view = makeView("- a\n- b");
    tabOnLine(view, 2);
    expect(view.state.doc.toString()).toBe("- a\n  - b");
    view.destroy();
  });

  it("Shift-Tab outdents a nested list item back to its parent level", () => {
    const view = makeView("1. a\n   2. b");
    tabOnLine(view, 2, true);
    expect(view.state.doc.toString()).toBe("1. a\n2. b");
    view.destroy();
  });

  it("Tab-nested ordered lists render nested in the display (no flat siblings)", () => {
    const view = makeView("1. a\n2. b\n3. c");
    tabOnLine(view, 2); // nest b under a
    tabOnLine(view, 3); // nest c under a ...
    tabOnLine(view, 3); // ... then under b
    const md = view.state.doc.toString();
    view.destroy();
    // Each nested level renumbers to 1, which is what CommonMark requires to
    // nest an ordered sublist (a 2./3. start can't interrupt the parent line).
    expect(md).toBe("1. a\n   1. b\n      1. c");
    // remark-gfm (the display) now reads this as three nested ordered lists.
    const html = renderToStaticMarkup(
      React.createElement(MemoMarkdownRenderer, { content: md, resolvedMentionUsernames: new Set<string>() }),
    );
    expect((html.match(/<ol/g) ?? []).length).toBe(3);
  });
});

// The formatting shortcuts are bound with CodeMirror's platform-dependent `Mod-`
// (Cmd on macOS, Ctrl elsewhere), and jsdom reports a non-mac platform, so these
// press Ctrl — in the browser on macOS the same bindings answer to Cmd.
describe("editor formatting shortcuts", () => {
  function selectAndPress(doc: string, from: number, to: number, key: string, opts: KeyboardEventInit = {}) {
    const view = makeView(doc);
    view.dispatch({ selection: { anchor: from, head: to } });
    // keyCode is how CodeMirror recovers the unshifted key of a Shift binding;
    // browsers populate it, synthetic jsdom events don't.
    press(view, key, { ctrlKey: true, keyCode: key.toUpperCase().charCodeAt(0), ...opts });
    const result = view.state.doc.toString();
    view.destroy();
    return result;
  }

  it("wraps the selection in each inline mark", () => {
    expect(selectAndPress("hello world", 0, 5, "b")).toBe("**hello** world");
    expect(selectAndPress("hello world", 0, 5, "i")).toBe("*hello* world");
    expect(selectAndPress("hello world", 0, 5, "e")).toBe("`hello` world");
    expect(selectAndPress("hello world", 0, 5, "X", { shiftKey: true })).toBe("~~hello~~ world");
  });

  it("toggles the mark off when the cursor already sits in it", () => {
    expect(selectAndPress("**hello** world", 4, 4, "b")).toBe("hello world");
    expect(selectAndPress("~~hello~~ world", 4, 4, "X", { shiftKey: true })).toBe("hello world");
  });

  it("keeps the bold markers when adding italic on top", () => {
    // The mark toggles reuse the toolbar's tree-based logic, so nesting behaves
    // the same from the keyboard.
    expect(selectAndPress("**hello** world", 2, 7, "i")).toBe("***hello*** world");
  });

  it("wraps the selection in a link", () => {
    expect(selectAndPress("hello world", 0, 5, "k")).toBe("[hello]() world");
  });

  it("unwraps a link back to its label", () => {
    expect(selectAndPress("[hello](https://example.com) world", 3, 3, "k")).toBe("hello world");
  });

  it("toggles an underline tag", () => {
    expect(selectAndPress("hello world", 0, 5, "u")).toBe("<u>hello</u> world");
    expect(selectAndPress("<u>hello</u> world", 3, 8, "u")).toBe("hello world");
    expect(selectAndPress("<u>hello</u> world", 0, 12, "u")).toBe("hello world");
    // Cursor between a freshly inserted empty pair.
    expect(selectAndPress("<u></u>", 3, 3, "u")).toBe("");
  });

  it("leaves plain typing and macOS cursor bindings alone", () => {
    expect(selectAndPress("hello world", 0, 5, "b", { ctrlKey: false })).toBe("hello world");
    // Ctrl-x is cut, not strikethrough: only Shift adds the mark.
    expect(selectAndPress("hello world", 0, 5, "x")).toBe("hello world");
  });
});
