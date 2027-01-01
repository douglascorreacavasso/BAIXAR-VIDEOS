# R18: cache temporário de imagens e correções da fila (0.7.15)

Atualização incremental da 0.7.13. A prévia pública que já foi efetivamente carregada no documento pode ser selecionada separadamente do original; a URL observada permanece exata, sem redirecionamentos, credenciais ou conversão. Resposta raster decodificável, com limites técnicos e dimensões observadas/decodificadas registradas; divergência legítima não é falha. Nenhuma reconstrução de endereço ou original bloqueado. A origem pode negar acesso; nesse caso falha explícita.

Cache em RAM do documento e da aba, ativado pela abertura do painel: até 900 URLs/metadados efetivamente observados, TTL de 30 minutos, sem armazenamento de bytes em disco, sem credenciais e sem persistir após recarregar, fechar a aba ou trocar origem. A lista e seleção permanecem em scroll virtualizado e ao reabrir painel; variantes de Pinterest são reunidas só quando o identificador de conteúdo do caminho é estritamente idêntico, selecionando a resolução já observada maior. URLs antigas podem expirar; a fila revalida o token e a observação em RAM. Outros arquivos mantêm os gates existentes.

Capacidade visível: até 1000 jobs, deduplicação antes do limite, recusas discriminadas. Nenhuma permissão nova. Arquivos de testes inteiramente sintéticos:
- node qa-r18-cache.cjs
- node qa-r18-preview.cjs
- python qa-r18-virtualized.py
- python qa-r18-preview-ui.py
- python qa-r18-download-png.py

Os testes de UI exigem Playwright e Edge local; usam perfil temporário e bloqueio de rede externa. O último confirma um download real PNG apenas no servidor loopback e pasta temporária. Não representam homologação em sessão normal de Opera/Pinterest.
