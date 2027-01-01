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

export const decimal = (v, digits = 1) => v.toFixed(digits).replace(/\.0+$/, '').replace('.', ',');
