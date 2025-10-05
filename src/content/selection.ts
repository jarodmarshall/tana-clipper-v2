import TurndownService from "turndown";
import type {
  ClipRequestPayload,
  PageMetadata,
  SelectionAsset,
  SelectionPayload,
} from "../shared/types";

const AUTHOR_META_CANDIDATES = [
  { attr: "name", value: "author" },
  { attr: "property", value: "article:author" },
  { attr: "name", value: "article:author" },
  { attr: "name", value: "og:author" },
  { attr: "name", value: "byl" },
  { attr: "itemprop", value: "author" },
  { attr: "name", value: "dc.creator" },
];

const DATE_META_CANDIDATES = [
  { attr: "property", value: "article:published_time" },
  { attr: "name", value: "article:published_time" },
  { attr: "name", value: "date" },
  { attr: "itemprop", value: "datePublished" },
  { attr: "property", value: "og:published_time" },
  { attr: "property", value: "article:modified_time" },
  { attr: "name", value: "pubdate" },
  { attr: "name", value: "sailthru.date" },
];

const IMAGE_META_CANDIDATES = [
  { attr: "property", value: "og:image" },
  { attr: "property", value: "og:image:url" },
  { attr: "name", value: "og:image" },
  { attr: "property", value: "og:image:secure_url" },
  { attr: "name", value: "twitter:image" },
  { attr: "property", value: "twitter:image" },
  { attr: "name", value: "twitter:image:src" },
  { attr: "property", value: "twitter:image:src" },
];

const MAX_CONTENT_LENGTH = 8000;
const PRIMARY_CONTENT_SELECTORS = [
  "article",
  "main",
  "[role='main']",
  "[itemprop='articleBody']",
  ".article-body",
  ".article-content",
  ".post-content",
  ".entry-content",
  "#main",
  "#content",
  ".main-content",
];

const turndownService = new TurndownService({
  headingStyle: "atx",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  hr: "---",
});

turndownService.addRule("absoluteLinks", {
  filter: ["a", "img"],
  replacement(content, node) {
    if (node.nodeName === "A") {
      const anchor = node as HTMLAnchorElement;
      const href = absoluteUrl(anchor.getAttribute("href"));
      if (!href) {
        return content;
      }
      const label = content?.trim().length ? content : href;
      return `[${label}](${href})`;
    }

    if (node.nodeName === "IMG") {
      const image = node as HTMLImageElement;
      const src = absoluteUrl(image.getAttribute("src"));
      if (!src) {
        return "";
      }
      const alt = image.getAttribute("alt") ?? "";
      return `![${alt}](${src})`;
    }

    return content;
  },
});

function selectMetaContent(candidates: { attr: string; value: string }[]): string | undefined {
  for (const candidate of candidates) {
    const selector = `meta[${candidate.attr}='${candidate.value}']`;
    const element = document.querySelector<HTMLMetaElement>(selector);
    const content = element?.content?.trim();
    if (content) {
      return content;
    }
  }
  return undefined;
}

function extractAuthor(): string | undefined {
  const metaAuthor = selectMetaContent(AUTHOR_META_CANDIDATES);
  if (metaAuthor) {
    return metaAuthor;
  }

  const relAuthor = document.querySelector<HTMLAnchorElement>("a[rel='author']");
  const itemPropAuthor = document.querySelector<HTMLElement>("[itemprop='author']");
  return relAuthor?.textContent?.trim() || itemPropAuthor?.textContent?.trim() || undefined;
}

function parseTimestamp(value?: string): number | undefined {
  if (!value) {
    return undefined;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}

function extractPublishedTime(): { raw?: string; timestamp?: number } {
  const metaDate = selectMetaContent(DATE_META_CANDIDATES);

  if (metaDate) {
    return { raw: metaDate, timestamp: parseTimestamp(metaDate) };
  }

  const timeElement = document.querySelector<HTMLTimeElement>("time[datetime]");
  const datetime = timeElement?.getAttribute("datetime")?.trim();

  if (datetime) {
    return { raw: datetime, timestamp: parseTimestamp(datetime) };
  }

  return {};
}

function gatherMetadata(
  context: ClipRequestPayload["context"],
  previewImageUrl?: string
): PageMetadata {
  const url = context?.pageUrl || window.location.href;
  const title = document.title || context?.selectionText || url;
  const author = extractAuthor();
  const { raw, timestamp } = extractPublishedTime();
  return {
    title,
    url,
    author,
    publishedTimeRaw: raw,
    publishedTimestamp: timestamp,
    previewImageUrl,
  };
}

function fragmentToHTML(fragment: DocumentFragment): string {
  const container = document.createElement("div");
  container.appendChild(fragment.cloneNode(true));
  return container.innerHTML;
}

function sanitizeClone(root: HTMLElement): void {
  const junkSelectors = [
    "script",
    "style",
    "noscript",
    "iframe",
    "svg",
    "canvas",
    "header",
    "nav",
    "footer",
    "aside",
  ];

  junkSelectors.forEach((selector) => {
    root.querySelectorAll(selector).forEach((node) => node.remove());
  });
}

function findPrimaryContentElement(): HTMLElement | null {
  for (const selector of PRIMARY_CONTENT_SELECTORS) {
    const element = document.querySelector<HTMLElement>(selector);
    if (element && element.innerHTML.trim().length) {
      return element;
    }
  }
  return null;
}

function extractPageContent(
  fragment: DocumentFragment | null,
  fallbackText?: string
): string | undefined {
  let html = "";

  if (fragment) {
    html = fragmentToHTML(fragment);
  } else {
    const primary = findPrimaryContentElement();

    if (primary) {
      html = primary.innerHTML;
    } else if (document.body) {
      const clonedBody = document.body.cloneNode(true) as HTMLElement;
      sanitizeClone(clonedBody);
      html = clonedBody.innerHTML;
    }
  }

  if (!html.trim().length && fallbackText) {
    const fallback = fallbackText.replace(/\s+/g, " ").trim();
    return fallback.length ? fallback.slice(0, MAX_CONTENT_LENGTH) : undefined;
  }

  if (!html.trim().length) {
    return undefined;
  }

  const markdown = turndownService.turndown(html);
  const cleaned = markdown
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!cleaned.length) {
    return fallbackText?.replace(/\s+/g, " ").trim() || undefined;
  }

  return cleaned.slice(0, MAX_CONTENT_LENGTH);
}

