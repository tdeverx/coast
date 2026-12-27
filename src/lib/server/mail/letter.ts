/** Everything Coast writes: a few lines, a code or a link, and why it came. */
export type Letter = { subject: string; lines: string[]; code?: string; link?: { text: string; href: string }; after?: string };

const safe = (text: string) => text.replace(/[&<>"']/g, (sign) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[sign]!);

/** As plain words and as a page. Neither loads anything from anywhere. */
export function letterParts({ lines, code, link, after }: Letter): { text: string; html: string } {
  const text = [...lines, code, link && `${link.text}: ${link.href}`, after].filter(Boolean).join('\n\n') + '\n';
  const html = `<!doctype html><html><body style="font:16px/1.5 system-ui,sans-serif;margin:32px;max-width:32em">${lines.map((line) => `<p>${safe(line)}</p>`).join('')}${
    code ? `<p style="font-size:28px;letter-spacing:.15em"><b>${safe(code)}</b></p>` : ''}${link ? `<p><a href="${safe(link.href)}">${safe(link.text)}</a></p>` : ''}${after ? `<p style="color:#666">${safe(after)}</p>` : ''}</body></html>`;
  return { text, html };
}
