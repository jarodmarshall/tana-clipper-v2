import type { ClipRequestPayload, ClipResponse } from "../shared/types";
import { collectSelectionPayload } from "./selection";

const EXECUTE_CLIP_EVENT = "tana-clipper:execute-clip";
const SELECTION_CAPTURED_EVENT = "tana-clipper:selection-captured";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === EXECUTE_CLIP_EVENT) {
    const request = message.payload as ClipRequestPayload;

    (async () => {
      try {
        const payload = collectSelectionPayload(request);
        const response = await chrome.runtime.sendMessage({
          type: SELECTION_CAPTURED_EVENT,
          payload,
        });
        sendResponse(response as ClipResponse);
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
