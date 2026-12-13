# BAIXAR VIDEOS — Navegador / Browser 0.1.2 experimental
Idealização e desenvolvimento: Douglas Corrêa Cavasso. Desenvolvido com apoio de IA.

## PT-BR
Extensão MV3 independente da versão desktop V6, sem modificar os motores existentes. Detecta mídia direta de elementos de vídeo/áudio, imagens e links de arquivos conhecidos ou marcados como download. Automático desativado por padrão; autorização por domínio, monitoramento de vídeos diretos em reprodução na aba visível. Sem captura DRM, MSE, segmentos, credenciais ou cookies. Somente copie material autorizado; pagamento pelo acesso não implica autorização de cópia. Formato original, sem conversão MP4 nesta versão.

Instalação experimental: mantenha todos os arquivos desta pasta juntos. Chrome: chrome://extensions, modo desenvolvedor, carregar sem compactação. Opera: opera://extensions, modo desenvolvedor, carregar extensão descompactada. Firefox: about:debugging#/runtime/this-firefox, carregar extensão temporária, manifest.json. Instalação permanente padrão exige assinatura Mozilla. Sem publicação nas lojas.

Abra página autorizada, clique na extensão, marque os arquivos, baixe selecionados. Escolha raiz e área dentro de Downloads. Ative automático por domínio; desative para parar. Selecione texto visível e use Seleção em TXT. Sem conversão de página em documento original. O navegador controla progresso, falhas e integridade; a extensão não verifica conteúdo retornado. Deduplicação automática por hash da URL/página e ID do download; URLs rotativas podem duplicar. Sem suporte a iframes ou players personalizados. Não coleta senhas nem exporta cookies.

## English
Independent MV3 extension, preserving desktop V6. Direct media, images, known and explicit file links, visible selected text to TXT, per-site opt-in automatic direct playing video downloads. Authorized copies only; no DRM bypass, credential collection, MSE capture or transcoding. Root/module under browser Downloads. Chrome/Opera unpacked install in developer mode; Firefox temporary install via about:debugging, permanent install requires signing. No stores or signed packages yet.

## Homologação — 2026-12-13
NÃO HOMOLOGADA. 12 verificações unitárias de classificação, protocolo de URL e caminhos aprovadas em Node, por reprodução local do conteúdo lido do GitHub (node testes/core.test.cjs). A primeira tentativa no avaliador JavaScript sem URL nativa não foi considerada homologação. Instalação, E2E nos três navegadores, portal real, desempenho, screenshots, assinatura, regressão desktop e publicação final: NÃO TESTADOS. Rollback: desative/remova a extensão. Não é um instalador final.

## 0.1.1 — 2026-12-13
- Preserva nome original do link ou atributo download; suporta nomes URL-encoded, CSV, ODS, código-fonte e notebooks. / Preserves link filename and download attribute; supports encoded names and more formats.
- Hierarquia de navegação até cinco níveis, ou override manual separado por >; pastas por tipo. / Nested breadcrumbs or manual > hierarchy.
- Botão Marcar semelhantes por extensão e Página em TXT (texto visível até 1 milhão de caracteres). / Select same extension and page text.
- Menu de contexto em links e imagens, exige permissão contextMenus; arquivo sem tipo conhecido abre diálogo nativo e não garante organização automática. / Context menu; unknown files use native Save As.
- Ajusta reenvio de solicitação automática em caso de erro. / Retry when automatic request errors.
- Testes: 26 verificações unitárias em Node 22 aprovadas sobre cópia local do novo núcleo. Tentativa de integração em Chromium com servidor local não terminou dentro do limite; NÃO TESTADO de ponta a ponta. Firefox, Opera, Chrome oficial, plataforma de ensino, integridade de download real, assinatura e regressão desktop: NÃO TESTADOS. Sem garantia de compatibilidade final. Não captura conteúdo protegido, nem documentos ocultos ou endpoints não expostos.

## 0.1.2 — 2026-12-13
- Auditoria adversarial real em Node 22.16.0: 100.000 casos gerados deterministicamente sobre nomes, URLs diretas e caminhos, antes e depois. Antes: 8.848 aprovados, 91.152 fora dos critérios sintéticos (nomes reservados, Unicode inválido, orçamento de comprimento). Depois: 100.000 aprovados, zero falhas pelos mesmos critérios. 26 testes unitários de regressão também aprovados. Não são 100.000 downloads reais nem ciclos independentes de revisão manual.
- Correção: nomes reservados Windows incluindo COM¹/LPT² e espaços antes da extensão; pares Unicode sem quebra, truncamento por bytes; extensão preservada em nomes longos; preferência de extensão explícita de arquivos com endpoint sem extensão reconhecida; teto interno de 240 bytes para caminho relativo. Caminho absoluto depende da pasta Downloads do usuário; nomes longos podem ser abreviados e não há garantia de unicidade de diretórios truncados. Navegador evita sobrescrita de arquivos.
- Reproduzir: node testes/core.test.cjs && node testes/fuzz.test.cjs (Node 22+).
- Pesquisa técnica: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background e https://developer.chrome.com/docs/extensions/reference/api/downloads (caminho relativo, eventos e estados de download).
- Tentativa real de integração Chromium local com servidor de teste excedeu limite de execução; sem resultados válidos de E2E. Chrome oficial, Opera, Firefox, portal real, UI e instalação permanente: NÃO TESTADOS. V6 não modificada; regressão desktop não executada. Não homologado. / Deterministic path fuzzing passed after fixes; browser E2E remains unverified.
