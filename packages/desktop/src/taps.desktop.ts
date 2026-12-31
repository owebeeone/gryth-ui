import { closeTab } from './ops';
import { PopoutTap } from './popouts';
import { registerResponsive } from './responsive/runtime';
import type { LayoutFamily } from './responsive/model';
import { BaseTap, createAtomValueTap, type Grip, type GripContext, type Grok } from '@owebeeone/grip-react';
import {
  addEntry, allTools, PluginRegistryTap,
  DESKTOP_OPEN_ON_DESKTOP, DESKTOP_OPEN_TOOL, DESKTOP_OPEN_WIRED, DESKTOP_OPEN_WIRED_PAIR, DESKTOP_PIN_TAB,
  DESKTOP_RETARGET_TAB, DESKTOP_SET_TAB_SOURCE, DESKTOP_TAB_LINKS,
  type DesktopTarget, type TabLinkInfo, type ToolId, type ToolLink,
} from '@grythjs/plugin-api';
import { DESKTOP_BUILTINS, resolveTool, toolRoles } from './facets';
import { DESKTOP_BUILTINS_PLUGIN, DESKTOP_RESET_LAYOUT, DESKTOP_APPLICATION_SIDEBAR,
  DESKTOP_DEBUG_SIDEBAR, DESKTOP_DEBUG_SIDEBAR_TAP, DESKTOP_NAMES, DESKTOP_RESERVED_HOTKEYS, DESKTOP_TOGGLE_LAYOUT,
  type ApplicationSidebar, type FoundationDef } from './grips.desktop';
import { HUB } from './foundations';
import {
  DEFAULT_ENTRY, deskPorts, startLayoutPersistence, type LayoutPersistence, type DeskPorts,
} from './layoutStorageTap';
import {
  DESKTOP_WINDOWS, DESKTOP_WINDOWS_TAP,
  DESKTOP_FOCUSED, DESKTOP_FOCUSED_TAP, DESKTOP_ATTENTION, DESKTOP_ATTENTION_TAP,
  DESKTOP_CURRENT, DESKTOP_CURRENT_TAP, DESKTOP_LIST, DESKTOP_LIST_TAP,
  SIDEBAR_OPEN, SIDEBAR_OPEN_TAP,
  SIDEBAR_WIDTH, SIDEBAR_WIDTH_TAP,
  WINDOW_DRAG, WINDOW_DRAG_TAP,
  WINDOW_MENU, WINDOW_MENU_TAP,
  DESKTOP_OVERVIEW, DESKTOP_OVERVIEW_TAP,
  DESK_SLIDE, DESK_SLIDE_TAP,
  AREA_MENU, AREA_MENU_TAP,
  CANVAS_SIZE, CANVAS_SIZE_TAP,
  DESKTOP_GRID_MEMORY, DESKTOP_GRID_MEMORY_TAP,
  DESKTOP_FOUNDATION_PRESET, DESKTOP_FOUNDATION_PRESET_TAP,
  TICKER_HOVER, TICKER_HOVER_TAP,
  TICKER_BLEED, TICKER_BLEED_TAP,
} from './grips.desktop';
import {
  desktopIds, findWiredTab, foundationOn, freezeTab, nextDesktopId, nextTabId, DESKTOP_IDS,
  openFoundation, openToolWindow, openWindow, revealFrame, setTabParams, setTabSource, captureGrid, closeFoundation,
} from './ops';
import { attentionSweep } from './attention';

// Shell chrome taps — the desktop document (environ scope) plus the
// instance-scope gesture state. These are the desktop itself, NOT plugins
// (see dev-docs/PluginMigration.md). The appearance grips (theme, wallpaper,
// zoom, font scale) still live here and the chrome consumes them, but their
// PRODUCERS moved to @grythjs/plugin-settings; absent that plugin they fall
// back to each grip's default.

