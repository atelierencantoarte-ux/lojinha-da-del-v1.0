# Lojinha da Del — v1.0
Painel independente de produção do Ateliê Encanto e Lar. HTML, CSS e JavaScript puro, sem dependências, sem necessidade de build. Interface em português e prazos no fuso de Brasília (America/Sao_Paulo).

**Atenção:** esta versão não se conecta à Shopee. Contém 9 pedidos fictícios, identificados por “Exemplo”, e um cadastro manual. Marcar “Enviado” não altera a Shopee, não imprime etiquetas nem confirma entrega ao comprador.

## Como testar
1. Descompacte o ZIP em uma pasta.
2. Abra `index.html` no Chrome ou Edge. Para evitar peculiaridades de armazenamento em URLs file://, prefira um servidor local (por exemplo, na pasta descompactada, execute `python -m http.server 8000` e abra http://localhost:8000).
3. A primeira abertura cria pedidos de exemplo com prazos relativos ao dia da instalação; as próximas aberturas recuperam o estado salvo.
4. Marque Produção. O pedido passa para a seção Produção concluída, e as peças são removidas do consolidado. Marque Embalagem e depois Envio.
5. Desmarque uma etapa para corrigir. Todas as etapas posteriores também serão desmarcadas.
6. Use filtros por texto, prioridade e etapa. Os indicadores e o consolidado são gerais, não são afetados pelos filtros.
7. Em Dados e integração, use Exportar backup para preservar os dados e Importar backup para restaurá-los. A importação substitui o estado, exige confirmação e valida o formato.
8. Para começar sem dados de demonstração, clique em Limpar dados; depois, Novo pedido permite incluir o código, a data-limite de postagem, os produtos, cores e quantidades. Não use nomes, endereços ou documentos dos compradores.

O prazo usado é a data-limite de postagem, não a previsão de entrega. As cores são: vencido (vermelho escuro), hoje (vermelho), amanhã (laranja), 2–3 dias (amarelo), 4+ dias (verde). Os pedidos pendentes são ordenados por data e depois por código; pedidos enviados ficam ao final da seção de concluídos.

O consolidado agrupa as unidades ainda pendentes pelo nome e variação informados, ignorando diferenças de maiúsculas, acentos e espaços. Ele não explode kits em componentes: para isso, uma futura ficha de composição por SKU será necessária. As marcações são no nível do pedido inteiro, não da peça individual. A v1.0 usa datas, sem horários-limite de postagem.

## Publicar demonstração no GitHub Pages
O ZIP de distribuição possui a página na raiz. Na versão hospedada internamente, a mesma página está em `dist/`.
1. Crie conta em https://github.com e um repositório, por exemplo `lojinha-da-del`. Para Pages gratuito, o repositório deve ser público.
2. Descompacte o ZIP e envie os arquivos **de dentro da pasta**, incluindo `index.html`, `.nojekyll`, `css/`, `js/`, `README.md`, `INTEGRACAO_SHOPEE.md` e `tests/` para a raiz do repositório.
3. Abra Settings → Pages → Build and deployment. Escolha Deploy from a branch, branch `main` e pasta `/(root)`. Salve.
4. Aguarde a publicação e abra o endereço mostrado pelo GitHub (tipicamente https://SEU-USUARIO.github.io/lojinha-da-del/).
5. A cada atualização, envie os arquivos alterados à branch `main`. Faça backup antes de atualizar versões.

Documentação: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

**Limites de hospedagem:** Pages hospeda apenas arquivos estáticos, e normalmente o conteúdo publicado é público. Os termos restringem usos comerciais como lojas online e SaaS comercial. Use Pages para a demonstração com dados fictícios; para operação real interna, confirme a adequação com GitHub Support ou hospede em um serviço privado adequado ao negócio. Não faça commit de dados reais, backups, credenciais ou chaves. https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits

## Arquivos (distribuição)
- `index.html`: layout e controles.
- `css/style.css`: paleta off-white, rosé, sálvia, fendi, mocha; layout responsivo.
- `js/model.js`: validação do modelo, prioridades, etapas, métricas, consolidação.
- `js/app.js`: renderização, eventos, persistência local, cadastro e backups.
- `js/shopee.js`: fronteira desativada da futura integração. Não faz chamadas de rede.
- `INTEGRACAO_SHOPEE.md`: roteiro e contrato proposto para backend autorizado.
- `tests/model.test.cjs`: testes unitários.
- `.nojekyll`: publicação estática sem Jekyll.

## Testes
Node.js 18+ opcional, somente para os testes:
```bash
node --test tests/model.test.cjs
```
Esta aplicação usa caminhos relativos e não tem bibliotecas externas.

## Persistência e segurança
A chave do localStorage é `lojinha-da-del:v1`. Os dados ficam no navegador e na origem (domínio, protocolo, porta) onde foram inseridos. Eles não sincronizam entre computadores, sessões privadas, domínios ou perfis de navegador. Limpar os dados do site pode apagá-los; exporte backups regularmente. Não abra uma cópia diferente esperando encontrar o mesmo estado. O armazenamento local não é criptografado nem substitui autenticação ou banco de dados. Use um perfil de navegador protegido, não cadastre informações pessoais de compradores e nunca coloque credenciais nesta aplicação.

A sincronização de pedidos e de status reais, autenticação, banco compartilhado e execução automática duas vezes ao dia ficam para a próxima versão. Veja INTEGRACAO_SHOPEE.md.
