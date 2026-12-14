# Auditoria técnica do player 0.4.18

## Evidência reproduzível
A execução determinística de 50.000 casos sobre funções reais de core.js, com 30 critérios por caso, passou com 1.500.000 verificações e nenhuma falha. Semente 0x4b314e23. Não foram usados 30 agentes humanos; os critérios representam 30 linhas de revisão. As condições são sintéticas, não testes reais em Rocketseat. O teste para na primeira falha, com ciclo, critério e semente.

Falhas reproduzidas antes da correção:
- missing audio count misclassifies valid video
- resolution change asserted for ambiguous multiple video elements
- download control presented even when a restriction is observed

## 30 critérios
1. Contagem de players: 50000 aprovados.
2. Marcação: 50000 aprovados.
3. Vídeo confirmado: 50000 aprovados.
4. Áudio confirmado: 50000 aprovados.
5. Classificação HLS/DASH/blob: 50000 aprovados.
6. Elegibilidade de resolução: 50000 aprovados.
7. Dimensões: 50000 aprovados.
8. Prioridade de restrição: 50000 aprovados.
9. Limite da amostra: 50000 aprovados.
10. Privacidade: 50000 aprovados.
11. Posição: 50000 aprovados.
12. Duração: 50000 aprovados.
13. Versão: 50000 aprovados.
14. Coerência de classificação: 50000 aprovados.
15. Coerência de acesso: 50000 aprovados.
16. Dimensão reportada: 50000 aprovados.
17. Metadados incompletos: 50000 aprovados.
18. Dados inválidos: 50000 aprovados.
19. Mudança de resolução: 50000 aprovados.
20. Ambiguidade múltiplos vídeos: 50000 aprovados.
21. Troca de documento: 50000 aprovados.
22. Avanço da reprodução: 50000 aprovados.
23. Identidade de seleção: 50000 aprovados.
24. Revisão da seleção: 50000 aprovados.
25. Token de documento: 50000 aprovados.
26. JPEG admitido: 50000 aprovados.
27. Tipo de imagem incorreto: 50000 aprovados.
28. Resposta não solicitada: 50000 aprovados.
29. Limpeza de cache protegido: 50000 aprovados.
30. Tempo inválido: 50000 aprovados.

## Interface
Correção de rolagem, ordem do cartão, dimensões estreitas e diagnóstico recolhível. Teste de layout em Chromium com fixture local deve verificar alcance do último controle e rodapé, sem depender de plataforma externa. O teste automatizado não demonstra download da aula nem lista de qualidades. O relatório do usuário indica 1 vídeo HLS, 1920×1080, 615 s, 4 sinais HLS e 32 segmentos, zero links explícitos. A extensão permanece sem extração de transmissão externa; o módulo local MP4 trabalha com playlists explicitamente oferecidas e autorizadas.

## Teste visual automatizado
Workflow `popup-visual.yml` utiliza Chromium real com HTML/CSS do popup e estados sintéticos, sem scripts de extensão ou acesso à Rocketseat. São 12 cenários (três tamanhos de janela, dois temas e diagnóstico aberto/fechado). Verifica rolagem, ausência de transbordamento horizontal, rodapé visível e estável e alcance dos últimos controles; salva capturas de tela e JSON como artefato do GitHub Actions. A execução depende da validação no runner e não foi confirmada neste commit.
