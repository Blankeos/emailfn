const escapeHtml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")

const TAG = /<!--[\s\S]*?-->|<\/?[\w!-]+(?:"[^"]*"|'[^']*'|[^"'>])*>/g

/** Fades the markup so the words stand out. Returns HTML that is safe to insert. */
export function highlightHtml(source: string) {
  let html = ""
  let end = 0
  for (const match of source.matchAll(TAG)) {
    const words = escapeHtml(source.slice(end, match.index))
    html += `${words}<span class="text-muted-foreground">${escapeHtml(match[0])}</span>`
    end = match.index + match[0].length
  }
  return html + escapeHtml(source.slice(end))
}
