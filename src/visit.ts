// Keep one history entry for a viewer, including when paging inside it.
// A shared deep link has no parent entry, so closing it stays on this site.
export function viewerHistory(
  dialog: HTMLDialogElement,
  key: string,
  reopen: (id: string) => void,
  fallback: string,
) {
  const current = () => history.state?.viewer === key;
  window.addEventListener("popstate", () => {
    if (current()) reopen(history.state.item);
    else if (dialog.open) dialog.close();
  });
  // beforetoggle runs synchronously. A queued close event can arrive after
  // the user has already started navigating elsewhere.
  function leave() {
    if (!current()) return;
    const { viewer, item, pushed, ...page } = history.state;
    if (pushed) history.back();
    else history.replaceState(page, "", fallback);
  }
  if ("onbeforetoggle" in HTMLDialogElement.prototype) {
    dialog.addEventListener("beforetoggle", (event) => {
      if ((event as ToggleEvent).newState === "closed") leave();
    });
  } else {
    dialog.addEventListener("close", () => {
      if (!dialog.open) leave();
    });
  }
  return (item: string, url: string, direct = false) => {
    const replace = current() || direct;
    const pushed = current() ? history.state.pushed : !direct;
    history[replace ? "replaceState" : "pushState"](
      { ...history.state, viewer: key, item, pushed },
      "",
      url,
    );
  };
}

// Scope preferences to this tab. Explicit links take priority over a previous visit.
export function visit<T>(page: string, snapshot: () => T): T | undefined {
  if (window !== window.top) return;
  const key = "visit:v1:" + page;
  window.addEventListener("pagehide", () => {
    try {
      const state = snapshot();
      history.replaceState({ ...history.state, visit: state }, "");
      sessionStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* Storage may be disabled. */
    }
  });
  if (history.state?.visit && !history.state.viewer) return history.state.visit;
  if (
    location.hash ||
    location.search ||
    location.pathname.replace(/\/$/, "") !== "/" + page
  )
    return;
  try {
    const value = sessionStorage.getItem(key);
    if (value) return JSON.parse(value);
  } catch {
    /* Use the default view. */
  }
}
