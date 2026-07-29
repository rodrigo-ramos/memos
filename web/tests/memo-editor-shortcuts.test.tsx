import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Editor from "@/components/MemoEditor/Editor";

vi.mock("@/components/MemoEditor/Editor/TagSuggestions", () => ({
  default: () => null,
}));

vi.mock("@/components/MemoEditor/Editor/SlashCommands", () => ({
  default: () => null,
}));

function renderEditor(initialContent: string) {
  render(<Editor className="" initialContent={initialContent} placeholder="memo" onContentChange={vi.fn()} onPaste={vi.fn()} />);

  return screen.getByPlaceholderText("memo") as HTMLTextAreaElement;
}

describe("memo editor formatting shortcuts", () => {
  it("wraps the selection in bold", () => {
    const textarea = renderEditor("read the docs");
    textarea.setSelectionRange(9, 13);

    fireEvent.keyDown(textarea, { key: "b", metaKey: true });

    expect(textarea).toHaveValue("read the **docs**");
    expect(textarea.selectionStart).toBe(11);
    expect(textarea.selectionEnd).toBe(15);
  });

  it("removes bold when the selection is already bold", () => {
    const textarea = renderEditor("read the **docs**");
    textarea.setSelectionRange(11, 15);

    fireEvent.keyDown(textarea, { key: "b", metaKey: true });

    expect(textarea).toHaveValue("read the docs");
    expect(textarea.selectionStart).toBe(9);
    expect(textarea.selectionEnd).toBe(13);
  });

  it("removes bold when the delimiters are inside the selection", () => {
    const textarea = renderEditor("read the **docs**");
    textarea.setSelectionRange(9, 17);

    fireEvent.keyDown(textarea, { key: "b", metaKey: true });

    expect(textarea).toHaveValue("read the docs");
  });

  it("applies italic to the word under the cursor when nothing is selected", () => {
    const textarea = renderEditor("read the docs");
    textarea.setSelectionRange(11, 11);

    fireEvent.keyDown(textarea, { key: "i", metaKey: true });

    expect(textarea).toHaveValue("read the *docs*");
    expect(textarea.selectionStart).toBe(10);
    expect(textarea.selectionEnd).toBe(14);
  });

  it("keeps bold when adding italic on top of it", () => {
    const textarea = renderEditor("read the **docs**");
    textarea.setSelectionRange(11, 15);

    fireEvent.keyDown(textarea, { key: "i", metaKey: true });

    expect(textarea).toHaveValue("read the ***docs***");
  });

  it("removes italic without breaking the surrounding bold", () => {
    const textarea = renderEditor("read the ***docs***");
    textarea.setSelectionRange(12, 16);

    fireEvent.keyDown(textarea, { key: "i", metaKey: true });

    expect(textarea).toHaveValue("read the **docs**");
  });

  it("toggles underline", () => {
    const textarea = renderEditor("read the docs");
    textarea.setSelectionRange(9, 13);

    fireEvent.keyDown(textarea, { key: "u", metaKey: true });
    expect(textarea).toHaveValue("read the <u>docs</u>");

    fireEvent.keyDown(textarea, { key: "u", metaKey: true });
    expect(textarea).toHaveValue("read the docs");
  });

  it("wraps the selection in inline code", () => {
    const textarea = renderEditor("read the docs");
    textarea.setSelectionRange(9, 13);

    fireEvent.keyDown(textarea, { key: "e", metaKey: true });

    expect(textarea).toHaveValue("read the `docs`");
  });

  it("wraps the selection in strikethrough", () => {
    const textarea = renderEditor("read the docs");
    textarea.setSelectionRange(9, 13);

    fireEvent.keyDown(textarea, { key: "X", metaKey: true, shiftKey: true });

    expect(textarea).toHaveValue("read the ~~docs~~");
  });

  it("ignores shortcuts without the meta or control modifier", () => {
    const textarea = renderEditor("read the docs");
    textarea.setSelectionRange(9, 13);

    fireEvent.keyDown(textarea, { key: "b" });
    fireEvent.keyDown(textarea, { key: "x", metaKey: true });
    fireEvent.keyDown(textarea, { key: "b", metaKey: true, altKey: true });

    expect(textarea).toHaveValue("read the docs");
  });

  it("turns the selection into a markdown link", () => {
    const textarea = renderEditor("read the docs");
    textarea.setSelectionRange(9, 13);

    fireEvent.keyDown(textarea, { key: "k", metaKey: true });

    expect(textarea).toHaveValue("read the [docs](url)");
  });
});
