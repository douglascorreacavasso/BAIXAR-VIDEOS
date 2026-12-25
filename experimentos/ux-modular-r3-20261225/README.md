# BAIXAR VIDEOS — candidato UX modular 0.7.1

Candidato da extensão; não altera o programa desktop nem a distribuição principal. Derivado do gate de origem R2. Carregar/recarregar a extensão pelo gerenciador do navegador somente após inspecionar permissões e preservar a identidade da instalação anterior.

## Mudanças
- Abas de imagens/fotos e vídeos com grade e miniaturas maiores; fotos são subconjunto por evidência descritiva.
- Todos visíveis, seleção parcial, contador por filtro, seleção em contorno, baixar e fila fixos antes da lista. Seleção fora do filtro permanece até desmarcar, mas não é enviada por Baixar seleção nem Fila.
- Dimensões reais: maior/menor por número de pixels, igual por largura e altura. Tamanhos desconhecidos não entram no filtro. Nenhum aumento artificial de resolução.
- PNG, JPEG e WebP por decodificação e recodificação no worker; dimensões verificadas, limite de 24 MP/16 MiB. JPEG e WebP com perdas; PNG sem perda adicional de compressão, sem preservação garantida de metadados. Não grava ou exclui o original remoto. Se não suportado, falha explicitamente.
- Reprodutor dentro do painel para vídeo direto; retirada da faixa de caça de rede e controles duplicados na aba imagem. Ícones discretos e cores violeta/azul inspiradas no ícone original.
- Fila existente persiste originais elegíveis após fechamento do popup/aba e até 24h; exige consentimento e sem parâmetros. Downloads já iniciados usam API do navegador; progresso real consulta registros da extensão, com pausa/retomada se permitidas pelo browser.
- Documentos de texto autorizados: prévia local com rolagem, limite de 1 MiB. Para outros formatos, baixar a cópia direta.
- 3D inclui prévia aramada rotacionável do OBJ original validado, local ou ofertado explicitamente; não reconstrói nem extrai geometria de serviços protegidos. Outros formatos passam por verificação estrutural, não por renderização. Nenhuma tentativa de contornar login, DRM, proteção ou restrições.

## Limites declarados
O gate mantém mesma origem, sem query/hash, sem redirecionamentos, sem credenciais, limite de 16 MiB por transferência (R2). Nenhuma coleta massiva ou recuperação de streaming protegido. Conversão de vídeo MP4 automática não está implementada nesta rodada, nem prévia rica de todos os formatos de documento. A fila desta rodada preserva formato original; os formatos convertidos usam Baixar seleção. As dimensões vêm da informação da página; não se presume resolução original maior que a exposta. Não foi validado no navegador ativo do proprietário.

## Evidência de QA
Em perfil isolado Edge/Chromium MV3 e servidor localhost com 3 PNGs sintéticos próprios:
- detector achou 3 imagens; Todos visíveis selecionou 3/3;
- filtro >=640×480 retornou 2; igualdade retornou 1;
- preview abriu e X fechou;
- formato PNG e download: 1 iniciado, 0 falhas, navegador registrou concluído com MIME image/png;
- aba documentos ocultou filtro de imagens; zero erros JS na execução.
- node --check de popup.js, desk-r3.js, core.js, background.js.
Segunda QA da versão final confirmou: viewport 510×570 e 1040×780, último cartão rolável, painel de vídeo ausente em imagens, preview TXT carregou texto autorizado e X fechou corretamente, zero erros JS. QA adicional: MP4 H.264 sintético de 4 s sem faixa de áudio abriu/reproduziu/pausou e fechou inline; download retornou 1 iniciado, 0 falhas e registro completo video/mp4. Nenhuma navegação de download foi criada pela extensão; o Edge de teste abriu sua própria interface nativa edge://downloads-hub/. Corrigidos nome com caracteres de controle e aba de diagnóstico automática pós-instalação. OBJ tetraedro autoral validou 4 vértices/4 triângulos e girou de fato (canvas mudou). Fila de TXT com resposta atrasada permaneceu em estado starting após fechar popup e aba de origem, depois terminou no navegador com registro complete text/plain. Pausa/retoma de uma transferência longa, recuperação após encerrar o navegador e render GLB completo ainda exigem QA.

## Instalação
A pasta de código é extension/. Para instalação existente descompactada, preferir substituir o código-fonte aprovado na mesma pasta ativa e clicar em Recarregar no gerenciador oficial, preservando ID/dados. Não remover a instalação antiga antes de confirmar origem e backup. Não editar arquivos de preferência do navegador à força.


## Conversor MP4 local verificado
O conversor existente explícito recebe arquivos locais autorizados. Num perfil Edge isolado, WebM VP9 de 320×240, 4.000 s, sem áudio, foi convertido para contêiner MP4 real, verificado por reprodução e FFprobe: VP9, 320×240, 4.001 s, 127874 bytes, sem áudio. O resultado não é garantia de compatibilidade H.264 universal. O manifesto não tem host nativeMessaging nem contrato com o FFmpeg desktop; conversão automática durante a transferência em plano de fundo continua indisponível. Originais preservados.


## Revisão independente RIP — acessibilidade
Corrigidos os seis controles relacionados a cinco apontamentos únicos: Atualizar resultados e Pesquisar na lista têm nomes distintos; Alternar tema, Fechar prévia, Prévia anterior e Próxima prévia não são mais nomeados apenas por símbolos. Nomes acessíveis também traduzidos para inglês. Teste em Chromium/Edge MV3 isolado: consultas por função/nome exato retornaram um controle cada; pesquisar abriu e fechou campo, tema alternou, navegação anterior/próxima funcionou e prévia de imagem e texto fecharam; nenhuma exceção JavaScript. Evidência ARIA sanitizada local em rip-aria-fix.json.

