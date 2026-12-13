# Testes de performance da API de eCommerce com k6

## Smoke test de autenticação

Um usuário virtual (VU) executa uma única iteração. Ele se cadastra em `POST /auth/register`, faz login em `POST /auth/login` e consulta o próprio perfil em `GET /auth/me`. Se o cadastro ou o login falhar, o fluxo termina antes da próxima requisição.

### Como executar

Com Node.js, npm e k6 instalados, execute na raiz do projeto para instalar as dependências e iniciar a API local:

```bash
npm ci
npm start
```

Com a API em execução, abra outro terminal na raiz do projeto e rode o teste:

```bash
k6 run tests/performance.tes.js
```

### Conceitos aplicados

| Conceito | Aplicação no smoke test |
| --- | --- |
| Modularização | [performance.tes.js](tests/performance.tes.js) configura a execução, [smoke.js](helpers/smoke.js) organiza o fluxo e [helpers/requests](helpers/requests) contém uma função por requisição. |
| Variável de ambiente | O arquivo de teste lê `__ENV.BASE_URL`. O valor padrão é `http://localhost:3000`. Para mudar a porta, use `k6 run -e BASE_URL=http://localhost:3001 tests/performance.tes.js`. |
| Dados dinâmicos | Em `smoke.js`, o e-mail combina o horário em milissegundos, o identificador do VU e o número da iteração para evitar cadastros repetidos. |
| Reaproveitamento de dados | `smoke.js` extrai o JWT da resposta do login. [getAuthMe.js](helpers/requests/getAuthMe.js) envia esse token no cabeçalho `Authorization: Bearer <token>` para consultar o perfil. |
| Checks | `smoke.js` verifica os três códigos HTTP esperados (201, 200 e 200), a presença do token e o e-mail do usuário nas respostas de login e de consulta do perfil. |
| Thresholds | Em `performance.tes.js`, o limite `rate==1` exige que 100% dos checks passem. Se algum falhar, o k6 encerra a execução com código de erro. |

## Listagem e pesquisa de produtos com SharedArray

Com a API em execução, use a variável de ambiente `TEST` para selecionar o fluxo de produtos. Sem essa variável, o k6 executa o smoke de autenticação.

```bash
k6 run -e TEST=products tests/performance.tes.js
```

### Teste orientado a dados (Data Driven Test)

Na inicialização, [performance.tes.js](tests/performance.tes.js) lê os termos de [data/products.json](data/products.json) com `open()` e converte o JSON em uma lista com `JSON.parse()`. O `SharedArray` permite que os usuários virtuais compartilhem essa lista em memória.

Nesta execução, 1 VU realiza uma iteração por termo. A expressão `__ITER % terms.length` usa o número da iteração do VU para escolher o termo e volta ao início se houver mais iterações do que termos. Para incluir outra pesquisa, adicione à lista um trecho do nome de um produto existente, respeitando maiúsculas e minúsculas.

Em cada iteração, [load.js](helpers/load.js) executa duas consultas em sequência.

1. [getProducts.js](helpers/requests/getProducts.js) chama `GET /products`. Os checks verificam o status 200 e se a lista contém produtos.
2. [getSearchProducts.js](helpers/requests/getSearchProducts.js) chama `GET /search/products?q=termo`. Os checks verificam o status 200 e se pelo menos um nome contém o termo pesquisado. A tag `name` agrupa as pesquisas de termos diferentes sob o mesmo nome de requisição.

### Verificação de disponibilidade com `setup()`

Antes da primeira iteração do teste de produtos, a função `setup()` em [performance.tes.js](tests/performance.tes.js) consulta `GET /status` uma única vez. A API precisa responder com HTTP 200 e o campo `status` igual a `ok`. Se a verificação falhar, o k6 interrompe a execução antes das consultas de produtos. O smoke de autenticação continua independente e pula essa verificação.

Com os cinco termos atuais, são 11 requisições no total (1 de disponibilidade e 10 de produtos) e 20 checks. O threshold exige que todos os checks passem.
