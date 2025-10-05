import type { ClipCommand, ClipResponse, ClipRequestPayload, SelectionPayload } from "../shared/types";
import { writeToClipboard } from "../shared/clipboard";
import { buildTanaPaste } from "../shared/tana/pasteBuilder";

const EXECUTE_CLIP_EVENT = "tana-clipper:execute-clip";
const SELECTION_CAPTURED_EVENT = "tana-clipper:selection-captured";

export function initializeMessageBridge(): void {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === SELECTION_CAPTURED_EVENT) {
      const payload = message.payload as SelectionPayload;

      (async () => {
        try {
          const paste = buildTanaPaste(payload);
          const tabId = sender.tab?.id;
          const frameId = sender.frameId;

          if (tabId === undefined) {
            throw new Error("Missing tab context for clipboard operation");
          }

          await writeToClipboard(paste, { tabId, frameId });

          const response: ClipResponse = {
            success: true,
            message: "Copied Tana Paste to clipboard",
            tanaPaste: paste,
          };
          sendResponse(response);
        } catch (error) {
          const response: ClipResponse = {
            success: false,
            message: error instanceof Error ? error.message : String(error),
          };
          sendResponse(response);
        }
      })();

      return true;
    }

    return false;
  });
}

async function sendClipCommandToTab(command: ClipCommand, payload: ClipRequestPayload) {
  const message = {
    type: EXECUTE_CLIP_EVENT,
    payload,
  };

  const options = command.frameId !== undefined ? { frameId: command.frameId } : undefined;
  await chrome.tabs.sendMessage(command.sourceTabId, message, options);
}

export async function dispatchClipCommand(command: ClipCommand): Promise<void> {
  const payload: ClipRequestPayload = {
    mode: command.mode,
    context: command.context,
  };

  try {
    await sendClipCommandToTab(command, payload);
  } catch (error) {
    console.warn("Initial message dispatch failed, attempting script injection", error);
    await chrome.scripting.executeScript({
      target: {
        tabId: command.sourceTabId,
        frameIds: command.frameId !== undefined ? [command.frameId] : undefined,
        allFrames: command.frameId === undefined,
      },
      files: ["content.js"],
    });

    await sendClipCommandToTab(command, payload);
  }
}
