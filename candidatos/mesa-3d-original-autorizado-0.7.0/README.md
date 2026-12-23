# Candidato Mesa 3D — origem autorizada (0.7.0)

Esta pasta é um overlay fonte-only para a versão local 0.7.0, commit fe3b1d5a6fd76662c4e09c34b65cc76c1eefb329. O GitHub main contém 0.6.2 em 1a320cc61c6e0ce14221604f539c165b18733ba0; o commit local não estava disponível no remoto. Por isso, não substituí a extensão de produção nem publiquei histórico local alheio a este trabalho. A pasta original/ guarda apenas os dois arquivos de referência necessários ao teste de compatibilidade; não substituir o manifesto.

O overlay modifica apenas popup.html e acrescenta bv3d-core.js e bv3d-ui.js. A opção 3D existente mantém o painel oficial e recebe a mesa separada de arquivos declarados, autorizados e verificados. A mesa 3D nova não lê chave, cache, rede do visualizador, recursos ocultos, arquivos protegidos nem contorna assinatura/plano. O modelo Sketchfab Editorial apontado pelo usuário não foi obtido. Metadados públicos/fluxo de exportação oficial são separados do original verificado. Provedores desconhecidos e previews sem exportação autorizada não são capturados.

## Evidência de validação
Node Windows 24.17.0: 20/20 testes, incluindo 18 de núcleo e 2 de integração DOM simulado/markup. A conversão Blender 4.3.2 de fixture própria GLB→OBJ e reimportação preservou 8 vértices, 12 triangulações e limites [-1,1] nos três eixos. O teste MV3 real foi bloqueado pelo Edge headless: sem DevTools disponível no perfil descartável; sem desabilitar proteção, sem nova tentativa. Não houve validação visual em navegador nem instalação final.

Regenerar a fixture própria (não há binários nesta publicação), de dentro desta pasta:
```sh
python tests/fixture.py
blender --background --factory-startup --disable-autoexec --python tests/convert.py
node --test tests/core.test.cjs tests/compat.test.cjs
```

Próximos passos: homologação MV3 em perfil isolado, texturas/material/UV em fixture própria, revisão de dependências e integração de fonte única 0.7.0. Nenhum download proibido ou lançamento de produção.
