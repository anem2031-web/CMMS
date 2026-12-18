import {
  interfaceActions,
  interfaceTabs,
  interfaceTargets,
  uiEventId,
  uiHeader,
  uiBatchLimit,
  type InterfaceTrace,
} from "@shared/interface-timestamps";

// No persistence across listeners, browser sessions or even a later user action.
let originating:
  | { owner: symbol; id: string; valid: () => boolean }
  | undefined;
export function clearGesture(owner: symbol) {
  if (originating?.owner === owner) originating = undefined;
}
export function markGesture(
  owner: symbol,
  id: string,
  win: Window,
  valid: () => boolean
) {
  if (!uiEventId.test(id)) return;
  const gesture = { owner, id, valid };
  originating = gesture;
  win.setTimeout(() => {
    if (originating === gesture) originating = undefined;
  }, 0);
}
// Only explicit UI callbacks can signal a custom choice. Require the same
// trusted native dispatch (including portal options); never retain a field value.
type Choice = "filter" | "row";
let selection: { owner: symbol; emit: (kind: Choice) => void } | undefined;
export function clearSelection(owner: symbol) {
  if (selection?.owner === owner) selection = undefined;
}
export function armSelection(
  owner: symbol,
  win: Window,
  event: Event,
  report: (kind: Choice) => void
) {
  if (!event.isTrusted || !event.eventPhase) return;
  const entry = {
    owner,
    emit: (kind: Choice) => {
      if (event.eventPhase && event.isTrusted) report(kind);
    },
  };
  selection = entry;
  win.setTimeout(() => {
    if (selection === entry) selection = undefined;
  }, 0);
}
export function noteChoice(kind: Choice) {
  const entry = selection;
  selection = undefined;
  try {
    entry?.emit(kind);
  } catch {
    /* Observation cannot interrupt the callback. */
  }
}

type Op = { type: string; path: string };
export function createGestureHeaders() {
  const captured = new WeakMap<Op, typeof originating>();
  return {
    capture(op: Op) {
      if (
        op.type !== "mutation" ||
        !originating ||
        /^(?:auth|systemUsage|notifications|translation|push|ai|llm|image)\./.test(
          op.path
        )
      )
        return;
      captured.set(op, originating);
    },
    headers(ops: readonly Op[]): Record<string, string> {
      if (!ops.length || ops.length > uiBatchLimit) return {};
      try {
        const keys = ops.map(op => {
          const gesture = captured.get(op);
          return gesture?.valid() ? gesture.id : "-";
        });
        return keys.some(key => key !== "-")
          ? { [uiHeader]: keys.join(",") }
          : {};
      } catch {
        return {};
      }
    },
  };
}
function code<T extends string>(
  set: readonly T[],
  value: string | null
): T | undefined {
  return value && set.includes(value as T) ? (value as T) : undefined;
}
export function tabFor(control: Element) {
  const value = control.getAttribute("data-audit-tab");
  return code(interfaceTabs, value);
}
export function activeTab(element: Element | null | undefined, doc: Document) {
  const panel = element?.closest?.('[role="tabpanel"]');
  const label = panel?.getAttribute("aria-labelledby");
  const trigger = label ? doc.getElementById(label) : null;
  return trigger ? tabFor(trigger) : undefined;
}
export function controlTrace(
  control: Element,
  doc: Document,
  eventMs: number
): InterfaceTrace {
  const target = code(
    interfaceTargets,
    control.getAttribute("data-audit-target")
  );
  const rawId = target ? control.getAttribute("data-audit-id") : null;
  const numeric =
    rawId && /^[1-9]\d{0,15}$/.test(rawId) ? Number(rawId) : undefined;
  const targetId = Number.isSafeInteger(numeric) ? numeric : undefined;
  const tab = tabFor(control);
  if (tab && control.getAttribute("role") === "tab")
    return { action: "tab", tab, eventMs };
  const button = code(
    interfaceActions,
    control.getAttribute("data-audit-action")
  );
  const action =
    button === "details" && control.getAttribute("aria-expanded") === "true"
      ? "collapse"
      : button && button !== "page" && button !== "dialog" && button !== "tab"
        ? button
        : control.tagName === "A" && control.hasAttribute("download")
          ? "download"
          : "button";
  return { action, eventMs, tab: activeTab(control, doc), target, targetId };
}
