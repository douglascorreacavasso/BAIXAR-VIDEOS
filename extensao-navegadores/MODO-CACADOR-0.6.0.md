# BAIXAR VIDEOS 0.6.0 · modo caçador

## Por que o Video Hunter achava o vídeo e o BAIXAR VIDEOS não
Diagnóstico feito pelo RIP (`node ext-run.js comparar <Video Hunter> <BAIXAR VIDEOS>`, relatório em
`RIP STUDIO…/documentos/dossies/video-hunter-x-baixar-videos.md`):

1. **Acesso a todos os sites.** O Video Hunter tem `<all_urls>` desde a instalação. No Manifest V3 o `webRequest`
   só mostra requisições para domínios com permissão. O vídeo da aula vem do player (Panda Video) em outro domínio,
   dentro de um iframe. O BAIXAR VIDEOS só pedia permissão para o domínio da página, então nunca via a playlist.
2. **Farejador sempre ligado.** A playlist mestre é pedida quando a página carrega. O BAIXAR VIDEOS só ligava a análise
   de rede quando você abria o popup e clicava em "Ativar análise de rede": a requisição já tinha passado.
3. Sessão de 10 min, filtro de quadro principal e de origem da página também cortavam players em iframe.

## O que mudou
- **Modo caçador** (opcional, botão no topo do popup): pede `webRequest` + acesso a todos os sites (+ cabeçalhos) uma vez.
  Grava por aba, desde o carregamento, playlists HLS/DASH e vídeos inteiros de qualquer domínio e quadro,
  pelo Content-Type ou pela extensão. Segmentos ficam de fora. Guarda só endereço, tipo e tamanho
  (storage.session: some ao fechar o navegador). Número no ícone.
- **Painel "Vídeos achados na rede"**: lê a playlist mestre e cada qualidade, mostra 1080p/720p/… com
  duração e tamanho estimado (BANDWIDTH × duração) e botão **Baixar**.
- **Baixador no navegador** (`baixador.html`): baixa os segmentos (4 por vez, 3 tentativas), junta num arquivo
  .ts (ou .mp4 quando a playlist é fMP4) e salva em Downloads/BAIXAR VIDEOS. Para MP4: Ferramentas → Conversor.
- **Referer da página** (`referer.js`): players com domínio autorizado (como o Panda) exigem Referer/Origin do site.
  Uma regra de sessão do declarativeNetRequest vale só para requisições da própria extensão e só para o domínio do vídeo.

## Limites (honestos)
- Playlist com chave (`#EXT-X-KEY`, AES-128) **continua recusada**: regra do projeto (sem chaves). O painel mostra 🔒.
  O Video Hunter decifra; mudar isso é decisão sua.
- DASH: lista, mas ainda não baixa. DRM nunca.
- Não testado ao vivo na Rocketseat a partir daqui (precisa do seu login). Testes: `testes/hunter.test.cjs` (18),
  incluindo a simulação do caso real (iframe + CDN + playlist sem .m3u8 no nome).

## Como usar
1. Recarregue a extensão (opera://extensions → recarregar) — versão 0.6.0.
2. Abra o popup → **Ativar modo caçador** → aceite as permissões.
3. Recarregue a página da aula (F5) e dê play. O popup lista as qualidades → **Baixar**.

---
# 0.6.1 — correção depois do teste real (21/12, 20:22)
**O que falhou no 0.6.0:** no PC do Doug ficou "lendo playlist…" e não listou nada; e ainda exigia ligar o modo caçador.
**Como o RIP achou agora:** leu o que o próprio Video Hunter gravou nessa aula (perfil do Opera): o vídeo vem de
`vz-dc851587-83d.b-cdn.net` (Bunny CDN do Panda), num iframe (frameId 274), requisição do tipo "other", 5 qualidades
(240p 12,4 MB … 1080p 55,5 MB, 7 min 15 s). A **arena do RIP** (`node ext-run.js arena …`) liga a extensão do zero
num navegador falso e reproduz esse tráfego: o 0.6.0 foi **REPROVADO** (sem rede ao iniciar, 0/5) e o 0.6.1 **APROVADO** (5/5, tamanhos iguais).

**Mudanças**
1. Permissão de rede e acesso a todos os sites desde a instalação (igual ao Video Hunter). Já vem ligado; "Desligar" continua existindo.
2. A playlist é lida no service worker assim que passa pela rede (fila, prazo de 15 s, nunca fica pendurada).
3. Sem Referer forçado (o 0.6.0 mandava o Referer da página, mas o player é outro domínio). Só se o servidor recusar (401/403) o baixador tenta com a origem do player.
4. O popup só mostra o resultado guardado: qualidades, tamanho, cifrado, ou o erro com "Tentar de novo".
5. Testes: `testes/hunter.test.cjs` 22/22 (inclui servidor mudo e 403); 51/51 suítes.

**Para usar:** opera://extensions → recarregar o BAIXAR VIDEOS (aceite as permissões novas) → recarregue a aula → dê play → abra o popup.

---
# 0.6.2 — contador e ações de cada item (teste real 21/12, 20:38)
O 0.6.1 listou os vídeos na aula, mas o contador "Vídeos" ficou 0, e faltavam as ações do Video Hunter.
A arena do RIP agora também abre o popup e confere a tela: 0.6.1 **REPROVADO** nesses dois pontos, 0.6.2 **APROVADO**.
- Contador: os vídeos achados pela rede entram em "Vídeos" e "Todos".
- Em cada qualidade: ▶ Reproduzir (reprodutor 1/N com ⏪ ⏩, HLS via hls.js), 🔗 Link de cópia (aviso "Link copiado"),
  ▦ Mostrar QR (código QR de verdade), ↗ Abrir (reprodutor em aba própria), 📺 Reproduzir na sua TV e ↓ Baixar.
- O mesmo nos outros itens da lista (imagens, áudios, docs, vídeos diretos): Link de cópia, QR, Abrir e, quando é mídia, TV.
- 📺 TV usa a transmissão do próprio navegador (Remote Playback). O **Opera não tem Chromecast**: o botão avisa e sugere o QR.
- Bibliotecas novas (sem alteração): hls.js 1.6.19 (Apache-2.0) e qrcode-generator 2.0.4 (MIT), em `vendor/`.
- Testes: `hunter.test.cjs` 30/30; 51/51 suítes.

## 0.6.3 — reprodutor com os controles do Video Hunter (achados pela VISÃO do RIP)
O RIP abriu as telas reais do Video Hunter (com o armazenamento do seu Opera) e do BAIXAR VIDEOS num Chromium,
apertou cada botão e comparou o que aparece e o que muda no vídeo. Faltavam: **tocar/pausar**, **mudo**, **volume**,
**tempo (0:02 / 0:30)**, **barra de progresso** com "Carregado: x%", e o **X para fechar** o popup.
Agora o reprodutor (no popup e na aba própria) tem: ▶/⏸, ⟲ 10 s, ⟳ 10 s, tempo, barra (arrastar = ir para o ponto),
Carregado %, mudo, volume, velocidade (0,5× a 2×), janela flutuante, tela cheia, clique no vídeo = pausar/tocar,
teclas espaço/K, ←/J, →/L, M, F. Próximo/anterior trocam a qualidade e já tocam (como no original).
Resultado da comparação do RIP: 19 lacunas na 0.6.2 → 0 na 0.6.3.