// First-run desktop: one welcome window. (Size literal duplicates the facet
// registry default to keep this module free of React imports.)
const FIRST_RUN = openWindow([], 'welcome', { w: 520, h: 280 });
const ApplicationSidebarTap = createAtomValueTap(DESKTOP_APPLICATION_SIDEBAR, { initial: null });
const DebugSidebarTap = createAtomValueTap(DESKTOP_DEBUG_SIDEBAR, { initial: false, handleGrip: DESKTOP_DEBUG_SIDEBAR_TAP });
const ToggleLayoutTap = createAtomValueTap(DESKTOP_TOGGLE_LAYOUT, { initial: (desktop?: number) => {
  const desk = desktop ?? DesktopCurrentTap.get();
  if (!Number.isSafeInteger(desk) || desk < 1) return;
  const windows = DesktopWindowsTap.get(), foundation = foundationOn(windows, desk);
  if (foundation) {
    const stash = captureGrid(windows, desk);
    if (stash) DesktopGridMemoryTap.update(memory => ({ ...memory, [desk]: stash }));
    DesktopWindowsTap.set(closeFoundation(windows, foundation.id));
  } else {
    const stash = DesktopGridMemoryTap.get()[desk];
    DesktopWindowsTap.set(openFoundation(windows, desk, stash?.def ?? DesktopFoundationPresetTap.get(),
      stash?.assignments ?? {}, toolRoles(allTools(PluginRegistryTap.get()))).list);
  }
  DesktopOverviewTap.set(null);
} });
const ReservedHotkeysTap = createAtomValueTap(DESKTOP_RESERVED_HOTKEYS, { initial: [] as readonly string[] });
const DesktopNamesTap = createAtomValueTap(DESKTOP_NAMES, { initial: {} as Readonly<Record<string, number>> });

export const DesktopWindowsTap = createAtomValueTap(DESKTOP_WINDOWS, {
  initial: FIRST_RUN.list,
  handleGrip: DESKTOP_WINDOWS_TAP,
});
export const DesktopAttentionTap = createAtomValueTap(DESKTOP_ATTENTION, {
  initial: null, handleGrip: DESKTOP_ATTENTION_TAP,
});

export const DesktopFocusedTap = createAtomValueTap(DESKTOP_FOCUSED, {
  initial: FIRST_RUN.id,
  handleGrip: DESKTOP_FOCUSED_TAP,
});
export const WindowDragTap = createAtomValueTap(WINDOW_DRAG, {
  initial: null,
  handleGrip: WINDOW_DRAG_TAP,
});
export const DesktopCurrentTap = createAtomValueTap(DESKTOP_CURRENT, {
  initial: 1,
  handleGrip: DESKTOP_CURRENT_TAP,
});
export const DesktopListTap = createAtomValueTap(DESKTOP_LIST, {
  initial: [...DESKTOP_IDS], handleGrip: DESKTOP_LIST_TAP,
});
export const SidebarOpenTap = createAtomValueTap(SIDEBAR_OPEN, {
  initial: true,
  handleGrip: SIDEBAR_OPEN_TAP,
});
export const SidebarWidthTap = createAtomValueTap(SIDEBAR_WIDTH, {
  initial: 200,
  handleGrip: SIDEBAR_WIDTH_TAP,
});
export const WindowMenuTap = createAtomValueTap(WINDOW_MENU, {
  initial: null,
  handleGrip: WINDOW_MENU_TAP,
});
export const DesktopOverviewTap = createAtomValueTap(DESKTOP_OVERVIEW, {
  initial: null,
  handleGrip: DESKTOP_OVERVIEW_TAP,
});
export const DeskSlideTap = createAtomValueTap(DESK_SLIDE, {
  initial: null,
  handleGrip: DESK_SLIDE_TAP,
});
export const AreaMenuTap = createAtomValueTap(AREA_MENU, {
  initial: null,
  handleGrip: AREA_MENU_TAP,
});
export const CanvasSizeTap = createAtomValueTap(CANVAS_SIZE, {
  initial: { w: 0, h: 0 },
  handleGrip: CANVAS_SIZE_TAP,
});
export const DesktopGridMemoryTap = createAtomValueTap(DESKTOP_GRID_MEMORY, {
  initial: {},
  handleGrip: DESKTOP_GRID_MEMORY_TAP,
});
export const DesktopFoundationPresetTap = createAtomValueTap(DESKTOP_FOUNDATION_PRESET, {
  initial: HUB,
  handleGrip: DESKTOP_FOUNDATION_PRESET_TAP,
});
export const TickerHoverTap = createAtomValueTap(TICKER_HOVER, {
  initial: null,
  handleGrip: TICKER_HOVER_TAP,
});
export const TickerBleedTap = createAtomValueTap(TICKER_BLEED, {
  initial: null,
  handleGrip: TICKER_BLEED_TAP,
});
// INTERIM: filled in below once persistence has started, and a no-op until
// then and wherever there is no store at all (see ./layoutStorageTap).
export const ResetLayoutTap = createAtomValueTap(DESKTOP_RESET_LAYOUT, {
  initial: () => {},
});

