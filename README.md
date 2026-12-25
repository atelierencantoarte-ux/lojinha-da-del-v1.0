# Lojinha da Del — versão 2.0 (preparação, ainda não publicada)
Painel HTML/CSS/JS do Ateliê Encanto e Lar com dois modos: demonstração local da v1 e acesso autenticado à base privada do Supabase. **A sincronização Shopee ainda está desativada.** O ZIP foi preparado a partir da v1 entregue anteriormente, sem alterar o GitHub nem o banco hospedado.

## Antes de integrar
A URL e a publishable key públicas estão em `js/supabase-config.js`. Não são segredos. O SDK oficial está empacotado em `js/vendor/supabase.js`; o navegador não precisa de Node nem CDN. O front-end estático não lê `.env`; esse arquivo é exclusivo de ferramentas de desenvolvimento e futuro backend. `.gitignore` exclui segredos e backups. Nunca coloque senha do banco, secret/service-role key, tokens Shopee, documentos ou dados dos clientes no Git.

Use este painel somente para demonstração no GitHub Pages; confirme a adequação dos termos ou migre para hospedagem privada para operação comercial. O login e RLS devem ser testados antes de qualquer uso de dados reais.

## Testar localmente no VS Code (Windows)
1. Faça commit/backup do código atual, se houver alterações. Crie uma branch **local**:
   ```powershell
   git switch -c v2-supabase
   ```
2. Descompacte este ZIP e copie seu conteúdo para dentro da pasta clonada do projeto. Compare as diferenças; se tiver alterações próprias na v1, faça merge em vez de sobrescrever. Não apague a pasta `.git`.
3. Instale as dependências fixadas:
   ```powershell
   npm ci
   npm test
   npm run build:sdk
   npm run serve
   ```
   Se `python` não estiver no PATH, use `py -m http.server 8000`. Abra http://localhost:8000. Necessário Node 20+ para CLI; nenhum Docker necessário.
4. O modo demonstração funciona sem conectar o banco. O modo nuvem requer as tabelas e um usuário autorizado. Não publique a branch antes da aprovação. A sessão usa sessionStorage (sobrevive à recarga na mesma aba; fecha com a aba).

## Supabase CLI — prepare a autenticação sem aplicar mudanças
A CLI está em devDependencies e foi inicializada na cópia local. Versão usada: 3.8.0. Há uma migração nova em `supabase/migrations/` (não aplicada). Execute no seu próprio terminal:
```powershell
npx supabase --version
npx supabase login
npx supabase link --project-ref lpwqgthylapbqgettaod
npx supabase migration list --remote
npx supabase db push --dry-run --remote
```
Login abre autorização oficial. Se a CLI pedir a senha do banco, preencha apenas no prompt seguro do terminal. Não cole segredos em chat e não inclua senha na linha de comando. Se a opção `--remote` não for reconhecida, confira a versão: esta documentação visa a CLI v3. Pare se a lista indicar migrações existentes ou discrepâncias. Envie somente a saída de dry-run sem segredos para revisão. **Não execute o push efetivo ainda.** Se existirem tabelas ou histórico no remoto, é preciso avaliar o baseline, sem executar db pull que escreva histórico sem aprovação.

O plugin oficial para agentes de código pode ser instalado no próprio VS Code/Codex, se o agente suportar:
```powershell
npx plugins add supabase-community/supabase-plugin --yes
```
Reabra/recarregue o agente conforme as instruções do instalador. A primeira chamada MCP pode abrir o login oficial Supabase. A instalação no terminal de outro computador não conecta automaticamente esta conversa. A opção de conector Supabase do ChatGPT pode permitir inspeção remota com autorização, sem copiar chaves.

## Revisão da migração (aguardando OK)
O SQL cria seis tabelas, índices, RLS e duas funções RPC com validação de identidade/membro. Os papéis anônimos não têm leitura nem escrita. O usuário autenticado só lê registros da loja a que pertence. As alterações via RPC criam histórico atomicamente. O SQL não apaga dados existentes, não cria usuário, nem instala cron, nem concede acesso público, nem chama a Shopee. Se já existirem objetos com os mesmos nomes, a transação falha, não os sobrescreve.

Após aprovação separada e verificação de que não há conflito:
```powershell
npx supabase db push --dry-run --remote
# Somente após autorização:
npx supabase db push --yes --remote
```
Depois, criar um usuário autorizado no painel Authentication → Users e vincular seu UUID à loja conforme `scripts/bootstrap-store.sql.example` (operação separada a aprovar). Crie uma senha forte no dashboard, não envie ao chat. Desabilite cadastro público após revisar as configurações de Auth. `supabase/config.jsonc` contém configuração local inicial, com signup global desabilitado; **não execute config push às cegas**: o arquivo possui defaults locais e precisa ser reconciliado com o projeto hospedado antes de empurrar qualquer alteração de Auth, URLs ou outras opções.

## Teste privado e próximos passos
- Acesse pela interface; entre com o usuário de teste autorizado.
- Cadastre um pedido fictício e marque suas etapas, abra outra sessão autenticada para conferir a atualização e verifique que uma conta não vinculada não tem acesso. A atualização do painel ocorre a cada minuto e manualmente; não chama a API Shopee. Nenhum pedido local é migrado automaticamente. Exportação/importação e reset do modo demonstração ficam bloqueados no modo nuvem. Sem tabelas/usuário, a interface informa erro ou falta de vinculação, não simula sucesso.
- O histórico no banco é separado do andamento da Shopee. A versão atual não possui CRUD de usuários na interface, edição de cadastro de pedido ou importação em lote; tudo isso pode ser planejado posteriormente.
- Ao receber autorização da Shopee, desenvolver função server-side, armazenamento de segredos, leitura sem dados pessoais, sincronização e agendamento; nenhuma função de rede foi criada para a Shopee.
- A conexão real com Supabase e o deploy serão feitos somente após autorização. Testes incluídos usam PostgreSQL embarcado com identidade Supabase simulada, não acessam o servidor remoto.

## Documentação
- CLI: https://supabase.com/docs/guides/local-development/cli/getting-started
- Migrações e CLI v3: https://supabase.com/docs/guides/local-development/cli/migrating-to-v3
- Auth: https://supabase.com/docs/guides/auth
- RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Plugin: https://supabase.com/docs/guides/ai-tools/plugins
- Chaves: https://supabase.com/docs/guides/getting-started/api-keys
