import { createPortal } from 'react-dom';
import { useGrip } from '@owebeeone/grip-react';
import { allTools, grok, GRYTH_READ_ONLY, PLUGIN_REGISTRY } from '@grythjs/plugin-api';
import { DESKTOP_WINDOWS, type TabRecord } from './grips.desktop';
import { resolveTool } from './facets';
import { tabContextFor, wireTabSource, unwireTab } from './tabContexts';
import { ToolBody } from './ToolBody';
import { POPOUT_ACTIONS, POPOUT_ERROR, POPOUT_TABS } from './popouts';

export function PopoutButton({ id, label, menu, done }: {
  id: string; label: string; menu?: boolean; done?: () => void;
}) {
  const actions = useGrip(POPOUT_ACTIONS);
  const out = useGrip(POPOUT_TABS)?.has(id);
  const readOnly = useGrip(GRYTH_READ_ONLY);
  const text = out ? 'Dock back' : 'Open in new window';
  return <button className="gryth-popout" disabled={!id || !actions || readOnly} title={text}
    aria-label={menu ? text : text + ': ' + label}
    onMouseDown={event => event.stopPropagation()}
    onClick={event => {
      if (out) { actions?.dock(id); }
      else { actions?.open(id, label, event.currentTarget); }
      done?.();
    }}>{menu ? text : <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M7 3H2v11h11V9M7 9l7-7" /><path d={out ? 'M7 3v6h6' : 'M8 2h6v6'} />
    </svg>}</button>;
}

export function PopoutNotice() {
  const error = useGrip(POPOUT_ERROR);
  const actions = useGrip(POPOUT_ACTIONS);
  return error ? <div role="alert" className="gryth-popup-error">{error}
    <button onClick={() => actions?.dismiss()}>Dismiss</button>
  </div> : null;
}

export function HostedTool({ tab }: {tab: TabRecord}) {
  const windows = useGrip(DESKTOP_WINDOWS) ?? [];
  const defs = allTools(useGrip(PLUGIN_REGISTRY));
  const def = resolveTool(defs, tab.facet);
  const context = tabContextFor(grok, tab.id, def, tab.params);
  const source = windows.flatMap(w => w.tabs).find(t => t.id === tab.source);
  if (source) {
    wireTabSource(tab.id, source.id, tabContextFor(grok, source.id, resolveTool(defs, source.facet), source.params));
  } else { unwireTab(tab.id); }
  const actions = useGrip(POPOUT_ACTIONS);
  const tool = <ToolBody grok={grok} context={context} def={def} tabId={tab.id} params={tab.params} />;
  if (!actions || typeof document === 'undefined') { return tool; }
  const slot = actions.slot(tab.id);
  return <>
    <div style={{display:'contents'}} ref={slot.bind} />
    {createPortal(tool,slot.host,tab.id)}
  </>;
}
