# MeetingTranscriptor — Extensão Chrome

Extensão Manifest V3 que **grava o áudio de reuniões** (Google Meet, Microsoft
Teams, Zoom web), envia para o backend local transcrever com **identificação de
falantes** e abre uma página de **revisão** com player sincronizado, edição de
nomes e geração de **ata**.

> O áudio nunca sai da sua máquina: a transcrição roda no backend local
> (`server/`) e a ata usa o **Claude CLI** da sua assinatura (sem API key).

## Pré-requisitos

- Backend rodando em `http://127.0.0.1:8765` (veja `server/README.md`).
- Node 18+ (para buildar a extensão).
- Para a ata: `claude` CLI instalado e autenticado.

## Build e instalação

```bash
cd extension
npm install
npm run build      # gera dist/
```

No Chrome: `chrome://extensions` → ativar **Modo do desenvolvedor** →
**Carregar sem compactação** → selecionar a pasta `extension/dist/`.

> Dica: para conceder o microfone, clique no ícone da extensão →
> **🎤 Permitir microfone** (abre uma aba dedicada; o popup fecharia o prompt).

## Como usar

1. Abra uma reunião suportada (Meet/Teams/Zoom). O ícone mostra **REC?** quando
   detecta uma reunião sem gravação ativa.
2. Clique no ícone → **⏺ Gravar** (o Chrome exige um clique para capturar a aba).
3. Durante a reunião aparece um preview ao vivo (texto provisório, sem falantes).
4. A gravação para sozinha quando a aba é fechada ou sai da URL da reunião — ou
   clique em **⏹ Parar**. A página de **revisão** abre com a gravação.
5. Na revisão: **Transcrever** (passe final diarizado), renomear falantes,
   clicar numa fala para tocar o trecho, **Gerar ata**, exportar.

### Biblioteca de reuniões (persistência)

- Ícone → **📁 Minhas Reuniões** abre a lista de todas as gravações.
- Transcrição, ata e nomes de falantes ficam **salvos**: ao reabrir uma reunião,
  aparecem direto (sem precisar transcrever de novo).
- **Renomear a reunião**: clique no título na revisão (persiste e atualiza a lista).
- **Baixar áudio**: botão na revisão exporta o `.webm` gravado (o áudio fica no
  IndexedDB do navegador, não em uma pasta do disco).

## Arquitetura (resumo)

```
src/
├── background/      service worker: detecção por URL, ciclo de gravação,
│                    auto-stop por eventos de aba, badge, offscreen
├── offscreen/       captura real: tabCapture + mic → Web Audio → MediaRecorder
├── content/         confirma call ativa na página
├── popup/           Gravar/Parar, permitir microfone, "Minhas Reuniões"
├── permission/      aba dedicada para conceder o microfone
└── review/          app React: player, transcrição, falantes, ata, exportações
```

- **Storage** (IndexedDB `mtt`, store `recordings`): `getRecording`,
  `listRecordings`, `saveRecording`, `patchRecording`. Campos opcionais
  `transcript` e `summary` guardam a transcrição diarizada e a ata. Ver
  `docs/CONTRACTS.md` §3.
- **Integração com o backend**: `docs/CONTRACTS.md` §2 (transcrição), §6
  (preview ao vivo), §7 (ata).

## Desenvolvimento

```bash
npm test           # Vitest (unitário, chrome/DOM mockados)
npm run typecheck  # tsc --noEmit (pega API errada do Chrome)
npm run build      # empacota o dist/
```

> Testes com `chrome`/DOM mockados não pegam API inexistente nem comportamento
> de runtime. Rode `typecheck` + `build` e **teste no Chrome** antes de concluir.
