# Laboratório local V6.1

Botão Laboratório no topo: análise agregada de HTML salvo (até 5 MiB/30 mil elementos), conversão de 2–120 imagens próprias PNG/JPEG/WebP para MP4 ou WebM, 1–12 fps, 1280×720, sem áudio. Ordenação natural do nome, diagnóstico de mudança entre amostras, FFprobe confere número de quadros/duração e FFmpeg decodifica a saída inteira antes de publicar. Limites 64 MiB entrada/saída e 350 MiB temporários, cancelamento, prazo por subprocesso e pasta temporária removida na saída normal/erro. Publicação sem sobrescrever depende de suporte a hard links no volume. Abrir arquivo verificado usa o arquivo final no player do sistema. Não captura sites nem modifica o motor anterior, não inclui análise visual ao vivo ou integração com extensão. Dependências existentes. Testes Python publicados, não executados nesta sessão; Windows não homologado.

Execute a partir de BAIXAR VIDEO V6: `python -m unittest discover -s testes -p test_laboratorio.py`.
