interface Bounds { left: number; top: number; width: number; height: number }

function measure(w: Window): Bounds | undefined {
  try {
    if (w.closed || w.document.fullscreenElement || !w.innerWidth || !w.innerHeight) { return; }
    return { left: w.screenX, top: w.screenY, width: w.innerWidth, height: w.innerHeight };
  } catch { return; }
}

// Local to this browser session. Do not replicate monitor coordinates with
// the desktop. Tab ids can be reused, so include the tool in the key.
export class PopupGeometry {
  private last?: Bounds;
  constructor(private readonly key: string) {
    try {
      const b = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (b && [b.left,b.top,b.width,b.height].every(Number.isSafeInteger) && b.width > 0 && b.height > 0) {
        this.last = b;
      }
    } catch { /* Storage is optional. */ }
  }
  remember(w: Window) {
    const b = measure(w);
    if (!b || JSON.stringify(b) === JSON.stringify(this.last)) { return; }
    this.last = b;
    try { sessionStorage.setItem(this.key, JSON.stringify(b)); } catch { /* Keep in memory. */ }
  }
  features(parent: Window, siblings: Window[]) {
    const screen = parent.screen as Screen & {availLeft?:number; availTop?:number};
    const x = screen.availLeft ?? 0;
    const y = screen.availTop ?? 0;
    const sw = screen.availWidth || parent.outerWidth || 1280;
    const sh = screen.availHeight || parent.outerHeight || 900;
    const width = this.last?.width ?? Math.min(900, Math.max(320, sw - 128));
    const height = this.last?.height ?? Math.min(680, Math.max(240, sh - 160));
    const others = siblings.map(measure).filter((b): b is Bounds => !!b);
    // Request the actual saved coordinates, even on a secondary screen.
    // The browser decides which monitor and work area are permitted.
    let left = this.last?.left ?? parent.screenX + 40;
    let top = this.last?.top ?? parent.screenY + 40;
    const maxX = Math.max(x, x + sw - width - 16);
    const maxY = Math.max(y, y + sh - height - 64);
    if (!this.last) {
      left = Math.max(x, Math.min(maxX, left));
      top = Math.max(y, Math.min(maxY, top));
    }
    for (let i = 0; i < 32 && others.some(b => Math.abs(b.left-left)<32 && Math.abs(b.top-top)<32); i++) {
      left = left + 40 > maxX ? x : left + 40;
      top = top + 40 > maxY ? y : top + 40;
    }
    return `popup,width=${width},height=${height},left=${left},top=${top},resizable=yes`;
  }
}
