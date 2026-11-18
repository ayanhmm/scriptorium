// Helper put in front of every clip script (make-videos.py joins them). It draws a cursor and a caption inside the page, and
// takes one picture per step; the clip is those pictures in order. A frame named f012h8 is picture 12, shown for 8 ticks.
const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const T = window.__tlTest;
let N = 0, CX = 0, CY = 0;
const frame = async (hold = 1) => { N++; await T.snap('f' + String(N).padStart(3, '0') + 'h' + hold); };
const st = document.createElement('style');
st.textContent = '#toast{display:none!important} #__cur{position:fixed;z-index:2147483647;pointer-events:none;width:26px;height:26px;left:0;top:0;filter:drop-shadow(0 2px 3px rgba(0,0,0,.55))} #__cap{position:fixed;z-index:2147483647;pointer-events:none;left:50%;bottom:22px;transform:translateX(-50%);max-width:86%;padding:11px 20px;border-radius:999px;background:rgba(14,14,24,.92);color:#fff;font:600 17px/1.3 system-ui,-apple-system,sans-serif;border:1px solid rgba(255,255,255,.22);box-shadow:0 8px 30px rgba(0,0,0,.5);text-align:center} #__rip{position:fixed;z-index:2147483646;pointer-events:none;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;border:3px solid #7fb0ff;background:rgba(127,176,255,.28)}';
document.head.appendChild(st);
const cur = document.createElement('div'); cur.id = '__cur';
cur.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 9.5-6.5 1.4 3.6 6.8-2.9 1.5-3.6-6.8L5 18z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
document.body.appendChild(cur);
const cap = document.createElement('div'); cap.id = '__cap'; document.body.appendChild(cap);
const caption = t => { cap.textContent = t; cap.style.display = t ? '' : 'none'; };
const place = (x, y) => { CX = x; CY = y; cur.style.transform = 'translate(' + (x - 4) + 'px,' + (y - 2) + 'px)'; };
const glide = async (x, y, steps = 6) => { const x0 = CX, y0 = CY; for (let i = 1; i <= steps; i++) { const t = i / steps, e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; place(x0 + (x - x0) * e, y0 + (y - y0) * e); await wait(30); await frame(); } };
const centre = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const ripple = (x, y) => { let r = q('#__rip'); if (!r) { r = document.createElement('div'); r.id = '__rip'; document.body.appendChild(r); } r.style.left = x + 'px'; r.style.top = y + 'px'; };
const unripple = () => { const r = q('#__rip'); if (r) r.remove(); };
const clickAt = (x, y) => { const el = document.elementFromPoint(x, y); if (el) ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(t => el.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, { bubbles: true, clientX: x, clientY: y, button: 0, pointerId: 3 }))); };
const press = async (el, then, hold = 2) => { const [x, y] = centre(el); await glide(x, y, 6); ripple(x, y); if (then) then(); await wait(350); await frame(hold); unripple(); };
const closeDetail = () => { const b = q('#dHead button[aria-label="Close details"]'); if (b) b.click(); };
const castRow = n => qa('#cast .crow').find(r => r.querySelector('.nm').textContent === n);
place(window.innerWidth * 0.78, window.innerHeight * 0.62);
