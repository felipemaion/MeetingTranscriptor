# Descobrir o seletor de "quem está falando" (Teams/Meet)

A captura de nomes pelo DOM (review/speakerAlignment.ts) precisa saber, a cada
instante, **qual participante está falando**. Cada plataforma marca o tile de
quem fala com um realce ("speaking ring") e expõe o nome em algum lugar. Esses
seletores mudam com frequência — este guia ajuda a descobri-los/validá-los no
DOM real e atualizar `extension/src/content/activeSpeaker/seletores.ts`.

## Como rodar

1. Entre numa reunião (Teams ou Meet) com **pelo menos 2 pessoas falando**.
2. Abra o DevTools (F12) → aba **Console**.
3. Cole o snippet abaixo e deixe rodando enquanto as pessoas falam.

```js
// 1. URL real DENTRO da reunião (mande pro dev — conserta a detecção do banner):
console.log('URL:', location.href)

// 2. Caça ao realce de fala: a cada 1s, mostra elementos cujo nome/atributo
//    sugere "falando", e tenta achar o nome do participante por perto.
setInterval(() => {
  const candidatos = [
    '[data-tid="voice-level-stream-outline"]',     // Teams (palpite)
    '[data-tid*="voice-level" i]',
    '[class*="speaking" i]',
    '[aria-label*="speaking" i]',
    '[class*="isSpeaking" i]',
  ]
  for (const sel of candidatos) {
    const els = document.querySelectorAll(sel)
    if (els.length) {
      console.log(`✓ "${sel}" → ${els.length} elemento(s)`) 
      const tile = els[0].closest('[data-tid^="participant"], [data-participant-id]') || els[0]
      console.log('   tile:', tile?.getAttribute('data-tid') || tile?.getAttribute('data-participant-id'))
      console.log('   aria-label do tile:', tile?.getAttribute('aria-label'))
      console.log('   texto do tile:', tile?.textContent?.trim().slice(0, 60))
    }
  }
}, 1000)
```

## O que mandar pro dev

- A **URL** impressa (pode ofuscar IDs com `X`).
- Qual `candidato` imprimiu `✓` **só quando a pessoa estava falando** (e sumiu
  quando parou) — esse é o seletor do realce de fala.
- O `data-tid`/`data-participant-id` do tile e onde apareceu o **nome** (no
  `aria-label`, no `textContent`, ou num filho).

Com isso, ajusta-se `TEAMS`/`MEET` em `seletores.ts` (3 campos: `falandoAgora`,
`tileAncestor`, `nomeSeletor`/`nomeAtributo`). O mecanismo de extração já está
testado — só falta o seletor certo.
