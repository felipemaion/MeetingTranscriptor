import { describe, it, expect } from 'vitest'
import { markdownToHtml } from '../../src/review/markdownToHtml'

describe('markdownToHtml', () => {
  it('renderiza cabeçalhos por nível', () => {
    expect(markdownToHtml('# A')).toBe('<h1>A</h1>')
    expect(markdownToHtml('## B')).toBe('<h2>B</h2>')
    expect(markdownToHtml('### C')).toBe('<h3>C</h3>')
  })

  it('NÃO descarta o conteúdo logo abaixo do cabeçalho (mesmo bloco)', () => {
    // Bug real: seção "## Título\nconteúdo" sem linha em branco perdia o conteúdo.
    const html = markdownToHtml('## Objetivo\nDiscutir o orçamento.')
    expect(html).toContain('<h2>Objetivo</h2>')
    expect(html).toContain('Discutir o orçamento.')
  })

  it('cabeçalho seguido de lista no mesmo bloco mantém os itens', () => {
    const html = markdownToHtml('## Tarefas\n- Fazer X\n- Fazer Y')
    expect(html).toContain('<h2>Tarefas</h2>')
    expect(html).toContain('<ul><li>Fazer X</li><li>Fazer Y</li></ul>')
  })

  it('lista e parágrafo simples continuam funcionando', () => {
    expect(markdownToHtml('- um\n- dois')).toBe('<ul><li>um</li><li>dois</li></ul>')
    expect(markdownToHtml('texto simples')).toBe('<p>texto simples</p>')
  })

  it('aplica negrito/itálico inline e separador', () => {
    expect(markdownToHtml('**forte** e *leve*')).toBe('<p><strong>forte</strong> e <em>leve</em></p>')
    expect(markdownToHtml('---')).toBe('<hr>')
  })

  it('escapa HTML do conteúdo', () => {
    expect(markdownToHtml('## <script>')).toContain('<h2>&lt;script&gt;</h2>')
  })
})