## 0.7.2 — Lista compacta na mesa de vídeo (R4)

Feedback: vídeo deve usar o mesmo fluxo e dimensões de Todos. Foram removidos os seis seletores CSS que aplicavam a grade de imagens aos vídeos; imagens e fotos mantêm a grade. A miniatura tem Play individual com nome acessível; resolução, formato, duração e download continuam na linha. Somente o Play abre o painel de prévia interna; Voltar retorna à mesma lista e preserva seleção. Versão exibida e manifesto 0.7.2; permissões idênticas à 0.7.1.

QA real Chromium/Edge MV3 isolado em 620×620 e 1040×780, dois vídeos silenciosos locais, com miniaturas extraídas dos próprios arquivos: 35/35 verificações, altura das linhas 78 px em Todos e Vídeos nos dois tamanhos; miniatura 78×50 px em ambos; formato/resolução/duração visíveis, reprodução e pausa reais, mesmo painel, retorno e seleção persistida. Imagens/filtros/documentos preservados e zero erros JavaScript. A primeira tentativa do teste usava avaliação de string vedada pela CSP; o teste final preservou a CSP e passou usando observação direta do elemento. Capturas: videos-lista-final-620.png, videos-previa-final-620.png. Prova: qa-video-list-proof-0.7.2.json.

Limites anteriores permanecem: conversão automática de vídeo em segundo plano não implementada; nenhuma alteração na instalação Opera ativa sem confirmação da pasta/ID; documento rico e visualização 3D geral não homologados. Pacote local 0.7.2 preserva o candidato 0.7.1.

## 0.7.5 — Detecção, CDNs públicas e confirmação de lote

Corrigido o filtro que ocultava arquivos detectados; a lista distingue referência e transferência. Imagens públicas realmente exibidas e carregadas em elementos img da página aberta podem usar CDN, inclusive parâmetros públicos de dimensão/qualidade; não exige mesma origem. Credenciais, tokens, redirecionamento e conteúdo protegido continuam fora do fluxo. A opção de seleção do lote abrange os itens admitidos e a fila segue os limites normais do navegador. Confirmação explícita de lote e escolha Lembrar; revogável em Ajustes. A fila persistente preserva o formato de imagem selecionado e inicia os itens restantes à medida que há vagas. Não altera configurações do navegador, não busca páginas extras e não contorna restrições de acesso. O respeito a licenças e direitos dos arquivos permanece responsabilidade do usuário.

Teste real local de CDN em perfil Edge MV3 isolado: 29 detectados, 28 imagens públicas selecionáveis com miniaturas, 1 URL com token recusada; cancelamento 0 downloads. Após confirmar e lembrar, 28/28 imagens PNG diferentes por URL e nome concluídas mesmo após fechar painel e aba; novo lote 2/2 sem novo diálogo. 15/15 critérios, zero erros JS. Sem acessar site externo; a migração real de perfil Opera não foi testada. Arquivos da pasta ativa GitHub e da pasta permanente Opera copiados e verificados, 40/40 em cada, backups no E:; navegador precisa recarregar a extensão para efetivar. Não alterar Secure Preferences; nenhuma mudança de permissão.

## 0.7.6 — Endereços públicos assinados já exibidos

Diagnóstico na página real Land-book em perfil isolado (0.7.5): 8/8 arquivos detectados na captura, 0 selecionáveis; todos em CDN com parâmetro signature. O programa confundia assinatura entregue pela página com credencial de acesso. A 0.7.6 aceita a URL assinada exatamente como foi apresentada por elemento img já carregado, com assinatura não modificada, sem credenciais, sem redirecionamentos e sem burlar controles. Endereços assinados permanecem apenas na sessão do navegador; sem persistência no disco e sem inventar assinatura expirada. Outros tokens seguem rejeitados. Teste local com 28 imagens CDN assinadas e uma URL com token: 16/16 verificações; 28 miniaturas e seleção, 28/28 downloads após fechar popup e aba, 2/2 no lote seguinte, permissão lembrada, cancelamento 0, sem URLs assinadas no armazenamento persistente. Nenhuma imagem do site real baixada em massa; a reprodução da falha na página real antecedeu a correção. Ambas as pastas locais atualizadas e verificadas; falta validar o recarregamento no Opera ativo.

## 0.7.7 — Lote com progresso visível e transferência normal de imagens

A imagem pública já exibida e escolhida pelo usuário em formato original usa o fluxo normal de downloads do navegador, sem reescrever URL/assinatura. Conversão continua verificando MIME/dimensões; arquivos com erro não recebem status de sucesso. A barra fixa exibe de imediato preparação, existência de fila, progresso e resultado de cada lote, inclusive códigos de falha; ela reaparece após reabrir. A fila responde antes de começar as transferências e continua nos limites normais de concorrência. O motor streaming e os arquivos de integração foram preservados, hashes idênticos, 35 testes de parser aprovados, limites de proteção mantidos.

QA local real: 19/19 verificações, 28/28 imagens PNG originais baixadas com URL assinada de fixture, 28/28 após fechar popup/aba, status concluído após reabrir, segundo lote 2/2; servidor de contraprova HTTP 403: 1/2 concluído, 1 falha SERVER_FORBIDDEN visível. Matriz combinatória 12.423 verificações (não 12.423 sites), nenhuma falha; 10.800 combinações de origem/tipo/proteção/parâmetros e outras de capacidade, duplicações, estados e recuperação. Diagnóstico real anterior Land-book identificou assinatura na CDN; reteste headless encontrou página de desafio e permaneceu sem homologação. Arquivos da pasta ativa GitHub e permanente Opera copiados e verificados 40/40 em cada; falta recarregar e confirmar no Opera real. As restrições reais de acesso não são contornadas.
