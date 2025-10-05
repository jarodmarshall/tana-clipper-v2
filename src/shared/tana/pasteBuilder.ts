import type { SelectionAsset, SelectionPayload } from "../types";

const DEFAULT_SUPERTAG = "webclip";
const HIGHLIGHTS_PARENT = "Highlights";

function formatMetadataLine(label: string, value: string): string {
  return `  - ${label}:: ${value}`;
}

function formatHostLink(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    return `[${parsed.hostname}](${parsed.origin})`;
  } catch (error) {
    console.warn("Failed to derive host from URL", url, error);
    return undefined;
  }
}

function formatCapturedDate(): string {
  const now = new Date();
  const pad = (value: number) => value.toString().padStart(2, "0");
  const year = now.getFullYear();
  const month = pad(now.getMonth() + 1);
  const day = pad(now.getDate());
  const hours = pad(now.getHours());
  const minutes = pad(now.getMinutes());
  const seconds = pad(now.getSeconds());
  return `[[date:${year}-${month}-${day} ${hours}:${minutes}:${seconds}]]`;
}

function toDateToken(timestamp?: number, fallback?: string): string | undefined {
  if (timestamp && !Number.isNaN(timestamp)) {
    const iso = new Date(timestamp).toISOString();
    const [datePart, timePart] = iso.split("T");
    const time = timePart?.replace(/:?(\d\d)\.\d+Z$/, ":$1");
    return time ? `[[date:${datePart} ${time}]]` : `[[date:${datePart}]]`;
  }

  if (fallback) {
    return fallback;
  }

  return undefined;
}

function renderAssetValue(asset: SelectionAsset): string | undefined {
  switch (asset.kind) {
    case "text":
      return asset.text;
    case "link": {
      const label = asset.text?.trim() || asset.href;
      return `[${label}](${asset.href})`;
    }
    case "image":
      return `![](${asset.imageUrl})`;
    default:
      return undefined;
  }
}

function normalizeTitle(input: string): string {
  const title = input.trim();
  return title.length ? title : "Untitled clip";
}

export function buildTanaPaste(payload: SelectionPayload): string {
  const { metadata, assets, mode } = payload;
  const lines: string[] = ["%%tana%%"];
  const title = normalizeTitle(metadata.title || metadata.url);

  lines.push(`- ${title} #${DEFAULT_SUPERTAG}`);

  if (mode === "with-metadata") {
    const hostLink = formatHostLink(metadata.url);

    if (hostLink) {
      lines.push(formatMetadataLine("Source", hostLink));
    }

    lines.push(formatMetadataLine("URL", metadata.url));
    lines.push(formatMetadataLine("Date Captured", formatCapturedDate()));

    if (metadata.author) {
      lines.push(formatMetadataLine("Author", metadata.author));
    }

    const dateToken = toDateToken(metadata.publishedTimestamp, metadata.publishedTimeRaw);
    if (dateToken) {
      lines.push(formatMetadataLine("Published", dateToken));
    }

    if (metadata.previewImageUrl) {
      lines.push(formatMetadataLine("Hero", `![](${metadata.previewImageUrl})`));
    }

    if (metadata.contentText) {
      lines.push(formatMetadataLine("Content", metadata.contentText));
    }

    lines.push(formatMetadataLine("Summary", ""));
  }

  const highlightValues: string[] = [];

  assets.forEach((asset) => {
    if (asset.kind === "image" && asset.imageUrl === metadata.previewImageUrl) {
      return;
    }

    const value = renderAssetValue(asset);
    if (value) {
      highlightValues.push(value);
    }
  });

  if (highlightValues.length) {
    lines.push(`  - ${HIGHLIGHTS_PARENT}`);
    highlightValues.forEach((value) => {
      const segments = value.split("\n");
      if (!segments.length) {
        return;
      }

      const [first, ...rest] = segments;
      lines.push(`    - #highlight ${first}`);
      rest.forEach((segment) => {
        lines.push(`      ${segment}`);
      });
    });
  }

  return lines.join("\n");
}
