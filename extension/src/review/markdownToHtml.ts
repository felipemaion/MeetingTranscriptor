function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function inline(s: string): string {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
}

export function markdownToHtml(md: string): string {
  const blocks = md.trim().split(/\n{2,}/)
  return blocks.map(block => {
    const lines = block.split('\n')
    if (lines[0] === '---') return '<hr>'
    if (lines[0].startsWith('### ')) return `<h3>${inline(lines[0].slice(4))}</h3>`
    if (lines[0].startsWith('## ')) return `<h2>${inline(lines[0].slice(3))}</h2>`
    if (lines[0].startsWith('# ')) return `<h1>${inline(lines[0].slice(2))}</h1>`
    if (lines.every(l => l.startsWith('- '))) {
      return `<ul>${lines.map(l => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`
    }
    if (lines.every(l => /^\d+\. /.test(l))) {
      return `<ol>${lines.map(l => `<li>${inline(l.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`
    }
    return `<p>${lines.map(inline).join('<br>')}</p>`
  }).join('\n')
}
