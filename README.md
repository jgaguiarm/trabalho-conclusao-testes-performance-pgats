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
