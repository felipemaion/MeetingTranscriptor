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

1. Abra uma reunião suportada (Meet/Teams/Zoom). Ao detectar, aparece um
   **banner na página** ("Reunião detectada — clique no ícone para gravar") e o
   ícone mostra **REC?**.
2. Clique no ícone → **⏺ Gravar**. Um toast "🔴 Gravação iniciada" confirma e
   some em alguns segundos.
3. Durante a reunião aparece um preview ao vivo (texto provisório, sem falantes).

> **Por que não inicia sozinho?** O Chrome **exige um clique do usuário** para
> capturar o áudio da aba (`tabCapture.getMediaStreamId`) — não há como uma
> extensão auto-iniciar a gravação da aba. Plugins que "gravam sozinhos" usam
> outra arquitetura (bot no servidor que entra na reunião, ou app de desktop),
> que mandam o áudio para fora da máquina. Aqui tudo é local, então a captura
> começa no seu clique.
4. A gravação para sozinha quando a aba é fechada ou sai da URL da reunião — ou
   clique em **⏹ Parar**. A página de **revisão** abre com a gravação.
5. Na revisão: **Transcrever** (passe final diarizado), renomear falantes,
   clicar numa fala para tocar o trecho, **Gerar ata**, exportar.

### Identificação de falantes errada?

- **Antes de transcrever**, preencha **"Nº de falantes"** se você sabe quantas
  pessoas falam — melhora bastante a diarização.
- **Depois**, corrija na tela: o início de cada turno tem um **seletor de
  falante** — troque quem falou (reatribui o turno inteiro) ou escolha
  **"+ Novo falante"** para separar pessoas que foram fundidas. As correções
  são salvas e refletem na ata/exportações.
- Áudio baixo atrapalha a diarização; o backend já **normaliza o volume**
  (loudnorm) antes de processar. Ainda assim, a fonte importa — capture de uma
  aba do Chrome (Meet/Teams/Zoom), não de apps nativos.

### Backup (não perca suas reuniões)

Na barra **Minhas Reuniões**: **⬇ Backup** baixa um arquivo `.json` com TODAS as
reuniões (áudio + transcrição + ata + nomes); **⬆ Importar** restaura esse
arquivo em qualquer máquina/instalação. Faça um backup antes de trocar de
máquina ou de mexer na extensão.

> Recarregar a extensão (botão ↻) **não apaga** nada — os dados ficam no
> IndexedDB do Chrome. Você só perde acesso se o **ID da extensão mudar** (ao
> carregar de uma pasta diferente). Carregue sempre de `extension/dist`.

### Biblioteca de reuniões (persistência)

- Ícone → **📁 Minhas Reuniões** abre a lista de todas as gravações.
- Transcrição, ata e nomes de falantes ficam **salvos**: ao reabrir uma reunião,
  aparecem direto (sem precisar transcrever de novo).
- **Renomear a reunião**: clique no título na revisão (persiste e atualiza a lista).
- **Baixar áudio**: botão na revisão exporta o `.webm` gravado (o áudio fica no
  IndexedDB do navegador, não em uma pasta do disco).

## O que precisa estar rodando (independe do editor/IDE)

A extensão roda no Chrome de forma **independente** — não depende de nenhuma
sessão de terminal ou assistente. O que ela usa:

| Função | Precisa do quê | Funciona offline da sessão? |
|--------|----------------|------------------------------|
| Gravar a reunião | só o Chrome | ✅ sempre |
| Ver reuniões/transcrições/atas **já salvas** | só o Chrome (IndexedDB) | ✅ sempre |
| **Transcrever** (novo) | backend local na porta 8765 | ✅ se o backend estiver rodando |
| **Gerar ata** (novo) | backend local + `claude` CLI (Max) | ✅ se ambos disponíveis |

Ou seja: fechar o editor/IDE **não afeta** a extensão.

### Backend sempre disponível (launchd, recomendado)

Para o backend subir **no login** e reiniciar sozinho se cair (sem deixar
terminal aberto):

```bash
cd ~/Projects/whisper-transcriber
./scripts/install_backend_service.sh     # instala o LaunchAgent (porta 8765)
./scripts/uninstall_backend_service.sh   # remove, se um dia tirar a extensão
```

> O Chrome **não pode** instalar/remover esse serviço sozinho ao adicionar/remover
> a extensão (extensões são sandboxed). Rode os scripts você mesmo. Logs em
> `~/Library/Logs/MeetingTranscriptor/backend.{out,err}.log`.

Alternativa pontual (sem launchd), num terminal que fica aberto:

```bash
source .venv/bin/activate
uvicorn server.app:app --host 127.0.0.1 --port 8765
```

A ata usa o `claude` CLI da sua assinatura Max (sem API key), rodando localmente
— também independente de qualquer sessão. Tudo permanece na sua máquina.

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
