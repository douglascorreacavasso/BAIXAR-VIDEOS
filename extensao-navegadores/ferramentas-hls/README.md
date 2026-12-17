# HLS autorizado — primeira implementação independente

## Auditoria do Video Hunter 1.0
A amostra instalada contém 156 arquivos. O manifesto declara scripts em todos os frames, permissões amplas de hosts, serviço de background, offscreen e downloads. Há páginas separadas de popup, player e offscreen. Os bundles contêm referências a HLS/DASH e a licença do background cita hls-parser; o bundle de vídeo contém referências a mux.js. Isso demonstra componentes presentes, não comprova o caminho de execução de uma aula específica. Nenhum código proprietário ou recurso da extensão de referência foi incorporado.

Fluxo estrutural de referência (inferido):
```mermaid
flowchart LR
 A[Pagina e frames] --> B[Content scripts]
 B --> C[Background]
 D[Eventos de rede] --> C
 C --> E[Popup / player]
 C -. componente declarado .-> F[Offscreen]
 C --> G[API downloads]
```

## Fluxo novo e independente
```mermaid
flowchart TD
 A[URL HLS explicitamente fornecida e autorizacao] --> B[Validar URL e playlist VOD]
 B --> C{TS sem chave e mesma origem?}
 C -->|Nao| D[Recusar sem gravar]
 C -->|Sim| E[Baixar segmentos em ordem]
 E --> F[Validar MPEG-TS]
 F --> G[Arquivo TS local]
 F -->|Erro| H[Apagar arquivo parcial]
```

Requer Node.js 22 ou superior. Execute no terminal:
```
node extensao-navegadores/ferramentas-hls/hls-vod.cjs --autorizado https://example.org/video.m3u8 video.ts
```
O endereço acima é apenas ilustrativo. Use uma playlist publicamente fornecida pelo titular, para download autorizado. Não usa cookies, headers de autenticação, fontes ocultas, chaves de criptografia ou redirecionamentos. Aceita apenas playlists de mídia VOD finalizadas com segmentos MPEG-TS claros na mesma origem; não aceita master, fMP4, faixas separadas, byte ranges ou live. Limites: 1 MiB de playlist, 5.000 segmentos, 64 MiB por segmento e 1 GiB por execução. Não sobrescreve arquivos. O TS pode ser convertido posteriormente por ferramenta local autorizada.

O módulo é um utilitário local separado, não é integrado ao popup e não extrai URLs de páginas. A reprodução da Rocketseat, miniaturas externas e paridade completa com Video Hunter não foram validadas. O teste de integração usa respostas HTTP simuladas e pacotes TS sintéticos, não vídeos de terceiros.

## Execução Windows e cancelamento
Abra ABRIR_HLS.bat no diretório do utilitário, com Node.js 22+ instalado. Confirme a autorização, informe uma URL publicamente oferecida e confira a pasta criada em Downloads. A execução produz video.ts (em caso de sucesso) e execucao.log com progresso e estado final, sem registrar a URL. Ctrl+C solicita cancelamento e limpeza do arquivo parcial; encerramento forçado do processo ou desligamento não garante essa limpeza. A política PowerShell existente do Windows é respeitada. O ZIP local é separado dos ZIPs dos navegadores. Não há integração ao popup nesta etapa.

## Integridade e publicação do resultado
A montagem grava primeiro um arquivo temporário .bv-*.part na mesma pasta. Somente após validação, sincronização e fechamento o resultado é publicado como video.ts por hard link, sem sobrescrever um destino existente, inclusive se criado por outro processo durante a montagem. O SHA-256 do conteúdo final é incluído no JSON de conclusão. Sistemas de arquivos sem suporte a hard links são recusados (NTFS normalmente suporta). Cancelamentos cooperativos removem o temporário; encerramento forçado pode deixar .part, que não representa um vídeo concluído. O teste local usa servidor HTTP de loopback e pacotes TS sintéticos, sem consultar sites de terceiros. A verificação TS continua estrutural, não prova que os bytes sejam um vídeo decodificável.

## Verificação independente de um arquivo existente
Execute VERIFICAR_TS.bat ou node verificar-ts.cjs arquivo.ts [SHA256]. A leitura é local e em blocos de aproximadamente 188 KiB, sem tráfego de rede. O relatório informa bytes, pacotes, SHA-256, correspondência opcional com o SHA original e validade estrutural básica MPEG-TS. Detecta truncamento, perda de sincronismo e flags de scrambling nos pacotes. Não garante decodificação audiovisual, ausência de proteção de outros tipos ou autorização de uso. O BAT salva o JSON ao lado do arquivo, quando o resultado estiver disponível. Não altera o vídeo.

