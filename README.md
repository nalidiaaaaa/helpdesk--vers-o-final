# Help Desk Escolar – E.E. João Lopes

## Integrantes
- Camilly Mamede
- Ana Clara Romajo
- Ana Lídia
- Ana Laura

## Sobre o projeto

O Help Desk Escolar é um sistema desenvolvido para facilitar o registro e o acompanhamento de solicitações de suporte técnico no ambiente escolar da E.E. João Lopes.

A aplicação permite cadastrar chamados, consultar solicitações e acompanhar seus status, ajudando a organizar os pedidos de suporte.

## Funcionalidades

- Cadastro de chamados.
- Listagem e consulta dos chamados cadastrados.
- Filtro de chamados por status.
- Ordenação dos chamados.
- Edição da descrição e da prioridade.
- Validação dos campos do formulário.
- Simulação de login e controle de acesso por perfil.
- Contador de chamados por status.
- Busca por texto no nome do solicitante e na descrição.
- Exibição segura de textos digitados pelos usuários, utilizando `textContent` para prevenir vulnerabilidades de XSS.

## Melhorias implementadas

### 1. Contador por status
Exibe a quantidade de chamados cadastrados, separados pelos status:
- Aberto;
- Em Andamento;
- Resolvido.

Os números são atualizados conforme os chamados mudam de status.

### 2. Busca por texto
Permite localizar chamados por meio de palavras digitadas no campo de busca, procurando informações no nome do solicitante e na descrição.

## Tecnologias utilizadas

- HTML5 – estrutura das páginas.
- CSS3 – estilização e organização visual.
- JavaScript – funcionalidades e interações do sistema.
- LocalStorage – armazenamento local dos dados no navegador.
- Git e GitHub – versionamento e organização do projeto.
- GitHub Pages – publicação da aplicação.

## Como executar

1. Acesse o repositório do projeto no GitHub.
2. Baixe os arquivos ou clone o repositório.
3. Abra o projeto no Visual Studio Code.
4. Execute o arquivo `index.html` utilizando uma extensão como Live Server.

## Aplicação publicada

https://nalidiaaaaa.github.io/helpdesk--vers-o-final/

## Segurança

Foi realizada a correção da vulnerabilidade de XSS na exibição de dados digitados pelos usuários. Para isso, foi utilizado `textContent` no lugar de `innerHTML` na inserção de textos na interface.

## Objetivo do projeto

O objetivo é aplicar os conhecimentos de desenvolvimento de aplicativos, organização de código, versionamento com Git e GitHub, testes, correção de problemas e documentação de software.

## Teste Cruzado
- O teste cruzado foi realizado pelo grupo do Rhamisses, validando o fluxo da aplicação sem pendências ou problemas encontrados.