// REVEAL what an act just landed on — the last thing every intent below does,
// once the document is written.
//
// Three facts, one gesture: the frame is focused, it is raised, and the TAB
// the act landed on is shown. The third is what a floating desk never needed
// and a LOCKED one cannot do without: the sink is one tab of a tabbed area
// (the Gyld desk tabs Ask, Details and decide into one inspector), so an act
// delivered to a hidden tab used to change nothing the reader could see.
//
// The transient mark rides along and the sweep clears it a moment later, so
// the reader is TOLD which window answered rather than being left to find it
// — the whole point of revealing at all when the window was already open.
function reveal(frameId: string, tabId?: string): void {
  DesktopWindowsTap.update((list) => revealFrame(list, frameId, tabId));
  DesktopFocusedTap.set(frameId);
  DesktopAttentionTap.set({ frameId, stamp: (DesktopAttentionTap.get()?.stamp ?? 0) + 1 });
  attentionSweep.arm(DesktopAttentionTap);
}

// The Desktop.OpenTool intent: invoking a LINK opens a new window at the
// tool's default size (v1 policy — always a new window), docking home on a
// gridded desktop. Published as a grip value, so the launcher, plugins,
// and agents all open views through this one surface.
function openToolAt(link: ToolLink, source?: string, desktop: number = DesktopCurrentTap.get()): void {
  const defs = allTools(PluginRegistryTap.get());
  const def = resolveTool(defs, link.toolId);
  const list = DesktopWindowsTap.get();
  // the tab the new window will land on, read off the list BEFORE it opens —
  // a window docked into an occupied area MERGES, so the surviving frame's
  // own active tab is not necessarily the one this link asked for
  const tabId = nextTabId(list);
  const out = openToolWindow(
    list,
    link.toolId,
    def.defaultSize,
    desktop,
    link.params,
    source,
    toolRoles(defs),
  );
  DesktopWindowsTap.set(out.list);
  reveal(out.focusId, tabId);
}

const openToolIntent = (link: ToolLink) => {
  openToolAt(link);
};
export const OpenToolTap = createAtomValueTap(DESKTOP_OPEN_TOOL, {
  initial: openToolIntent,
});

// Desktop.OpenOnDesktop intent (G-7): resolve the target desktop — an existing
// number, a remembered name, or a fresh one (which a name then remembers) —
// switch to it, and open the link there through the same path as OpenTool.
const openOnDesktopIntent = (link: ToolLink, target?: DesktopTarget): number => {
  const ids = desktopIds(DesktopListTap.get(), DesktopWindowsTap.get(), DesktopCurrentTap.get());
  const named = target?.name === undefined ? undefined : DesktopNamesTap.get()[target.name];
  let desk: number;
  if (target?.desktop !== undefined && Number.isSafeInteger(target.desktop) && target.desktop > 0) {
    desk = target.desktop;
  } else if (named !== undefined && ids.includes(named)) {
    desk = named;
  } else {
    desk = nextDesktopId(ids);
    if (target?.name !== undefined) {
      DesktopNamesTap.update((names) => ({ ...names, [target.name as string]: desk }));
    }
  }
  if (!ids.includes(desk)) {
    DesktopListTap.set([...ids, desk].sort((a, b) => a - b));
  }
  DesktopCurrentTap.set(desk);
  openToolAt(link, undefined, desk);
  return desk;
};
export const OpenOnDesktopTap = createAtomValueTap(DESKTOP_OPEN_ON_DESKTOP, {
  initial: openOnDesktopIntent,
});

