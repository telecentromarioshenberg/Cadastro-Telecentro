# Cadastro Telecentro

Gestão de pessoas, autenticação, perfis de acesso, fotos, administração, auditoria e backups. Interface React/TypeScript/Vite, API Express.

## Executar localmente

Use Node.js 22 atualizado ou 24. Execute `npm ci` e `npm run dev`, depois abra http://localhost:3000. No primeiro acesso, crie a conta de administrador. Para executar a versão compilada, use `npm run build` e `npm start`.

## Estrutura

- src/components: telas e formulários.
- src/api: cliente da API.
- src/utils: validação e formatação.
- src/assets: logo.
- server.ts: API, autenticação e armazenamento.

## GitHub Pages

O sistema abre diretamente em https://telecentromarioshenberg.github.io/Cadastro-Telecentro/. Use **Settings → Pages → Visit site** a partir do painel do repositório.

No primeiro acesso, crie a conta de administrador com uma senha de pelo menos 6 caracteres. Os cadastros, fotos e backups permanecem criptografados no perfil do navegador. Use sempre o mesmo dispositivo e perfil. Janelas privativas e a limpeza dos dados do site podem remover a base. Os perfis organizam o acesso dentro do aplicativo, enquanto a segurança do dispositivo e do perfil do navegador continua sob responsabilidade de quem opera o sistema.

O backup automático é verificado quando alguém entra no aplicativo. Em **Painel Administrativo → Backups**, é possível criar e restaurar backups locais e baixar uma cópia JSON ou CSV. Os arquivos baixados contêm os dados e precisam ser guardados em local protegido.

O workflow **Publicar Cadastro Telecentro** compila a versão estática em atualizações da branch principal. Se o Pages estiver configurado para publicar a branch diretamente, o HTML usa também os arquivos gerados na raiz. Para atualizá-los depois de editar o código, execute `GITHUB_PAGES=true npm run build` e `node scripts/sync-branch-pages.mjs`, depois inclua as alterações em `assets/` e `pages-entry.js` no commit.

CPF, RG, fotos, bancos de dados e backups de uso real devem ficar fora do repositório.


## Supabase (GitHub Pages)
O modo padrão usa Supabase Auth e a tabela `telecentro_cloud` com RLS de administrador. O modo `?modo=local` preserva os cadastros antigos no IndexedDB do mesmo navegador. Faça backup JSON no modo local e importe pela barra da nuvem; não exclua o original antes de conferir. Usuários adicionais precisam de integração administrativa própria; não são autorizados pelo cadastro local. Fotos são mantidas como dados no JSON protegido. Alterações usam controle de revisão, e o banco mantém snapshots diários anteriores à alteração. Não há garantia de backup fora do Supabase. Nunca faça commit de registros ou chaves secretas.

### Equipe na nuvem
O administrador pode criar operadores e usuários de consulta no painel. O nome de usuário sem e-mail usa um endereço interno de autenticação (não recebe mensagens), e o administrador pode redefinir a senha. A conta principal `telecentro` é protegida. Senhas de novos usuários devem ter no mínimo 10 caracteres. O operador pode cadastrar e editar; consulta vê CPF mascarado; apenas administrador pode excluir registros e acessar backups. A exclusão de usuário revoga acesso sem apagar histórico. O gerenciamento de usuários utiliza a Edge Function `telecentro-users`, com chave administrativa exclusivamente no servidor.

### Sessão no GitHub Pages
A entrada estática e a compilação Vite restauram a sessão Supabase validada na mesma aba após F5. A senha não é armazenada. O botão Sair limpa a sessão do navegador e solicita revogação ao Supabase. A sessão pode ser invalidada pelo servidor por segurança.