function normalizeTextBlock(block: string): string {
  const normalizedLines = block
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return normalizedLines.join("\n");
}

function addTextAsset(
  assets: SelectionAsset[],
  textSet: Set<string>,
  text: string,
  origin: "selection" | "context"
) {
  const normalized = normalizeTextBlock(text);
  if (!normalized.length || textSet.has(normalized)) {
    return;
  }

  textSet.add(normalized);
  assets.push({ kind: "text", text: normalized, origin });
}

function absoluteUrl(url: string | null): string | undefined {
  if (!url) {
    return undefined;
  }

  try {
    return new URL(url, document.baseURI).href;
  } catch (error) {
    console.warn("Failed to resolve URL", url, error);
    return undefined;
  }
}

function collectFragmentFromSelection(selection: Selection): DocumentFragment | null {
  if (selection.rangeCount === 0) {
    return null;
  }

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < selection.rangeCount; i += 1) {
    fragment.appendChild(selection.getRangeAt(i).cloneContents());
  }
  return fragment;
}

function findFirstContentImage(): string | undefined {
  const images = Array.from(document.querySelectorAll<HTMLImageElement>("img[src]"));
  for (const img of images) {
    const src = absoluteUrl(img.getAttribute("src"));
    if (!src) {
      continue;
    }

    const width = img.naturalWidth || img.width || 0;
    const height = img.naturalHeight || img.height || 0;
    if (width >= 64 && height >= 64) {
      return src;
    }
  }

  const fallback = images[0]?.getAttribute("src");
  return fallback ? absoluteUrl(fallback) : undefined;
}

function extractPrimaryImageUrl(): string | undefined {
  const metaImage = selectMetaContent(IMAGE_META_CANDIDATES);
  const resolvedMeta = metaImage ? absoluteUrl(metaImage) : undefined;
  if (resolvedMeta) {
    return resolvedMeta;
  }

  return findFirstContentImage();
}

function collectSelectionAssets(
  request: ClipRequestPayload,
  primaryImageUrl?: string,
  selectionText?: string,
  selectionFragment?: DocumentFragment | null
): SelectionAsset[] {
  const assets: SelectionAsset[] = [];
  const textSet = new Set<string>();
  const linkSet = new Set<string>();
  const imageSet = new Set<string>();

  if (selectionText) {
    addTextAsset(assets, textSet, selectionText, "selection");
  }

  if (selectionFragment) {
    selectionFragment.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
      const src = absoluteUrl(img.getAttribute("src"));
      if (src && !imageSet.has(src)) {
        imageSet.add(src);
        assets.push({ kind: "image", imageUrl: src, altText: img.alt || undefined });
      }
    });

    selectionFragment.querySelectorAll<HTMLAnchorElement>("a[href]").forEach((anchor) => {
      const href = absoluteUrl(anchor.getAttribute("href"));
      if (!href || linkSet.has(href)) {
        return;
      }

      linkSet.add(href);
      const text = anchor.textContent?.trim() || "";
      assets.push({ kind: "link", href, text: text.length > 0 ? text : undefined });
    });
  }

  if (request.context?.selectionText) {
    addTextAsset(assets, textSet, request.context.selectionText, "context");
  }

  if (request.context?.linkUrl) {
    const href = absoluteUrl(request.context.linkUrl);
    if (href && !linkSet.has(href)) {
      linkSet.add(href);
      assets.push({
        kind: "link",
        href,
        text: request.context.selectionText?.trim() || undefined,
      });
    }
  }

  if (request.context?.srcUrl) {
    const src = absoluteUrl(request.context.srcUrl);
    if (src && !imageSet.has(src)) {
      imageSet.add(src);
      assets.push({ kind: "image", imageUrl: src });
    }
  }

  if (primaryImageUrl && !imageSet.has(primaryImageUrl)) {
    imageSet.add(primaryImageUrl);
    assets.push({ kind: "image", imageUrl: primaryImageUrl });
  }

  return assets;
}

export function collectSelectionPayload(request: ClipRequestPayload): SelectionPayload {
  const primaryImageUrl = extractPrimaryImageUrl();
  const selection = window.getSelection();
  const hasSelection = Boolean(selection && !selection.isCollapsed);
  const selectionFragment = hasSelection && selection ? collectFragmentFromSelection(selection) : null;
  const selectionText = hasSelection && selection ? selection.toString() : undefined;
  const combinedSelection = selectionText || request.context?.selectionText;
  const metadata = gatherMetadata(request.context, primaryImageUrl);
  const assets = collectSelectionAssets(
    request,
    primaryImageUrl,
    selectionText,
    selectionFragment
  );
  const contentText = extractPageContent(selectionFragment, combinedSelection);

  return {
    mode: request.mode,
    context: request.context,
    metadata: {
      ...metadata,
      contentText,
    },
    assets,
  };
}
