import { registerContextMenus, resolveModeFromMenu } from "./contextMenus";
import { dispatchClipCommand, initializeMessageBridge } from "./messageBridge";

initializeMessageBridge();
registerContextMenus();

chrome.runtime.onInstalled.addListener(() => {
  registerContextMenus();
});

if (chrome.runtime.onStartup) {
  chrome.runtime.onStartup.addListener(() => {
    registerContextMenus();
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id || !info.menuItemId) {
    return;
  }

  const mode = resolveModeFromMenu(info.menuItemId.toString());
  if (!mode) {
    return;
  }

  dispatchClipCommand({
    mode,
    sourceTabId: tab.id,
    frameId: info.frameId,
    context: {
      linkUrl: info.linkUrl ?? undefined,
      srcUrl: info.srcUrl ?? undefined,
      selectionText: info.selectionText ?? undefined,
      pageUrl: info.pageUrl ?? undefined,
    },
  }).catch((error) => {
    console.error("Failed to dispatch clip command", error);
  });
});
