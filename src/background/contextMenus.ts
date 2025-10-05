import type { ClipMode } from "../shared/types";

export const CLIP_WITH_METADATA_ID = "clip-to-tana-with-metadata";
export const CLIP_WITHOUT_METADATA_ID = "clip-to-tana-without-metadata";

const MENU_CONTEXTS: chrome.contextMenus.ContextType[] = [
  "page",
  "selection",
  "image",
  "link",
];

export function registerContextMenus(): void {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CLIP_WITH_METADATA_ID,
      title: "Clip to Tana with metadata",
      contexts: MENU_CONTEXTS,
    });

    chrome.contextMenus.create({
      id: CLIP_WITHOUT_METADATA_ID,
      title: "Clip to Tana without metadata",
      contexts: MENU_CONTEXTS,
    });
  });
}

export function resolveModeFromMenu(menuItemId: string): ClipMode | undefined {
  if (menuItemId === CLIP_WITH_METADATA_ID) return "with-metadata";
  if (menuItemId === CLIP_WITHOUT_METADATA_ID) return "without-metadata";
  return undefined;
}
