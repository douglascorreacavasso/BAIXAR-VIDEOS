# Bancada opt-in de mídia própria (candidata)
Complemento isolado; não substitui a extensão nem modifica seus privilégios. O servidor só aceita 127.0.0.1, Host exato e seis rotas fixas. Não recebe URLs, não descobre extensões ou histórico, não grava cookies e não usa webRequest, rede externa, HLS, DRM, contas ou TV.

Dependências: Python, FFmpeg com libvpx-vp9. Gere com python fixture.py --generate uma única vez e rode python fixture.py; abra o endereço loopback impresso. Para reproduzir a prova, instale Playwright em ambiente de teste e rode python proof.py CAMINHO_DO_CHROMIUM. Os vídeos são blocos de cor procedurais gerados localmente; não são distribuídos no commit.

Em Chromium headless as duas mídias tocaram e baixaram byte a byte. Opera GX é escolha declarativa da UI com pendência explicitada; não validamos integração, extensão instalada, casting nem o executor HIP/RIP real. Nenhum acesso ao perfil do usuário.