// Desktop.RetargetTab intent: replace an existing tab's link params — the
// "send to an EXISTING window" half of link invocation.
// A retarget is always an ACT ("send that to the window I already have"), so
// the window it lands on is revealed exactly as a freshly opened one is.
export const RetargetTabTap = createAtomValueTap(DESKTOP_RETARGET_TAB, {
  initial: (tabId: string, params: Record<string, unknown>) => {
    DesktopWindowsTap.update((list) => setTabParams(list, tabId, params));
    const frame = DesktopWindowsTap.get().find((w) => w.tabs.some((t) => t.id === tabId));
    if (frame !== undefined) {
      reveal(frame.id, tabId);
    }
  },
});

// Desktop.OpenWired intent: open (or focus) a SINK wired to a source tab.
// First call spawns the sink with source set (the chrome then makes the
// source's context a parent); later calls focus the existing wire — the
// "current editor" reuse. The live grip link carries the data, so a focus
// is all a repeat needs.
const openWiredIntent = (sourceTabId: string, link: ToolLink) => {
  const list = DesktopWindowsTap.get();
  const existing = findWiredTab(list, sourceTabId, link.toolId);
  // Already wired and live: the live grip link has already moved it, so
  // nothing is opened and nothing is re-parented — but the reader asked for
  // THAT window, and a reuse that says nothing is indistinguishable from an
  // act that did not work. (This path used to return here outright, to avoid
  // a jarring jump; the jump it avoided was the whole answer on a locked
  // desk, where the sink sits under another tab of the inspector area. The
  // cue is what makes the reveal readable instead of jarring.)
  if (existing !== null) {
    reveal(existing.frameId, existing.tabId);
    return;
  }
  const defs = allTools(PluginRegistryTap.get());
  const def = resolveTool(defs, link.toolId);
  const tabId = nextTabId(list);
  const out = openToolWindow(
    list, link.toolId, def.defaultSize, DesktopCurrentTap.get(), link.params, sourceTabId, toolRoles(defs),
  );
  DesktopWindowsTap.set(out.list);
  reveal(out.focusId, tabId);
};
export const OpenWiredTap = createAtomValueTap(DESKTOP_OPEN_WIRED, {
  initial: openWiredIntent,
});

// Desktop.SetTabSource intent: wire an EXISTING tab as the sink of a tool's
// most recently focused tab — the wire OpenWired makes at open time, made
// after the fact by a sink that outlived its source (a stream tree whose
// browser was closed adopts the one on the desk instead of opening another).
// The chrome makes the parent edge on the next render.
export const SetTabSourceTap = createAtomValueTap(DESKTOP_SET_TAB_SOURCE, {
  initial: (tabId: string, sourceToolId: ToolId) => {
    DesktopWindowsTap.update((list) => setTabSource(list, tabId, sourceToolId));
  },
});

// Desktop.OpenWiredPair intent: open a SOURCE seeded from params plus a SINK
// wired to it. The source's tab id is the next id the list will assign, so
// the sink can name it as its source before either window exists.
const openWiredPairIntent = (sourceToolId: ToolId, sinkToolId: ToolId, params?: Record<string, unknown>) => {
  const defs = allTools(PluginRegistryTap.get());
  const desktop = DesktopCurrentTap.get();
  const list = DesktopWindowsTap.get();
  const srcTabId = nextTabId(list);
  const roles = toolRoles(defs);
  const a = openToolWindow(
    list, sourceToolId, resolveTool(defs, sourceToolId).defaultSize, desktop, params, undefined, roles,
  );
  const sinkTabId = nextTabId(a.list);
  const b = openToolWindow(
    a.list, sinkToolId, resolveTool(defs, sinkToolId).defaultSize, desktop, params, srcTabId, roles,
  );
  DesktopWindowsTap.set(b.list);
  // the SINK is what the reader asked to see; the source is scaffolding
  reveal(b.focusId, sinkTabId);
};
export const OpenWiredPairTap = createAtomValueTap(DESKTOP_OPEN_WIRED_PAIR, {
  initial: openWiredPairIntent,
});

