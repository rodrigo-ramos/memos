import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { describe, expect, it } from "vitest";
import { getBareLinkHrefs, getSingleLinkHref } from "@/components/MemoContent/markdown/Paragraph";

const collectSingleLinkHrefs = (content: string): Array<string | undefined> => {
  const hrefs: Array<string | undefined> = [];

  renderToStaticMarkup(
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children, node }) => {
          hrefs.push(getSingleLinkHref(node));
          return <p>{children}</p>;
        },
      }}
    >
      {content}
    </ReactMarkdown>,
  );

  return hrefs;
};

const collectBareLinkHrefs = (content: string): string[][] => {
  const hrefs: string[][] = [];

  renderToStaticMarkup(
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children, node }) => {
          hrefs.push(getBareLinkHrefs(node));
          return <p>{children}</p>;
        },
      }}
    >
      {content}
    </ReactMarkdown>,
  );

  return hrefs;
};

describe("memo content paragraph links", () => {
  it("treats only bare single-link paragraphs as single link hrefs", () => {
    expect(collectSingleLinkHrefs("https://www.bilibili.com/\n\n[bilibili](https://www.bilibili.com/)")).toEqual([
      "https://www.bilibili.com/",
      undefined,
    ]);
  });

  it("collects bare URLs from paragraphs that also carry text", () => {
    expect(collectBareLinkHrefs("watch this https://www.bilibili.com/ tonight")).toEqual([["https://www.bilibili.com/"]]);
  });

  it("ignores labelled links and repeats", () => {
    expect(collectBareLinkHrefs("see [bilibili](https://www.bilibili.com/)")).toEqual([[]]);
    expect(collectBareLinkHrefs("https://a.example/ and https://a.example/ again")).toEqual([["https://a.example/"]]);
  });

  it("collects every distinct bare URL in the paragraph", () => {
    expect(collectBareLinkHrefs("both https://a.example/ and https://b.example/ here")).toEqual([
      ["https://a.example/", "https://b.example/"],
    ]);
  });
});
