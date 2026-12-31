// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { GripProvider, createAtomValueTap, useGrip } from '@owebeeone/grip-react';
import { addEntry, defineGrip, grok, GRYTH_READ_ONLY, PluginRegistryTap } from '@grythjs/plugin-api';
import { expect, it, vi } from 'vitest';
import { registerDesktopTaps, CanvasSizeTap, DesktopWindowsTap } from './taps.desktop';
import { LayoutVariant } from './responsive/model';
import ResponsiveWorkspace from './responsive/ResponsiveWorkspace';
import { PopoutNotice } from './Popout';

const value = defineGrip<string>('Test.Popouts.Value');
const counter = createAtomValueTap(value, {initial:'original'});
function Counter() {
  return <button className="counter" onClick={() => counter.set('clicked')}>{useGrip(value)}</button>;
}

it('keeps the same plugin, handles blocked opens, distinguishes Dock back from closing a window', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  const locked = createAtomValueTap(GRYTH_READ_ONLY, {initial:false});
  grok.registerTap(locked);
  grok.registerTap(PluginRegistryTap);
  addEntry(defineGrip('Test.Popouts'), {tools:{
    count:{label:'Count',defaultSize:{w:400,h:300},windowComponent:Counter,tabTaps:()=>[counter]},
    second:{label:'Second',defaultSize:{w:400,h:300},windowComponent:()=><p>Second view</p>},
  }});
  const variant = new LayoutVariant('single',0,{layout:{id:'main',size:1},designate:{},fallback:'main'});
  registerDesktopTaps(grok,{entry:'popouts',tools:[{toolId:'count'},{toolId:'second'}],
    responsive:{id:'test',variants:[variant]}});
  CanvasSizeTap.set({w:1000,h:700});
  const viewport = document.createElement('meta');
  viewport.name = 'viewport';
  viewport.content = 'width=device-width, initial-scale=1';
  document.head.append(viewport);
  const parent = document.createElement('div');
  parent.className = 'desktop';
  const frame = document.createElement('iframe');
  document.body.append(parent,frame);
  const child = frame.contentWindow!;
  const close = vi.spyOn(child,'close').mockImplementation(()=>{});
  const popup = vi.spyOn(window,'open').mockReturnValueOnce(null).mockReturnValue(child);
  const root = createRoot(parent);
  const step = (fn:()=>void) => act(async ()=>{ fn(); grok.flush(); });
  const find = (selector:string) => parent.querySelector<HTMLButtonElement>(selector)!;
  try {
    await step(()=>root.render(<GripProvider grok={grok}><ResponsiveWorkspace/><PopoutNotice/></GripProvider>));
    const count = find('.counter');
    const tab = () => find('[role=tab][title=Count]');
    const before = JSON.stringify(DesktopWindowsTap.get());
    const open = async () => {
      await step(()=>tab().dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})));
      await step(()=>find('.responsive-menu .gryth-popout').click());
    };
    await open();
    expect(find('[role=alert]').textContent).toContain('Allow pop-ups');
    expect(find('.counter')).toBe(count);
    await open();
    expect(child.document.querySelector('.counter')).toBe(count);
    expect(child.document.querySelector('meta[name="viewport"]')?.getAttribute('content')).toBe(viewport.content);
    expect(child.document.body.style.overflow).toBe('');
    expect(tab()).toBeNull();
    expect(find('[role=tab][title=Second]').getAttribute('aria-selected')).toBe('true');
    await step(()=>count.click());
    expect(count.textContent).toBe('clicked');
    Object.defineProperties(child, {
      screenX:{value:270}, screenY:{value:170}, innerWidth:{value:810}, innerHeight:{value:530},
    });
    await step(()=>child.document.querySelector('button')!.click());
    expect(find('.counter')).toBe(count);
    expect(JSON.stringify(DesktopWindowsTap.get())).toBe(before);
    await open();
    expect(popup.mock.calls.at(-1)?.[2]).toContain('width=810,height=530,left=270,top=170');
    await step(()=>child.document.querySelector('button')!.click());
    expect(find('.counter')).toBe(count);
    await open();
    Object.defineProperty(child, 'closed', {value:true, configurable:true});
    await act(async () => {
      child.dispatchEvent(new Event('pagehide'));
      await new Promise(resolve => setTimeout(resolve, 100));
      grok.flush();
    });
    expect(tab()).toBeNull();
    expect(find('.counter')).toBeNull();
    expect(find('[role=tab][title=Second]')).toBeTruthy();
    expect(close).toHaveBeenCalledTimes(2);
    expect(child.document.querySelector('.counter')).toBeNull();
    expect(popup).toHaveBeenCalledTimes(4);
  } finally {
    await step(()=>root.unmount());
    vi.restoreAllMocks();
    viewport.remove(); parent.remove(); frame.remove(); vi.unstubAllGlobals();
  }
});
