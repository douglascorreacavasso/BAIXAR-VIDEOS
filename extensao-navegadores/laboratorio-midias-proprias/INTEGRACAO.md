# Meus arquivos de vídeo
Entrada no rodapé do popup, sem alterar manifesto, background ou permissões existentes. Painel separado com CSP sem rede, URLs blob voláteis, reprodução e cópia explicitamente iniciadas e até 12 MP4/WebM locais. Não captura páginas ou envia mídia à TV. Integração real na extensão instalada/Opera não homologada.

No teste Chromium, os scripts legados do popup foram bloqueados deliberadamente; clicou-se no atalho real em HTML e testou-se o painel. Para reproduzir, gerar fixtures com fixture.py --generate, copiar os dois WebM gerados para esta pasta numa cópia temporária e rodar python proof-arquivos.py [diretório extensao-navegadores] [Chromium].

Diagnóstico headless do HIP/RIP local 84ca64a1b37c5629d5f59f0ccc505ee012c75fbd: src/core/browser-ext.js SHA256 91b5fd4d57d59235585b4e000557ff722eeead616c7ffef5159d0e93ab65fd3e; Node chamou browserFromExe com um caminho sintético → opera-gx e extensionDossier nos manifestos próprios 0.6.3 e fixture → rip-extension-dossier/1. A arena de eventos de rede não foi acionada; o diagnóstico não instala nem modifica a extensão.
