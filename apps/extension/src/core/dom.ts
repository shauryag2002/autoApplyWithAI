export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException("AutoApply aborted", "AbortError");
  }
}

export function delay(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException("AutoApply aborted", "AbortError"));
  }

  return new Promise((resolve, reject) => {
    const timerId = window.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      window.clearTimeout(timerId);
      reject(new DOMException("AutoApply aborted", "AbortError"));
    };

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function isElementVisible(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement)) {
    return false;
  }
  return Boolean(
    element.offsetWidth || element.offsetHeight || element.getClientRects().length
  );
}

export function isElementDisabled(element: HTMLElement): boolean {
  if ("disabled" in element && Boolean((element as HTMLButtonElement).disabled)) {
    return true;
  }
  if (element.getAttribute("aria-disabled") === "true") {
    return true;
  }
  return element.classList.contains("disabled");
}

export function findFirstActionableElement(
  selectors: string[],
  predicate?: (element: HTMLElement) => boolean
): HTMLElement | null {
  for (const selector of selectors) {
    const matches = Array.from(document.querySelectorAll(selector));
    for (const match of matches) {
      if (
        isElementVisible(match) &&
        !isElementDisabled(match) &&
        (!predicate || predicate(match))
      ) {
        return match;
      }
    }
  }
  return null;
}

export async function waitForActionableElement(
  selectors: string[],
  timeoutMs = 5000,
  signal?: AbortSignal,
  predicate?: (element: HTMLElement) => boolean
): Promise<HTMLElement | null> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    throwIfAborted(signal);
    const element = findFirstActionableElement(selectors, predicate);
    if (element) {
      return element;
    }
    await delay(150, signal);
  }
  return null;
}

export function triggerClick(element: HTMLElement): void {
  element.click();
}

