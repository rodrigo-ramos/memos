import type { Element } from "hast";
import { cn } from "@/lib/utils";
import LinkMetadataCard from "../LinkMetadataCard";
import { useMarkdownRenderContext } from "../MarkdownRenderContext";
import type { ReactMarkdownProps } from "./types";

interface ParagraphProps extends React.HTMLAttributes<HTMLParagraphElement>, ReactMarkdownProps {
  children: React.ReactNode;
}

export function getSingleLinkHref(node?: Element): string | undefined {
  if (!node || node.tagName !== "p") {
    return undefined;
  }

  const meaningfulChildren = node.children.filter((child) => {
    return !(child.type === "text" && child.value.trim() === "");
  });

  if (meaningfulChildren.length !== 1) {
    return undefined;
  }

  const onlyChild = meaningfulChildren[0];
  if (onlyChild.type !== "element" || onlyChild.tagName !== "a") {
    return undefined;
  }

  const href = onlyChild.properties?.href;
  if (typeof href !== "string") {
    return undefined;
  }

  const meaningfulLinkChildren = onlyChild.children.filter((child) => {
    return !(child.type === "text" && child.value.trim() === "");
  });

  if (meaningfulLinkChildren.length !== 1) {
    return undefined;
  }

  const onlyLinkChild = meaningfulLinkChildren[0];
  return onlyLinkChild.type === "text" && onlyLinkChild.value === href ? href : undefined;
}

export function getBareLinkHrefs(node?: Element): string[] {
  if (!node || node.tagName !== "p") {
    return [];
  }

  const hrefs: string[] = [];
  for (const child of node.children) {
    if (child.type !== "element" || child.tagName !== "a") {
      continue;
    }
    const href = child.properties?.href;
    if (typeof href !== "string") {
      continue;
    }
    const meaningfulLinkChildren = child.children.filter((c) => {
      return !(c.type === "text" && c.value.trim() === "");
    });
    if (meaningfulLinkChildren.length !== 1) {
      continue;
    }
    const onlyLinkChild = meaningfulLinkChildren[0];
    if (onlyLinkChild.type === "text" && onlyLinkChild.value === href && !hrefs.includes(href)) {
      hrefs.push(href);
    }
  }
  return hrefs;
}

export const Paragraph = ({ children, className, node, ...props }: ParagraphProps) => {
  const { blockDepth } = useMarkdownRenderContext();
  const href = blockDepth === 0 ? getSingleLinkHref(node) : undefined;
  const paragraph = (
    <p className={cn("my-0 mb-2 leading-6", className)} {...props}>
      {children}
    </p>
  );

  if (href) {
    return <LinkMetadataCard url={href} fallback={paragraph} />;
  }

  const bareHrefs = blockDepth === 0 ? getBareLinkHrefs(node) : [];
  if (bareHrefs.length > 0) {
    return (
      <>
        {paragraph}
        {bareHrefs.map((bareHref) => (
          <LinkMetadataCard key={bareHref} url={bareHref} fallback={null} />
        ))}
      </>
    );
  }

  return paragraph;
};