// Desktop.PinTab intent: freeze a tab on its current snapshot and cut its
// wire (the chrome drops the context edge next render).
export const PinTabTap = createAtomValueTap(DESKTOP_PIN_TAB, {
  initial: (tabId: string, params: Record<string, unknown>) => {
    DesktopWindowsTap.update((list) => freezeTab(list, tabId, params));
  },
});

// Desktop.TabLinks: every tab's link (toolId + params) as serializable
// data, derived from the desktop document — how plugins learn which views
// are open (e.g. the session browser's attached/orphaned derivation)
// without touching the window manager.
class TabLinksTap extends BaseTap {
  constructor() {
    super({ provides: [DESKTOP_TAB_LINKS], homeParamGrips: [DESKTOP_WINDOWS] });
  }

  produce(opts?: { destContext?: GripContext }): void {
    const windows = this.paramDrips.get(DESKTOP_WINDOWS as Grip<unknown>)?.get() as
      | typeof DESKTOP_WINDOWS.defaultValue
      | undefined;
    const links: TabLinkInfo[] = [];
    for (const w of windows ?? []) {
      if (w.foundation) continue;
      for (const t of w.tabs) links.push({ tabId: t.id, toolId: t.facet, params: t.params });
    }
    this.publish(new Map([[DESKTOP_TAB_LINKS as Grip<unknown>, links as unknown]]), opts?.destContext);
  }

  produceOnParams(): void { this.produce(); }
  produceOnDestParams(): void {}
}
export const DesktopTabLinksTap = new TabLinksTap();

// What a TARGET says about its desk, at the one place a target already
// composes the shell. Both are optional and both default to the full
// desktop's behavior: preset HUB, first desk floating.
export interface DesktopSetup {
  /** Optional container-responsive presentation; canonical desk records stay intact. */
  responsive?: LayoutFamily;
  /** Optional application chrome, with the standard Gryth sidebar available for debugging. */
  sidebar?: ApplicationSidebar;
  /**
   * This target's name, which is what its INTERIM stored desk is keyed by, so
   * the Gyld target and the full desktop keep separate desks in one browser
   * profile (./layoutStorageTap). Default `desktop`.
   */
  entry?: string;
  /** The pane preset every lock on this composition opens (default HUB). */
  foundation?: FoundationDef;
  /** Open desk 1 LOCKED on that preset, instead of floating windows. */
  locked?: boolean;
  /**
   * The tools desk 1 opens with, in the order they should be opened.
   *
   * A target whose windows ARE its purpose should not ask the reader to open
   * them first. They are opened through the SAME `Desktop.OpenTool` intent the
   * launcher invokes, so a booted window and a launched one are the same
   * window, docked by the same role. Naming any tool also means this desk is
   * not empty, so the shell's first-run Welcome window is not opened.
   */
  tools?: readonly DeskTool[];
  /**
   * Whether the INTERIM stored desk also keeps this desk's appearance — theme,
   * wallpaper, UI zoom and font scale — and seeds those grips from it at boot.
   * Default true. A target whose appearance lives elsewhere, a value in the
   * user's own zone (Glial appearance plan, Step 2.3), says false: the stored
   * desk then keeps the layout alone, so no browser's stale appearance is
   * seeded back over the user's.
   */
  persistAppearance?: boolean;
  /** Injected session persistence; omitted keeps browser-local persistence. */
  persistence?: (ports: DeskPorts, resetDefaults: () => void) => LayoutPersistence;
  /**
   * Hotkey chords this composition binds itself (G-5), in the plugin command
   * spelling (`Mod+Shift+I`). A plugin command on one of these, or on one of
   * the shell's own (`SHELL_HOTKEYS`), is listed but not bound: the host wins,
   * and the shell logs the conflict once.
   */
  reservedHotkeys?: readonly string[];
}

