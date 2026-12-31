import { PopupGeometry } from './popupGeometry';
import { BaseTap, type Grip, type GripContext } from '@owebeeone/grip-react';
import { defineGrip, GRYTH_READ_ONLY } from '@grythjs/plugin-api';
import { DESKTOP_WINDOWS, type WindowRecord } from './grips.desktop';

// Instance only. Neither native windows nor their locations belong to the
// replicated desktop document. A reload always starts with ordinary tabs.
export const POPOUT_ACTIONS = defineGrip<PopoutTap>('Desktop.Popouts.Actions');
export const POPOUT_TABS = defineGrip<ReadonlySet<string>>('Desktop.Popouts.Tabs');
export const POPOUT_ERROR = defineGrip<string>('Desktop.Popouts.Error', '');

interface Child {
  window: Window;
  dispose: () => void;
}

// React keeps one portal destination for the whole mount. Move that element,
// never a React-managed child, when its physical owner document changes.
class Slot {
  readonly host = document.createElement('div');
  home?: HTMLElement;
  child?: Child;
  geometry?: PopupGeometry;
  constructor() { this.host.style.display = 'contents'; }
  bind = (node: HTMLElement | null) => {
    if (!node) { return; }
    this.home = node;
    if (!this.child) { node.append(this.host); }
    return () => {
      if (this.home === node) { this.home = undefined; }
    };
  };
  dock() {
    const child = this.child;
    if (!child) { return; }
    this.geometry?.remember(child.window);
    this.child = undefined;
    if (this.home) { this.home.append(this.host); }
    else { this.host.remove(); }
    child.dispose();
  }
}

function prepare(child: Window, desktop: HTMLElement, slot: Slot, title: string, dock: () => void, hidden: () => void): Child {
  const doc = child.document;
  doc.title = title;
  const base = doc.createElement('base');
  base.href = document.baseURI;
  doc.head.append(base);
  const viewport = document.head.querySelector('meta[name="viewport"]');
  if (viewport) { doc.head.append(doc.importNode(viewport, true)); }
  const root = doc.createElement('div');
  root.id = 'root';
  const shell = doc.createElement('div');
  const bar = doc.createElement('header');
  const button = doc.createElement('button');
  button.textContent = 'Dock back';
  button.onclick = dock;
  button.style.cssText = 'font:inherit;color:inherit;background:var(--panel);border:1px solid currentColor;border-radius:5px;padding:5px 12px;cursor:pointer';
  bar.style.cssText = 'display:flex;gap:12px;align-items:center;padding:6px 10px;flex:none;background:var(--panel)';
  bar.append(button, title);
  const body = doc.createElement('div');
  body.className = 'gwin-body';
  body.style.cssText = 'position:relative;min-height:0;flex:1;overflow:auto';
  root.style.cssText = 'height:100dvh;width:100%;overflow:hidden';
  // Let the app own page scrolling. A clipping body would capture the
  // sticky root and scroll its controls offscreen on mobile browsers.
  doc.body.style.margin = '0';
  doc.body.append(root);
  root.append(shell);
  shell.append(bar, body);
  const theme = () => {
    shell.className = desktop.className;
    shell.style.cssText = desktop.style.cssText + ';display:flex;flex-direction:column;width:100%;height:100%;overflow:hidden';
  };
  const styles = () => {
    doc.head.querySelectorAll('style,link[rel="stylesheet"]').forEach(node => node.remove());
    document.head.querySelectorAll('style,link[rel="stylesheet"]').forEach(node => {
      doc.head.append(doc.importNode(node, true));
    });
  };
  theme();
  styles();
  const themeWatch = new MutationObserver(theme);
  themeWatch.observe(desktop, { attributes: true, attributeFilter: ['class', 'style'] });
  const styleWatch = new MutationObserver(styles);
  styleWatch.observe(document.head, { childList: true, subtree: true, characterData: true });
  child.addEventListener('pagehide', hidden);
  body.append(slot.host);
  return { window: child, dispose() {
    themeWatch.disconnect();
    styleWatch.disconnect();
    child.removeEventListener('pagehide', hidden);
    if (!child.closed) { child.close(); }
  } };
}

