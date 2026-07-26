import { markdownToHtml } from './markdownToHtml'

interface Props {
  markdown: string
}

function buildHtmlPage(md: string, html: string): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>Ata da Reunião</title>
<style>
body{font-family:system-ui,sans-serif;max-width:800px;margin:40px auto;padding:0 20px;line-height:1.6;color:#1a1a1a}
h1,h2,h3{margin:1.2em 0 0.4em}
ul,ol{padding-left:1.5em}
li{margin:0.2em 0}
p{margin:0.6em 0}
hr{border:none;border-top:1px solid #e5e7eb;margin:1em 0}
table{border-collapse:collapse;width:100%;margin:0.8em 0;font-size:0.95em}
th,td{border:1px solid #d1d5db;padding:6px 10px;text-align:left}
th{background:#f3f4f6}
</style>
</head>
<body>${html}</body>
</html>`
}

function downloadFile(content: string, filename: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = filename
  a.click()
}

export default function MinutesView({ markdown }: Props) {
  const html = markdownToHtml(markdown)

  return (
    <section className="minutes-view" aria-label="Ata da reunião">
      <div className="minutes-actions">
        <button onClick={() => navigator.clipboard.writeText(markdown)}>
          Copiar
        </button>
        <button onClick={() => downloadFile(markdown, 'ata.md', 'text/markdown')}>
          Baixar .md
        </button>
        <button onClick={() => downloadFile(buildHtmlPage(markdown, html), 'ata.html', 'text/html')}>
          Baixar .html
        </button>
        <button onClick={() => window.print()}>
          PDF
        </button>
      </div>
      <div
        className="minutes-content"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </section>
  )
}
