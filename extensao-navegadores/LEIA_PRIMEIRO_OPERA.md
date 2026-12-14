# Opera / Opera GX — carregamento direto da versão 0.2.9

**Não clique em Empacotar extensão.** Esse botão cria um pacote CRX, não instala a extensão.

1. No Opera aberto, pressione Ctrl+Shift+E ou digite opera:extensions na barra de endereços.
2. Ative o Modo desenvolvedor.
3. Clique em Carregar extensão descompactada (Load unpacked extension / Load extension).
4. Selecione a pasta `OPERA_CARREGAR_0.2.8` inteira, não a pasta testes, nem um arquivo EXE, nem o manifest.json individualmente.
5. O seletor de diretórios pode parecer vazio: os arquivos são ocultados pelo filtro de pastas. Clique em Selecionar pasta.
6. Confirme se aparece BAIXAR VIDEOS - Navegador, versão 0.2.9. A extensão tenta abrir sua página de verificação; se não abrir, use Ferramentas > Verificar instalação no popup.

A pasta acima já está pronta, com manifest.json Chromium e todos os 16 arquivos de execução/ícone. Não exige Python, PowerShell de instalação, geração ZIP ou detecção do opera.exe para ser carregada.

O BAT interno `interno/legado/ABRIR_PASTA_OPERA.bat` apenas copia e abre a pasta; não instala. Se a cópia falhar, copie o caminho pela barra do Explorador.

Este é um diretório mantido no mesmo caminho para recarregar atualizações do Git. Não é extensão assinada. A instalação real no Opera não foi homologada. Não desative mecanismos de segurança. Se o navegador exibir um erro, copie a mensagem exata.

Documentação oficial: https://help.opera.com/en/extensions/testing/ e https://help.opera.com/en/extensions/basics/.

A pasta OPERA_CARREGAR_0.2.8 agora contém a versão 0.2.9. Não renomeie: atualize o Git e clique em Recarregar no Opera.