export class PopoutTap extends BaseTap {
  private slots = new Map<string, Slot>();
  private error = '';
  private timer?: number;
  constructor(private readonly entry: string, private readonly closeView: (id: string) => void) {
    super({ provides: [POPOUT_ACTIONS, POPOUT_TABS, POPOUT_ERROR], homeParamGrips: [DESKTOP_WINDOWS, GRYTH_READ_ONLY] });
  }
  private value<T>(grip: Grip<T>) { return this.paramDrips.get(grip as Grip<unknown>)?.get() as T | undefined; }
  slot(id: string) {
    let slot = this.slots.get(id);
    if (!slot) { slot = new Slot(); this.slots.set(id, slot); }
    return slot;
  }
  ownerWindow(id: string) { return this.slots.get(id)?.child?.window ?? window; }
  focus(id: string) { this.slots.get(id)?.child?.window.focus(); }
  dismiss() { this.error = ''; this.produce(); }
  open(id: string, title: string, trigger: HTMLElement) {
    const desktop = trigger.closest<HTMLElement>('.desktop');
    if (!desktop || this.value(GRYTH_READ_ONLY) || !this.live().has(id)) { return; }
    const slot = this.slot(id);
    if (slot.child && !slot.child.window.closed) { this.focus(id); return; }
    slot.dock();
    let child: Window | null = null;
    try {
      const tab = this.value(DESKTOP_WINDOWS)?.flatMap(w => w.tabs).find(t => t.id === id);
      slot.geometry ??= new PopupGeometry(JSON.stringify(['gryth.popup', this.entry, tab?.facet, id]));
      const siblings = [...this.slots.values()].flatMap(s => s.child ? [s.child.window] : []);
      child = window.open('about:blank', '_blank', slot.geometry.features(window, siblings));
      if (!child) { throw Error('Blocked'); }
      const opened = child;
      slot.child = prepare(child, desktop, slot, title, () => this.dock(id), () => {
        slot.geometry?.remember(opened);
        // pagehide also fires on navigation. Only a closed window deletes the tab.
        window.setTimeout(() => {
          if (slot.child?.window !== opened) { return; }
          if (opened.closed) { this.closed(id, slot); }
          else { this.dock(id); }
        }, 50);
      });
      this.error = '';
    } catch {
      child?.close();
      this.error = 'Could not open a window. Allow pop-ups for this site and try again.';
    }
    this.produce();
  }
  dock(id: string) {
    this.slots.get(id)?.dock();
    this.produce();
  }
  private live() {
    return new Set((this.value<WindowRecord[]>(DESKTOP_WINDOWS) ?? []).flatMap(w => w.tabs.map(t => t.id)));
  }
  private closed(id: string, slot: Slot) {
    slot.dock();
    if (!this.value(GRYTH_READ_ONLY)) { this.closeView(id); }
    else { this.produce(); }
  }
  private check = () => {
    for (const [id, slot] of this.slots) {
      if (slot.child?.window.closed) { this.closed(id, slot); }
      else if (slot.child) { slot.geometry?.remember(slot.child.window); }
    }
  };
  private closeAll = () => {
    for (const slot of this.slots.values()) { slot.dock(); }
    this.stopWatching();
  };
  private stopWatching() {
    if (this.timer !== undefined) {
      window.clearInterval(this.timer);
      window.removeEventListener('pagehide', this.closeAll);
      this.timer = undefined;
    }
  }
  produce(opts?: {destContext?: GripContext}) {
    const live = this.live();
    const popped = new Set<string>();
    for (const [id, slot] of this.slots) {
      if (!live.has(id)) { slot.dock(); this.slots.delete(id); continue; }
      if (this.value(GRYTH_READ_ONLY)) { slot.dock(); }
      if (slot.child) { popped.add(id); }
    }
    if (!popped.size) { this.stopWatching(); }
    else if (this.timer === undefined) {
      window.addEventListener('pagehide', this.closeAll);
      this.timer = window.setInterval(this.check, 800);
    }
    this.publish(new Map<Grip<unknown>, unknown>([
      [POPOUT_ACTIONS, this], [POPOUT_TABS, popped], [POPOUT_ERROR, this.error],
    ]), opts?.destContext);
  }
  produceOnParams() { this.produce(); }
  produceOnDestParams() {}
  onDetach() { this.closeAll(); this.slots.clear(); super.onDetach(); }
}
