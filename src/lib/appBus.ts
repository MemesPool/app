import { appOffset, howOffset, snapTo } from "./snap";

export type AppMode = "pools" | "create";

export const APP_EVENT = "mp:app-open";

let pending = false;

/** Slide to the app section. "create" also asks the app to open the pool panel. */
export function goToApp(mode: AppMode): void {
  if (mode === "create") requestCreate();
  snapTo(appOffset());
}

export function requestCreate(): void {
  pending = true;
  window.dispatchEvent(new Event(APP_EVENT));
}

/** True once per create request, so a freshly mounted app can still honour it. */
export function consumeCreate(): boolean {
  const was = pending;
  pending = false;
  return was;
}

/** Slide to the how-it-works section. */
export function goToHow(): void {
  snapTo(howOffset());
}

export const SELECT_EVENT = "mp:token-select";

let pendingSelect: string | null = null;

/** Ask the app section to preselect a token (by address). */
export function requestSelect(address: string): void {
  pendingSelect = address;
  window.dispatchEvent(new Event(SELECT_EVENT));
}

/** Returns the requested token address once, so a freshly mounted app can still honour it. */
export function consumeSelect(): string | null {
  const addr = pendingSelect;
  pendingSelect = null;
  return addr;
}
