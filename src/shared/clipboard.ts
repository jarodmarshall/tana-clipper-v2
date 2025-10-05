interface ClipboardOptions {
  tabId?: number;
  frameId?: number;
}

async function tryNavigatorClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (error) {
    console.warn("navigator.clipboard unavailable", error);
  }

  return false;
}

export async function writeToClipboard(text: string, options: ClipboardOptions = {}): Promise<void> {
  const success = await tryNavigatorClipboard(text);
  if (success) {
    return;
  }

  if (typeof chrome !== "undefined" && chrome.scripting && options.tabId !== undefined) {
    await chrome.scripting.executeScript({
      target: {
        tabId: options.tabId,
        frameIds: typeof options.frameId === "number" ? [options.frameId] : undefined,
        allFrames: options.frameId === undefined,
      },
      func: async (value: string) => {
        await navigator.clipboard.writeText(value);
      },
      args: [text],
    });
    return;
  }

  throw new Error("No clipboard mechanism available");
}
