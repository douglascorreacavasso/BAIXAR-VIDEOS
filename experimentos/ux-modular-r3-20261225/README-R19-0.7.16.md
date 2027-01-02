R19 / 0.7.16 â€” fila automÃ¡tica de imagens observadas

Uma confirmaÃ§Ã£o por seleÃ§Ã£o, inclusive uma imagem. O histÃ³rico terminal nÃ£o ocupa as vagas dos trabalhos ativos. URLs exibidas sÃ£o preservadas exatamente; o trabalho revalida a mesma origem e o token do documento, inclusive navegaÃ§Ã£o SPA e imagens previamente observadas em cache. NÃ£o hÃ¡ reconstruÃ§Ã£o de URLs, credenciais, redirecionamentos ou recuperaÃ§Ã£o de originais bloqueados. As imagens em fila visual ficam na sessÃ£o, vinculadas Ã  aba. 408/429/500/502/503/504 tÃªm atÃ© trÃªs tentativas com espera e Retry-After; recusas de acesso e erro definitivo nÃ£o se repetem automaticamente.

O protocolo 3 verifica painel, serviÃ§o e conteÃºdo. ApÃ³s instalar/recarregar a extensÃ£o, atualize a pÃ¡gina e confira 0.7.16.

QA sintÃ©tico: node qa-r19-queue.cjs; node qa-r18-cache.cjs; node qa-r18-preview.cjs; python qa-r19-automatic-queue.py; python qa-r19-cache-regression.py; python qa-r19-single-png.py. Edge em perfil temporÃ¡rio; a fila real completou 7 PNG em loopback, apÃ³s uma confirmaÃ§Ã£o e fechamento do painel. A interface e a sessÃ£o de Opera do usuÃ¡rio ainda exigem homologaÃ§Ã£o. Os testes nÃ£o baixam imagens externas.
