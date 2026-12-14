# Laboratório de transmissões próprias
Não usa conteúdo de plataformas externas. Gera imagens de teste e tom de áudio por FFmpeg, cria playlists HLS VOD reais e serve os arquivos em HTTP loopback. O utilitário de download MP4 é o mesmo do produto local, sem substituição do encoder ou do fetch. A prova positiva exige decodificação integral por FFmpeg, resolução, codec, áudio quando esperado e duração coerente via ffprobe.
Cenários positivos: HLS direto 240p; master com quatro variantes e escolha automática 1080p; escolha manual 720p, 360p, 240p; vídeo sem áudio.
Cenários negativos: live sem ENDLIST, chave declarada, segmento inexistente, bytes inválidos, endereço com parâmetros, outra origem, redirecionamento, qualidade ausente, falta de autorização e cancelamento. Espera-se recusa sem publicação indevida.
A suíte salva results.json e os seis MP4 sintéticos em artefato de CI. Executar: node extensao-navegadores/testes/real/hls-end-to-end.cjs hls-real-evidence (Node 22+, FFmpeg e FFprobe). 
Limites: não comprova captura pelo popup, HLS fMP4, DASH, DRM, ou compatibilidade com Rocketseat. A execução anterior dos 50 mil casos cobriu funções puras, não essa cadeia audiovisual.
Teste visual: o primeiro runner ubuntu-latest passou a usar 26.04 e não era suportado pelo Playwright fixado. Agora usa Ubuntu 24.04. O resultado precisa ser confirmado no GitHub Actions.
