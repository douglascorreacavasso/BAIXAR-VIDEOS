# BAIXAR-VIDEOS V6 — pareamento consultivo de fichas locais (R06)

Módulo independente opt-in para comparar metadados técnicos de vídeos próprios ou autorizados. Não lê mídia, não interpreta HTML/streams, não aceita URLs no catálogo, não acessa navegador, credenciais, permissões ou rede e não faz downloads. Não se conecta ao detector nem ao grafo por domínio: sua memória de calibração é exclusiva de fichas locais e não pode interferir no fluxo existente.

## Como usar
`python -m baixador.pareamento_local fichas.json --confirmo-material-autorizado`, a partir de `BAIXAR VIDEO V6`. Sem indicar a memória, aplica apenas a heurística fixa. A saída usa códigos opacos, uma sugestão para revisão ou abstenção, não uma identificação comprovada do conteúdo. A referência e cada ficha têm somente duração em segundos, largura, altura, quadros/s e presença de áudio.

Exemplo abreviado de catálogo completo (só códigos locais, nunca caminho ou URL):
```json
{"versao":1,"colecao":"aula","lote":"estudio_1","caso":"piloto","referencia":{"duracao":6,"largura":320,"altura":180,"fps":30,"audio":false},"candidatos":[{"codigo":"a","metadados":{"duracao":6,"largura":320,"altura":180,"fps":30,"audio":false}},{"codigo":"b","metadados":{"duracao":7,"largura":352,"altura":198,"fps":30,"audio":false}}]}
```

Use `--memoria PASTA_LOCAL/pareamento-local-v1.sqlite3 --confirmar a` para registrar explicitamente uma revisão; omita `--confirmar` para apenas consultar. Sem memória suficiente, o sistema mantém o baseline. Se uma ficha divergir grosseiramente do perfil ou houver ambiguidade, abstém-se. Retirar `--memoria` reverte ao baseline sem apagar o histórico.

## Aprendizado e evidência
- Regressão logística separada com pesos limitados, mesmo princípio já usado em `aprendizado.py` mas sem importar seus detectores, URLs ou pesos de sites. Usa só desvios técnicos, coleção e grupos opacos; não lê histórico do usuário. Exige pelo menos três lotes e usa só outros lotes, com contribuição ajustada para que o maior não domine sozinho. SQLite limitado a 4.096 evidências e deduplicado pelo vetor do caso. O escore não é probabilidade calibrada.
- Reserva sintética: 80 casos (160 candidatos) de treino; 48 casos de lotes e fichas reservados. Heurística fixa: 24/48; regressão contextual: 48/48; regra contextual informada: 48/48. Sob preferência invertida, regressão 0/48 e baseline fixo 24/48. Não promove nem comprova vantagem frente à regra forte. O modelo fica experimental.
- Teste end-to-end opt-in usou dois MP4 gerados em pasta temporária pelo FFmpeg, com metadados lidos pelo FFprobe local. CLI escolheu a ficha compatível, registrou, reabriu, rejeitou duplicata e voltou à regra fixa. Os dois arquivos permaneceram byte a byte idênticos. Nenhum site, mídia pessoal ou conexão foi utilizado.
- Reproduzir em `BAIXAR VIDEO V6`: `python -m unittest discover -s testes -p test_pareamento_local.py -v`. Teste audiovisual é ignorado se FFmpeg/FFprobe não estiverem disponíveis. Sem homologação de GUI ou Windows nesta rodada.
