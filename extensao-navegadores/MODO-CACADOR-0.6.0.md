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
