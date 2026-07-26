function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function inline(s: string): string {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
}

function cells(line: string): string[] {
  return line.replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map(c => c.trim())
}

function renderTable(lines: string[]): string {
  // Linha 2 é o separador (|---|---|); cabeçalho antes, corpo depois.
  const temSeparador = cells(lines[1] ?? '').every(c => /^:?-+:?$/.test(c))
  const [cab, corpo] = temSeparador ? [lines[0], lines.slice(2)] : [null, lines]
  const tr = (l: string, tag: 'th' | 'td') =>
    `<tr>${cells(l).map(c => `<${tag}>${inline(c)}</${tag}>`).join('')}</tr>`
  const thead = cab ? `<thead>${tr(cab, 'th')}</thead>` : ''
  return `<table>${thead}<tbody>${corpo.map(l => tr(l, 'td')).join('')}</tbody></table>`
}

function renderBlock(block: string): string {
  const lines = block.split('\n')
  if (lines[0] === '---') return '<hr>'
  // Cabeçalho: emite o título e processa o RESTO do bloco (conteúdo logo abaixo,
  // sem linha em branco) como um novo bloco — senão o conteúdo era descartado.
  const cab = lines[0].match(/^(#{1,3}) (.*)$/)
  if (cab) {
    const nivel = cab[1].length
    const header = `<h${nivel}>${inline(cab[2])}</h${nivel}>`
    const resto = lines.slice(1).join('\n').trim()
    return resto ? `${header}\n${renderBlock(resto)}` : header
  }
  if (lines.length >= 2 && lines.every(l => l.startsWith('|'))) {
    return renderTable(lines)
  }
  if (lines.every(l => l.startsWith('- '))) {
    return `<ul>${lines.map(l => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`
  }
  if (lines.every(l => /^\d+\. /.test(l))) {
    return `<ol>${lines.map(l => `<li>${inline(l.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`
  }
  return `<p>${lines.map(inline).join('<br>')}</p>`
}

export function markdownToHtml(md: string): string {
  return md.trim().split(/\n{2,}/).map(renderBlock).join('\n')
}