/**
 * One tool a desk opens with, and — when it is a SINK — the tool it is wired
 * to (`Desktop.OpenWired`'s relation, declared instead of clicked).
 *
 * A desk whose two windows are a selector and the view it drives must open
 * them wired, or the selector opens a second view on every pick because it
 * resolves no source to retarget. Declaring it here is the same wire the
 * chrome makes for a sink opened at runtime: the source's tab id lands on the
 * sink's tab record and `wireTabSource` makes the source's context a parent.
 */
export interface DeskTool extends ToolLink {
  /** The tool this one is opened WIRED to, named EARLIER in the same list. A
   *  tool that is not in the list ahead of this one wires nothing, because the
   *  tab it would name does not exist yet. */
  wiredTo?: ToolId;
}

// Lock desk 1 at composition time. A target whose desk IS its purpose
// should not make the reader find the lock button first. The adoption is
// the ordinary one — same openFoundation, same roles — so a boot-locked
// desk and a hand-locked one are the same desk.
function lockFirstDesk(): void {
  const list = DesktopWindowsTap.get();
  if (foundationOn(list, 1)) {
    return;
  }
  const out = openFoundation(
    list, 1, DesktopFoundationPresetTap.get(), {}, toolRoles(allTools(PluginRegistryTap.get())),
  );
  DesktopWindowsTap.set(out.list);
}

// One persistence session per composition root: a suite that composes a bare
// desk and then the target's calls `registerDesktopTaps` twice, and the stored
// desk must be restored once and written back by one writer. The first call's
// entry and appearance choice are the session's.
let persistence: LayoutPersistence | null = null;

function startPersistence(
  grok: Grok,
  entry: string,
  persistAppearance: boolean,
  setup?: DesktopSetup,
): LayoutPersistence {
  if (persistence === null) {
    const ports = deskPorts(grok, {
      current: DesktopCurrentTap, windows: DesktopWindowsTap, desktopIds: DesktopListTap,
      gridMemory: DesktopGridMemoryTap, preset: DesktopFoundationPresetTap,
      sidebarOpen: SidebarOpenTap, sidebarWidth: SidebarWidthTap,
    }, persistAppearance);
    persistence = setup?.persistence === undefined
      ? startLayoutPersistence(ports, { entry })
      : setup.persistence(ports, () => {
        DesktopCurrentTap.set(1);
        DesktopListTap.set([...DESKTOP_IDS]);
        DesktopWindowsTap.set(FIRST_RUN.list);
        DesktopGridMemoryTap.set({});
        SidebarOpenTap.set(true);
        SidebarWidthTap.set(200);
        DesktopFoundationPresetTap.set(setup.foundation ?? HUB);
        applySetup(setup);
      });
    ResetLayoutTap.set(persistence.reset);
  }
  return persistence;
}

const popoutTaps = new WeakMap<Grok, PopoutTap>();

