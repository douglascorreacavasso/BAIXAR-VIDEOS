# BAIXAR VIDEOS — Navegador / Browser 0.1.0 experimental
Idealização e desenvolvimento: Douglas Corrêa Cavasso. Desenvolvido com apoio de IA.

## PT-BR
Extensão MV3 independente da versão desktop V6, sem modificar os motores existentes. Detecta mídia direta de elementos de vídeo/áudio, imagens e links de arquivos conhecidos ou marcados como download. Automático desativado por padrão; autorização por domínio, monitoramento de vídeos diretos em reprodução na aba visível. Sem captura DRM, MSE, segmentos, credenciais ou cookies. Somente copie material autorizado; pagamento pelo acesso não implica autorização de cópia. Formato original, sem conversão MP4 nesta versão.

Instalação experimental: mantenha todos os arquivos desta pasta juntos. Chrome: chrome://extensions, modo desenvolvedor, carregar sem compactação. Opera: opera://extensions, modo desenvolvedor, carregar extensão descompactada. Firefox: about:debugging#/runtime/this-firefox, carregar extensão temporária, manifest.json. Instalação permanente padrão exige assinatura Mozilla. Sem publicação nas lojas.

Abra página autorizada, clique na extensão, marque os arquivos, baixe selecionados. Escolha raiz e área dentro de Downloads. Ative automático por domínio; desative para parar. Selecione texto visível e use Seleção em TXT. Sem conversão de página em documento original. O navegador controla progresso, falhas e integridade; a extensão não verifica conteúdo retornado. Deduplicação automática por hash da URL/página e ID do download; URLs rotativas podem duplicar. Sem suporte a iframes ou players personalizados. Não coleta senhas nem exporta cookies.

## English
Independent MV3 extension, preserving desktop V6. Direct media, images, known and explicit file links, visible selected text to TXT, per-site opt-in automatic direct playing video downloads. Authorized copies only; no DRM bypass, credential collection, MSE capture or transcoding. Root/module under browser Downloads. Chrome/Opera unpacked install in developer mode; Firefox temporary install via about:debugging, permanent install requires signing. No stores or signed packages yet.

## Homologação — 2026-12-13
NÃO HOMOLOGADA. 12 verificações unitárias de classificação, protocolo de URL e caminhos aprovadas em Node, por reprodução local do conteúdo lido do GitHub (node testes/core.test.cjs). A primeira tentativa no avaliador JavaScript sem URL nativa não foi considerada homologação. Instalação, E2E nos três navegadores, portal real, desempenho, screenshots, assinatura, regressão desktop e publicação final: NÃO TESTADOS. Rollback: desative/remova a extensão. Não é um instalador final.
