# BAIXAR VÍDEOS — R11 prova de importação 3D autorizada
25/12/2026 · candidato isolado · nenhuma alteração na extensão de produto, no perfil, na instalação ou na branch main.

## Fonte e resultado
Versão 0.7.9, commit exato `735175b74ab3b6e4361dc65390227cb59be7f52d`, de `candidate/ux-modular-r3-20261225`: **40/40 blobs Git** conferidos no runner antes do teste. O candidato R2 tinha gate genérico de 16 MiB; o R3/0.7.9 já possuía uma mesa 3D distinta de máximo 32 MiB, com verificador estrutural e sem captura de visualizador. R11 não muda os limites, permissões ou comportamento de produto.

GitHub Actions [51774044326 — sucesso](https://github.com/douglascorreacavasso/BAIXAR-VIDEOS/actions/runs/51774044326), job 160058004040, commit testado `1ee8c81ed3dcbbe4d7807d31d5a3d4bae86febd2`. Runner público standard Ubuntu 24.04, Playwright 1.56.1, Chromium 141 (MV3 real, perfil descartável, extensão carregada por via oficial Playwright); não é Windows/Opera físico. **19/19 verificações aprovadas**. Os arquivos dos testes são autorais gerados em memória por `test.cjs`; não há APK, mídia ou modelo de origem externa.

- Página própria loopback declara links 3D download, autoria, licença CC0 e propriedade explícita. A mesa genérica não libera modelos; a mesa dedicada exige confirmação do usuário e nova prova da oferta.
- GLB de 852 bytes (3 vértices, 1 triângulo) e GLB de 21.120.788 bytes (20,14 MiB; 660.000 vértices, 220.000 triângulos, posições/normais/UV e material PBR declarado) baixados efetivamente pelo navegador. Comparação byte a byte com o original autoral e SHA-256 idêntico; maior: `8f301dd61ef08bd00aa1dc3591ea546e4a204c21cd79afef65a12608de99e8aa`.
- Importação local do GLB maior retornou o mesmo hash e indicou explicitamente licença não verificada. Não afirmou licença por estrutura.
- Cancelamento, oferta revogada, link oculto, query sintética, outra origem, licença ausente: sem transferência; link sem propriedade explícita permaneceu somente opção oficial de página, sem transferência automática.
- GLB inválido e comprimento anunciado superior a 32 MiB recusados antes de gerar download. Redirecionamento recusado sem atingir a segunda origem. Dois downloads reais de seis GETs de fixture (incluindo a página e três negativas); cabeçalhos de cookie/authorization/referrer ausentes na aquisição direta apesar do cookie sintético da página. Zero requisições externas observadas/erros de página durante o teste.
- Prova de bytes não é renderização de GLB, fidelidade visual, certificação geométrica integral nem suporte geral acima de 16 MiB. A mesa dedicada lê fluxo com limite de memória; não é streaming ilimitado. Teste de excesso usou Content-Length anunciado, não transferência integral de >32 MiB. Menu contextual nativo, HLS, preview completo GLB, Windows/Opera físico, carga/pausa/retomada, instalação final e conteúdos comerciais permanecem não homologados.

## Recibos e capturas
[JSON de prova integral](proof.json), três PNGs reais do painel em Chromium (dados sintéticos). ZIP CI [17843851836](https://github.com/douglascorreacavasso/BAIXAR-VIDEOS/actions/runs/51774044326/artifacts/17843851836), 295.392 bytes, SHA-256 `ebce92026b1c3fac7ed611e78d94bb97ae98cf0e37e1757c92d9eedacee5bd23`. ZIP baixado/conferido, os quatro arquivos foram preservados aqui para não depender do prazo de retenção original (01/01/2027).

- [large-glb.png](large-glb.png) — 104998 bytes, SHA-256 `390143c0c388a015617ad200832109328b5ad1ffb13c4f6cb6ead78c2abc3ee3`.
- [proof.json](proof.json) — 12994 bytes, SHA-256 `0254147c6443184f6f216a9c08dde81421d2efef5342c8c89d88f72aaf8a8807`.
- [gate-refusal.png](gate-refusal.png) — 96763 bytes, SHA-256 `3176b149ae5aba56348af5ddca7340f9d2435a318c68c81483d215399682a21a`.
- [small-glb.png](small-glb.png) — 105017 bytes, SHA-256 `cbba2231bedf8eb7988052d9ff9a92fe12ba576ae03f52a6cd4dc469e2d05777`.

Reprodução: workflow `.github/workflows/bv3d-authorized-browser-r11.yml`, instalar Playwright 1.56.1 e browser correspondente em ambiente descartável; executar `node experimentos/bv3d-authorized-browser-r11/test.cjs` no checkout exato da extensão. Guia oficial [Playwright Chrome extensions](https://playwright.dev/docs/chrome-extensions). Nenhum clique em obra ou site de terceiros.
