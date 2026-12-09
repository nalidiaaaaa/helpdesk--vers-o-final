# Help Desk Escolar — E.E. João Lopes

Sistema web para registrar e acompanhar chamados de suporte da escola.

## Arquivos
- `index.html`: estrutura das telas.
- `style.css`: aparência e responsividade.
- `app.js`: interações e validações da interface.
- `storage.js`: leitura, gravação, busca e contagem dos chamados no armazenamento local do navegador (versão anterior à integração com Supabase).
- `jaolopes.webp`: logotipo da escola.

## Funcionalidades atuais
- Acesso demonstrativo por perfil. **A autenticação ainda não é real** nesta versão.
- Cadastro e listagem de chamados.
- Filtro por situação e ordenação por data ou prioridade.
- Edição de descrição e prioridade.
- Contador de chamados por situação.
- Busca por texto no solicitante e na descrição.
- Controle de permissão demonstrativo por perfil.
- Renderização de conteúdo do usuário com `textContent` para evitar execução de HTML digitado (XSS).

## Como executar
Mantenha os arquivos `index.html`, `style.css`, `app.js`, `storage.js` e `jaolopes.webp` na mesma pasta. Abra `index.html` em um navegador moderno.

## Observação importante
Esta é a versão corrigida da base local. Os dados ficam no navegador e podem não aparecer em outro dispositivo. A integração com Supabase, autenticação real, testes finais e publicação serão etapas posteriores. Não use dados pessoais reais nesta versão demonstrativa.
