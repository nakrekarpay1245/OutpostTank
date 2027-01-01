// Tiny DOM helpers shared by the interface modules.

/** writer that only touches the DOM when a value actually changes (safe to call every frame) */
export function createWriter() {
  const cache = new WeakMap();
  const put = (node, key, value, apply) => {
    let c = cache.get(node);
    if (!c) cache.set(node, c = {});
    if (c[key] === value) return;
    c[key] = value;
    apply(value);
  };
  return {
    text: (n, v) => put(n, 'text', v, x => { n.textContent = x; }),
    html: (n, v) => put(n, 'html', v, x => { n.innerHTML = x; }),
    style: (n, k, v) => put(n, `s:${k}`, v, x => { n.style.setProperty(k, x); }),
    attr: (n, k, v) => put(n, `a:${k}`, v, x => { n.setAttribute(k, x); }),
    cls: (n, k, v) => put(n, `c:${k}`, !!v, x => { n.classList.toggle(k, x); }),
    show: (n, v) => put(n, 'show', !!v, x => { n.hidden = !x; }),
  };
}

/** restart a CSS animation that is bound to a class */
export function replay(node, name) {
  node.classList.remove(name);
  void node.offsetWidth;
  node.classList.add(name);
}

/** one easing for every gold counter, up or down: quick at first, settling onto the value */
export function roll(shown, target, dt) {
  const d = target - shown, step = Math.max(dt * 20, Math.abs(d) * dt * 6);
  return Math.abs(d) <= step ? target : shown + Math.sign(d) * step;
}

/** one format for every waiting time: "45 sn" under a minute, "2:30" above */
export function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return s < 60 ? `${s} sn` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const decimal = (v, digits = 1) => v.toFixed(digits).replace(/\.0+$/, '').replace('.', ',');
