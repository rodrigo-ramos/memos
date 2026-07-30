import type { Element } from "hast";
import { useLinkPreviewEnabled } from "@/contexts/ViewContext";
import { useNearViewport } from "@/hooks/useNearViewport";
import { markdownStyles } from "@/lib/markdownStyles";
import { cn } from "@/lib/utils";
import LinkMetadataCard from "../LinkMetadataCard";
import { useMarkdownRenderContext } from "../MarkdownRenderContext";
import type { ReactMarkdownProps } from "./types";

interface ParagraphProps extends React.HTMLAttributes<HTMLParagraphElement>, ReactMarkdownProps {
  children: React.ReactNode;
}

interface DeferredLinkPreviewProps extends React.HTMLAttributes<HTMLParagraphElement> {
  children: React.ReactNode;
  href: string;
}

interface DeferredBareLinkPreviewsProps extends React.HTMLAttributes<HTMLParagraphElement> {
  children: React.ReactNode;
  hrefs: string[];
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

/**
 * Bare URLs in a paragraph that also carries other content — the case
 * getSingleLinkHref rejects. Their cards are appended below the paragraph
 * instead of replacing it, so a URL written next to a note still previews.
 */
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
    const meaningfulLinkChildren = child.children.filter((linkChild) => {
      return !(linkChild.type === "text" && linkChild.value.trim() === "");
    });
    if (meaningfulLinkChildren.length !== 1) {
      continue;
    }
    const onlyLinkChild = meaningfulLinkChildren[0];
    // Only autolinked URLs (label === href) preview; a labelled link stays plain.
    if (onlyLinkChild.type === "text" && onlyLinkChild.value === href && !hrefs.includes(href)) {
      hrefs.push(href);
    }
  }
  return hrefs;
}

const DeferredLinkPreview = ({ children, className, href, ...props }: DeferredLinkPreviewProps) => {
  const { ref: viewportRef, isNearViewport } = useNearViewport<HTMLParagraphElement>();
  const fallback = (
    <p ref={viewportRef} className={cn(markdownStyles.paragraph, className)} {...props}>
      {children}
    </p>
  );

  return <LinkMetadataCard url={href} fallback={fallback} enabled={isNearViewport} />;
};

const DeferredBareLinkPreviews = ({ children, className, hrefs, ...props }: DeferredBareLinkPreviewsProps) => {
  const { ref: viewportRef, isNearViewport } = useNearViewport<HTMLParagraphElement>();

  return (
    <>
      <p ref={viewportRef} className={cn(markdownStyles.paragraph, className)} {...props}>
        {children}
      </p>
      {hrefs.map((href) => (
        <LinkMetadataCard key={href} url={href} fallback={null} enabled={isNearViewport} />
      ))}
    </>
  );
};

export const Paragraph = ({ children, className, node, ...props }: ParagraphProps) => {
  const { blockDepth } = useMarkdownRenderContext();
  const linkPreviewEnabled = useLinkPreviewEnabled();
  const previewable = blockDepth === 0 && linkPreviewEnabled;
  const href = previewable ? getSingleLinkHref(node) : undefined;

  if (href) {
    return (
      <DeferredLinkPreview href={href} className={className} {...props}>
        {children}
      </DeferredLinkPreview>
    );
  }

  const bareHrefs = previewable ? getBareLinkHrefs(node) : [];
  if (bareHrefs.length > 0) {
    return (
      <DeferredBareLinkPreviews hrefs={bareHrefs} className={className} {...props}>
        {children}
      </DeferredBareLinkPreviews>
    );
  }

  return (
    <p className={cn(markdownStyles.paragraph, className)} {...props}>
      {children}
    </p>
  );
};