export function registerDesktopTaps(grok: Grok, setup?: DesktopSetup) {
  grok.registerTap(ApplicationSidebarTap);
  grok.registerTap(DebugSidebarTap);
  grok.registerTap(ToggleLayoutTap);
  grok.registerTap(ReservedHotkeysTap);
  grok.registerTap(DesktopNamesTap);
  ApplicationSidebarTap.set(setup?.sidebar ?? null);
  ReservedHotkeysTap.set(setup?.reservedHotkeys ?? []);
  // publish the not-yet-converted builtin tools at the desktop's own
  // plugin grip — the chrome consumes that grip like any plugin consumer
  addEntry(DESKTOP_BUILTINS_PLUGIN, DESKTOP_BUILTINS);
  grok.registerTap(DesktopWindowsTap);
  grok.registerTap(DesktopFocusedTap);
  grok.registerTap(DesktopAttentionTap);
  grok.registerTap(WindowDragTap);
  grok.registerTap(DesktopCurrentTap);
  grok.registerTap(DesktopListTap);
  grok.registerTap(SidebarOpenTap);
  grok.registerTap(SidebarWidthTap);
  grok.registerTap(WindowMenuTap);
  const popup = popoutTaps.get(grok) ?? new PopoutTap(setup?.entry ?? DEFAULT_ENTRY, id => {
    DesktopWindowsTap.update(list => {
      const frame = list.find(w => w.tabs.some(tab => tab.id === id));
      return frame ? closeTab(list, frame.id, id) : list;
    });
  });
  popoutTaps.set(grok, popup);
  grok.registerTap(popup);
  grok.registerTap(DesktopOverviewTap);
  grok.registerTap(DeskSlideTap);
  grok.registerTap(AreaMenuTap);
  grok.registerTap(CanvasSizeTap);
  grok.registerTap(DesktopGridMemoryTap);
  grok.registerTap(DesktopFoundationPresetTap);
  grok.registerTap(TickerHoverTap);
  grok.registerTap(TickerBleedTap);
  grok.registerTap(ResetLayoutTap);
  grok.registerTap(OpenToolTap);
  grok.registerTap(OpenOnDesktopTap);
  grok.registerTap(RetargetTabTap);
  grok.registerTap(OpenWiredTap);
  grok.registerTap(OpenWiredPairTap);
  grok.registerTap(SetTabSourceTap);
  grok.registerTap(PinTabTap);
  grok.registerTap(DesktopTabLinksTap);
  // the target's desk, after the taps exist: the preset first, so a boot
  // lock opens the preset the target just named
  if (setup?.foundation !== undefined) {
    DesktopFoundationPresetTap.set(setup.foundation);
  }
  // Restore the selected persistence adapter BEFORE the rest of the setup: a stored desk is
  // the reader's own and the entry's `locked`/`tools` defaults are what a desk
  // opens with when there is no stored one. Browser-local storage is the
  // default; the Gyld composition injects the Glial session adapter.
  const persisted = startPersistence(
    grok, setup?.entry ?? DEFAULT_ENTRY, setup?.persistAppearance ?? true, setup,
  );
  if (!persisted.restored) {
    applySetup(setup);
  }
  persisted.initialize?.();
  const responsive = registerResponsive(grok, setup?.responsive, setup?.entry ?? DEFAULT_ENTRY,
    { windows: DesktopWindowsTap, focus: DesktopFocusedTap }, setup?.foundation);
  if (responsive) {
    const reset = ResetLayoutTap.get();
    ResetLayoutTap.set(() => { reset(); responsive.reset(true); });
  }
}

function applySetup(setup?: DesktopSetup): void {
  const tools = setup?.tools ?? [];
  if (tools.length > 0) {
    // The Welcome window is the shell's answer to a desktop with nothing on
    // it, and a desk that names its own tools is not that. Cleared BEFORE the
    // lock, so the preset is adopted onto the desk those tools land on rather
    // than onto the window they replace.
    DesktopWindowsTap.set([]);
  }
  if (setup?.locked === true) {
    lockFirstDesk();
  }
  // Through the launcher's own open path, so a booted window and a launched
  // one are the same window, docked by the same declared role. The tab id each
  // one lands on is read off the list BEFORE it opens (what `openWindow` will
  // assign), which is how `Desktop.OpenWiredPair` names a source that does not
  // exist yet, so a later tool in the list can be opened wired to it.
  const openedAs = new Map<ToolId, string>();
  for (const link of tools) {
    const tabId = nextTabId(DesktopWindowsTap.get());
    openToolAt(link, link.wiredTo === undefined ? undefined : openedAs.get(link.wiredTo));
    openedAs.set(link.toolId, tabId);
  }
}
