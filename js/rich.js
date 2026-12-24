// Bold, italic, underline, highlight, sub/superscript. Everything else is dropped, so text from
// links, files and backups cannot carry scripts or styles into the page.
import { escapeHtml } from './text.js';

const TAGS = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', SUB: 'sub', SUP: 'sup', MARK: 'mark' };
const BLOCK = new Set(['DIV', 'P', 'LI', 'TR', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'BLOCKQUOTE']);

function walk(node, out) {
  for (const n of node.childNodes) {
    if (n.nodeType === 3) {
      const t = n.nodeValue.replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, '');
      out.html += escapeHtml(t);
      out.text += t;
      continue;
    }
    if (n.nodeType !== 1) continue;
    const name = n.nodeName;
    if (name === 'SCRIPT' || name === 'STYLE' || name === 'TEMPLATE') continue;
    if (name === 'BR') {
      out.html += '<br>';
      out.text += '\n';
      continue;
    }
    if (BLOCK.has(name) && out.text && !out.text.endsWith('\n')) {
      out.html += '<br>';
      out.text += '\n';
    }
    const st = n.style || {};
    const open = [];
    if (TAGS[name]) open.push(TAGS[name]);
    if (name === 'SPAN' || name === 'FONT') {
      if (/bold|[6-9]00/.test(st.fontWeight)) open.push('b');
      if (st.fontStyle === 'italic') open.push('i');
      if (/underline/.test(`${st.textDecoration} ${st.textDecorationLine}`)) open.push('u');
      if (st.backgroundColor && !/transparent|rgba\(0, 0, 0, 0\)|^(?:rgb\(255, 255, 255\)|white|initial|inherit)$/.test(st.backgroundColor)) open.push('mark');
    }
    if (open.length) out.rich = true;
    out.html += open.map((t) => `<${t}>`).join('');
    walk(n, out);
    out.html += open.reverse().map((t) => `</${t}>`).join('');
  }
}

/** Returns { html, text }. html is '' when there is no formatting to keep. */
export function cleanRich(input) {
  const doc = new DOMParser().parseFromString(`<body>${input}</body>`, 'text/html');
  return cleanNode(doc.body);
}
export function cleanNode(node) {
  const out = { html: '', text: '', rich: false };
  walk(node, out);
  const text = out.text.replace(/\n+$/, '');
  const html = out.html.replace(/(?:<br>)+$/, '').replace(/<(b|i|u|sub|sup|mark)><\/\1>/g, '');
  return { text: text.trim() ? text : '', html: out.rich && text.trim() && /<(?:b|i|u|sub|sup|mark)>/.test(html) ? html : '' };
}
