// Shared message and data shapes used across background, content, and popup logic.
// These interfaces mirror the Tana Paste requirements documented in docs/tana-paste-docs.pdf
// and the reference implementations in docs/demos/.

export type ClipMode = "with-metadata" | "without-metadata";

export interface ClipContext {
  linkUrl?: string;
  srcUrl?: string;
  selectionText?: string;
  pageUrl?: string;
}

export interface ClipRequestPayload {
  mode: ClipMode;
  context?: ClipContext;
}

export interface ClipCommand extends ClipRequestPayload {
  sourceTabId: number;
  frameId?: number;
}

export interface PageMetadata {
  title: string;
  url: string;
  author?: string;
  publishedTimeRaw?: string;
  publishedTimestamp?: number;
  previewImageUrl?: string;
  summary?: string;
  contentText?: string;
}

export type SelectionAsset =
  | {
      kind: "text";
      text: string;
      origin: "selection" | "context";
    }
  | {
      kind: "link";
      text?: string;
      href: string;
    }
  | {
      kind: "image";
      imageUrl: string;
      altText?: string;
    };

export interface SelectionPayload extends ClipRequestPayload {
  metadata: PageMetadata;
  assets: SelectionAsset[];
}

export interface ClipResponse {
  success: boolean;
  message?: string;
  tanaPaste?: string;
}
