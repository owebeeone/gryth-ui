// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { PanelDrag, SplitDrag } from './interaction';
import { initialArrangement, LayoutVariant, PanelPlacement } from './model';
import { areaRects } from '../ops';
import { cancelPointerInteractions } from '../pointerInteraction';
import type { ResponsiveController, ResponsiveSnapshot } from './runtime';
const variant = new LayoutVariant('wide', 0, { layout: { id: 'main', size: 1 }, designate: {}, fallback: 'main' });
const family = { id: 'fixture', variants: [variant] };
const views = [{ id: 'a', facet: 'editor', frameId: 'w' }, { id: 'b', facet: 'help', frameId: 'x' }];
const arrangement = initialArrangement(variant, views, {});
const state: ResponsiveSnapshot = { variant, family, views, arrangement, rects: areaRects(arrangement.tree, { x: 0, y: 0, w: 800, h: 600 }) };
const pointer = (pointerId: number, clientX: number, clientY = 300) => ({ pointerId, clientX, clientY });
function canvas() {
  const el = document.createElement('div');
  Object.defineProperties(el, { offsetWidth: { value: 800 }, offsetHeight: { value: 600 } });
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600 } as DOMRect);
  return el;
}
it('previews the same edge split as the menu and commits only once on release', () => {
  const el = canvas(); let result = arrangement;
  const move = vi.fn((id, target, placement: PanelPlacement) => { result = placement.apply(result, id, target); });
  const showPreview = vi.fn();
  const actions = { move, showPreview, canEditGroup: () => true, cancelDrag: () => drag.cancel() } as unknown as ResponsiveController;
  const drag = new PanelDrag(actions, 'a', pointer(1, 400), el, el);
  drag.move(pointer(1, 790), state);
  expect(showPreview).toHaveBeenCalledWith({ x: 400, y: 0, w: 400, h: 600 }, expect.objectContaining({ tab: 'a', destination: 'Split right' }));
  expect(move).not.toHaveBeenCalled();
  drag.end(pointer(1, 790));
  expect(move).toHaveBeenCalledOnce();
  expect(Object.values(result.groups)).toEqual(Object.values(PanelPlacement.right.apply(arrangement, 'a', 'main').groups));
});
it('tracks the panel over unavailable space and previews a valid tab join', () => {
  const el = canvas();
  const split = PanelPlacement.right.apply(arrangement, 'b', 'main');
  const splitState = { ...state, arrangement: split, rects: areaRects(split.tree, { x: 0, y: 0, w: 800, h: 600 }) };
  const showPreview = vi.fn(), move = vi.fn();
  const actions = { move, showPreview, canEditGroup: () => true, cancelDrag: () => drag.cancel() } as unknown as ResponsiveController;
  const drag = new PanelDrag(actions, 'a', pointer(1, 100), el, el);
  drag.move(pointer(1, 200), splitState);
  expect(showPreview).toHaveBeenLastCalledWith(undefined, expect.objectContaining({ tab: 'a', x: 212, y: 312 }));
  drag.move(pointer(1, 600), splitState);
  expect(showPreview).toHaveBeenLastCalledWith(expect.objectContaining({ x: 400, w: 400 }), expect.objectContaining({ tab: 'a', destination: 'Join tabs' }));
  drag.end(pointer(1, 600));
  expect(move).toHaveBeenCalledOnce();
  expect(move.mock.calls[0][2]).toBe(PanelPlacement.merge);
});
it('cancels panel movement on a second pointer, capture loss, blur or coordinate change', () => {
  for (const cancel of [
    (el: HTMLElement) => { const e = new Event('pointerdown', { bubbles: true }); Object.assign(e, { pointerId: 2 }); el.ownerDocument.dispatchEvent(e); },
    (el: HTMLElement) => { const e = new Event('lostpointercapture'); Object.assign(e, { pointerId: 1 }); el.dispatchEvent(e); },
    () => window.dispatchEvent(new Event('blur')),
    () => cancelPointerInteractions(),
  ]) {
    const el = canvas(), move = vi.fn();
    const actions = { move, showPreview: vi.fn(), canEditGroup: () => true, cancelDrag: () => drag.cancel() } as unknown as ResponsiveController;
    const drag = new PanelDrag(actions, 'a', pointer(1, 400), el, el);
    drag.move(pointer(1, 790), state); cancel(el); drag.end(pointer(1, 790));
    expect(move).not.toHaveBeenCalled();
  }
});
it('rejects fitted groups and reevaluates the release position', () => {
  const el = canvas(), move = vi.fn(), showPreview = vi.fn();
  let editable = false;
  const actions = { move, showPreview, canEditGroup: () => editable, cancelDrag: () => drag.cancel() } as unknown as ResponsiveController;
  const drag = new PanelDrag(actions, 'a', pointer(1, 400), el, el);
  drag.move(pointer(1, 790), state);
  expect(showPreview).toHaveBeenLastCalledWith(undefined, expect.not.objectContaining({ destination: expect.anything() }));
  editable = true;
  drag.move(pointer(1, 790), state);
  drag.end(pointer(1, 900), state);
  expect(move).not.toHaveBeenCalled();
});
it('commits a splitter at its release position', () => {
  const el = canvas(), resize = vi.fn();
  const actions = { resize, previewResize: vi.fn(), cancelDrag: () => drag.cancel() } as unknown as ResponsiveController;
  const drag = new SplitDrag(actions, pointer(1, 400), el, 'root', 0, 'row', 50, 50, 800, 180, 1);
  drag.move(pointer(1, 480));
  drag.end(pointer(1, 560));
  expect(resize).toHaveBeenCalledWith('root', 0, 70, 30);
});
it('keeps splitter movement provisional and respects minimum widths', () => {
  const el = canvas(), resize = vi.fn(), previewResize = vi.fn();
  const actions = { resize, previewResize, cancelDrag: () => drag.cancel() } as unknown as ResponsiveController;
  const drag = new SplitDrag(actions, pointer(1, 400), el, 'root', 0, 'row', 50, 50, 800, 180, 1);
  drag.move(pointer(1, 799));
  expect(previewResize).toHaveBeenLastCalledWith('root', 0, 77.5, 22.5);
  expect(resize).not.toHaveBeenCalled();
  cancelPointerInteractions(); drag.end(pointer(1, 799));
  expect(resize).not.toHaveBeenCalled();
});

it('selects on tap but drags an inactive tab without selecting it first', () => {
  const el = canvas(), select = vi.fn(), move = vi.fn();
  const actions = { select, move, showPreview: vi.fn(), canEditGroup: () => true,
    cancelDrag: () => drag.cancel() } as unknown as ResponsiveController;
  let drag = new PanelDrag(actions, 'b', pointer(1, 350), el, el);
  drag.end(pointer(1, 353), state);
  expect(select).toHaveBeenCalledWith('b');
  expect(move).not.toHaveBeenCalled();
  select.mockClear();
  drag = new PanelDrag(actions, 'b', pointer(1, 350), el, el);
  drag.move(pointer(1, 790), state);
  drag.end(pointer(1, 790), state);
  expect(move).toHaveBeenCalledWith('b', 'main', PanelPlacement.right);
  expect(select).not.toHaveBeenCalled();
  drag = new PanelDrag(actions, 'b', pointer(1, 350), el, el);
  drag.move(pointer(1, 750), state);
  drag.end(pointer(1, 350), state);
  expect(move).toHaveBeenCalledOnce();
  expect(select).not.toHaveBeenCalled();
});