## Conversão local para MP4
CONVERTER_MP4.bat ou node converter-mp4.cjs entrada.ts saida.mp4. Requer Node.js 22+ e FFmpeg instalado no PATH. Opera somente sobre um TS local regular e já existente. Remultiplexa o primeiro vídeo e, se presente, o primeiro áudio, sem recodificação; codecs incompatíveis podem falhar. O original permanece intacto, o destino não é sobrescrito e o resultado só é publicado após o processo terminar e uma verificação básica do cabeçalho MP4. A validação do cabeçalho não comprova reprodução. Não abre páginas nem endereços de rede. O teste automatizado inicial simula o FFmpeg para verificar publicação e limpeza; a conversão audiovisual real depende de teste com FFmpeg e mídia própria.

## Central local Windows
Abra CENTRAL_HLS.bat para acessar processamento HLS autorizado, verificação TS, conversão MP4, diagnóstico de dependências e documentação em um único menu. Os BATs anteriores permanecem disponíveis. A verificação de ambiente não instala programas nem consulta a rede. Node.js 22+ é necessário; FFmpeg é opcional para as duas primeiras operações e necessário para conversão. A central não integra o popup do navegador. Correção Windows: o arquivo MP4 temporário é aberto em modo leitura/escrita antes de sincronizar, evitando EPERM em fsync com um descritor somente leitura. A saída continua protegida contra sobrescrita.

## Fila de arquivos locais
CENTRAL_HLS.bat opção 6 ou FILA_LOCAL.bat permite verificar ou converter até 100 arquivos TS da pasta escolhida, sem recursão. Processamento sequencial, relatório JSON individual da fila, continuidade após falhas e preservação dos arquivos originais. Destinos MP4 existentes são ignorados. Não extrai mídia de sites nem instala dependências. Cancelamento é cooperativo entre trabalhos; uma verificação local em andamento pode terminar antes de parar. O relatório contém nomes dos arquivos locais; revise antes de compartilhar.

## Central visual (Windows)
Abra CENTRAL_VISUAL.bat. A janela WinForms seleciona uma pasta de arquivos TS, verifica ou converte a fila local e apresenta progresso por arquivo. O botão Cancelar sinaliza o worker; a janela aguarda o término em vez de matar o processo. Relatórios e progresso ficam em uma pasta exclusiva em %LOCALAPPDATA%/BAIXAR-VIDEOS/relatorios. O botão Outras ferramentas abre o menu de terminal, incluindo o processamento HLS autorizado. Não é integração ao navegador e não captura streams externos. O teste do worker usa arquivos sintéticos; a interface gráfica precisa de validação visual no Windows.

## MP4 como formato final padrão
ABRIR_HLS.bat agora oferece MP4 por padrão, com FFmpeg no PATH verificado antes da transferência. Também aceita TS como opção (playlist VOD de mídia). Para MP4, uma playlist master explicitamente fornecida para download autorizado pode declarar até 32 variantes de mesma origem com resolução e banda; escolhe a maior altura por padrão, ou a altura informada. Não inventa resoluções nem procura URLs ocultas. Master com chaves, faixas separadas, atributos não suportados ou endereços com parâmetros é recusada. A variante escolhida ainda precisa ser VOD MPEG-TS clara e compatível. O motor monta e verifica TS, remultiplexa localmente para MP4, publica sem sobrescrever e remove o TS somente após sucesso; se a conversão falhar, conserva o TS e sinaliza falha. CLI: node baixar-mp4.cjs --autorizado URL_PUBLICA.m3u8 video.mp4 [best|720]. Teste automatizado usa respostas simuladas e encoder simulado. Não integra o download de streaming ao popup nem confirma compatibilidade com uma plataforma específica.

Correção do inicializador: a primeira revisão MP4 introduziu duplicação do script PowerShell durante substituição de texto. A versão corrigida restaura um único fluxo de execução e preserva MP4 padrão, opção TS e seleção de altura. A validação anterior falhou nessa etapa de parsing, embora a suíte JavaScript tenha concluído.

## Importar tarefa da extensão (0.4.22)
Na bancada Vídeos, em uma playlist explicitamente oferecida, clique Preparar MP4 e confirme autorização. Abra a Central HLS e escolha processar playlist. Informe o caminho de BAIXAR-VIDEOS-HLS.json (ou uma URL autorizada). A central lista as resoluções declaradas e executa o motor existente. Requer Node 22+ e FFmpeg. Sem registro automático de associação de arquivos. Não aceita playlists com parâmetros, chaves, redirecionamentos ou formatos não suportados.

## Mesa grafica HLS
Abra CENTRAL_VISUAL.bat e clique Importar HLS / MP4. Selecione o JSON exportado, confirme autorizacao, consulte as resolucoes declaradas, selecione qualidade e destino novo. O worker conserva a tarefa consultada durante a sessao, exibe progresso e aceita cancelamento. A copia temporaria da tarefa e removida ao fechar normalmente. Relatorios locais permanecem. Node.js 22+ e FFmpeg necessarios. O instalador da extensao continua independente; use a pasta completa ferramentas-hls. Nao adiciona captura automatica de transmissoes de terceiros.

A regressao integrada Chromium passa o JSON efetivamente exportado pelo worker da interface grafica, consulta variantes, processa a copia de tarefa e verifica os eventos de progresso e a decodificacao do MP4. Nao equivale a testar a janela WinForms nem servicos de terceiros.
