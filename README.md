# Testes de performance da API de eCommerce com k6

Este projeto avalia a listagem e a pesquisa de produtos na [API de eCommerce da disciplina](https://github.com/tiagotaq/ecommerce_performance_lab_api). O objetivo é comparar o desempenho sob dois modelos de carga e verificar, por endpoint, os limites de 400 ms de duração média e 1% de erros HTTP 5xx.

Os dois endpoints ultrapassaram o limite de duração no CT-02. O [documento de evidências](docs/evidencias-testes-performance.pdf) compara os resultados e inclui as requisições e os trechos do teste.

## Como executar

### Pré-requisitos

Instale Git, Node.js com npm e k6. A validação foi feita com Node.js 22.23.4, npm 10.9.9 e k6 2.4.0. O comando `npm ci` instala as dependências da API. O k6 precisa estar disponível separadamente no terminal.

### Iniciar a API

O código da API já está em `src/`. A aplicação usa dados em memória, sem banco externo. No primeiro terminal, execute os comandos abaixo e mantenha a API em execução.

```bash
git clone https://github.com/jgaguiarm/trabalho-conclusao-testes-performance-pgats.git
cd trabalho-conclusao-testes-performance-pgats
npm ci
npm start
```

Abra [http://localhost:3000/status](http://localhost:3000/status) e confira se o campo `status` retorna `ok`.

### Escolher o cenário

Em outro terminal, na raiz do projeto, execute um cenário por vez. A API considera o tráfego total recebido no último segundo, por isso chamadas simultâneas de outros testes podem alterar os resultados.

| Cenário | Comando | Carga |
| --- | --- | --- |
| Smoke de autenticação | `k6 run tests/performance.tes.js` | 1 VU, 1 iteração |
| Verificação dos produtos | `k6 run -e TEST=products tests/performance.tes.js` | 1 VU, 5 iterações |
| CT-01 · Modelo fechado | `k6 run -e TEST=closed tests/performance.tes.js` | Até 10 VUs em 2 minutos |
| CT-02 · Modelo aberto | `k6 run -e TEST=open tests/performance.tes.js` | Até 40 iterações/s em 2 minutos |

Se a porta 3000 estiver ocupada, use `PORT=13001 npm start` no Bash e acrescente `-e BASE_URL=http://localhost:13001` ao comando do k6 antes do caminho do teste.

## Estrutura do projeto

- [tests/performance.tes.js](tests/performance.tes.js) seleciona o cenário e configura a carga, os thresholds e o `setup()`.
- [helpers/](helpers/) reúne os fluxos, as requisições HTTP e as métricas customizadas.
- [data/](data/) contém os termos de pesquisa.
- [reports/](reports/) contém os dois relatórios HTML do k6.
- [docs/](docs/) contém o PDF com as evidências dos problemas de desempenho.

## Smoke test de autenticação

Um usuário virtual (VU) executa uma única iteração. Ele se cadastra em `POST /auth/register`, faz login em `POST /auth/login` e consulta o próprio perfil em `GET /auth/me`. Se o cadastro ou o login falhar, o fluxo termina antes da próxima requisição.

### Conceitos aplicados

| Conceito | Aplicação no smoke test |
| --- | --- |
| Modularização | [performance.tes.js](tests/performance.tes.js) configura a execução, [smoke.js](helpers/smoke.js) organiza o fluxo e [helpers/requests](helpers/requests) contém uma função por requisição. |
| Variável de ambiente | O arquivo de teste lê `__ENV.BASE_URL`. O valor padrão é `http://localhost:3000`. Para mudar a porta, use `k6 run -e BASE_URL=http://localhost:13001 tests/performance.tes.js`. |
| Dados dinâmicos | Em `smoke.js`, o e-mail combina o horário em milissegundos, o identificador do VU e o número da iteração para evitar cadastros repetidos. |
| Reaproveitamento de dados | `smoke.js` extrai o JWT da resposta do login. [getAuthMe.js](helpers/requests/getAuthMe.js) envia esse token no cabeçalho `Authorization: Bearer <token>` para consultar o perfil. |
| Checks | `smoke.js` verifica os três códigos HTTP esperados (201, 200 e 200), a presença do token e o e-mail do usuário nas respostas de login e de consulta do perfil. |
| Thresholds | Em `performance.tes.js`, o limite `rate==1` exige que 100% dos checks passem. Se algum falhar, o k6 encerra a execução com código de erro. |

## Listagem e pesquisa de produtos com SharedArray

### Teste orientado a dados (Data Driven Test)

Na inicialização, [performance.tes.js](tests/performance.tes.js) lê os termos de [data/products.json](data/products.json) com `open()` e converte o JSON em uma lista com `JSON.parse()`. O `SharedArray` permite que os usuários virtuais compartilhem essa lista em memória.

No teste rápido (`TEST=products`), um VU realiza uma iteração por termo. A expressão `__ITER % terms.length` usa o número da iteração do VU para escolher o termo e volta ao início se houver mais iterações do que termos. Para incluir outra pesquisa, adicione à lista um trecho do nome de um produto existente, respeitando maiúsculas e minúsculas.

Em cada iteração, [load.js](helpers/load.js) executa duas consultas em sequência.

1. [getProducts.js](helpers/requests/getProducts.js) chama `GET /products`. Os checks verificam o status 200 e se a lista contém produtos.
2. [getSearchProducts.js](helpers/requests/getSearchProducts.js) chama `GET /search/products?q=termo`. Os checks verificam o status 200 e se pelo menos um nome contém o termo pesquisado. A tag `name` agrupa as pesquisas de termos diferentes sob o mesmo nome de requisição.

### Verificação de disponibilidade com `setup()`

Antes da primeira iteração do teste de produtos, a função `setup()` em [performance.tes.js](tests/performance.tes.js) consulta `GET /status` uma única vez. A API precisa responder com HTTP 200 e o campo `status` igual a `ok`. Se a verificação falhar, o k6 interrompe a execução antes das consultas de produtos. O smoke de autenticação continua independente e pula essa verificação.

Com os cinco termos atuais, são 11 requisições no total (1 de disponibilidade e 10 de produtos) e 20 checks. O threshold exige que todos os checks passem.

## Métricas customizadas de duração

Em [load.js](helpers/load.js), cada consulta registra a duração da requisição em milissegundos com `Trend.add()`, usando o valor de `timings.duration` da resposta. O segundo argumento de `new Trend(nome, true)` indica ao k6 que os valores representam tempo.

| Métrica | Requisição |
| --- | --- |
| `listagem_produtos_duration` | `GET /products` |
| `pesquisa_produtos_duration` | `GET /search/products?q=termo` |

Nos testes `products`, `closed` e `open`, consulte a coluna `avg` de cada métrica no resumo do k6 para comparar a duração média de cada endpoint com o limite de 400 ms. As pausas do `sleep()` e a consulta a `GET /status` ficam fora dessas duas métricas.

### Thresholds por endpoint

Em [performance.tes.js](tests/performance.tes.js), os cenários `products`, `closed` e `open` avaliam os limites da listagem e da pesquisa separadamente.

| Endpoint | Duração média de até 400 ms (`avg<=400`) | Erros de até 1% (`rate<=0.01`) |
| --- | --- | --- |
| `GET /products` | `listagem_produtos_duration` | `listagem_produtos_erros` |
| `GET /search/products` | `pesquisa_produtos_duration` | `pesquisa_produtos_erros` |

Em [load.js](helpers/load.js), cada métrica `Rate` registra uma amostra por requisição. Para este teste, consideramos erro da aplicação uma resposta HTTP 5xx, como 503. Respostas 4xx e falhas de conexão ficam fora da contagem de erros da aplicação, mas falham no check de status 200.

O threshold de checks continua exigindo 100% de sucesso em todos os cenários. Assim, mesmo que a taxa de erros fique dentro do limite de 1%, um check com falha reprova a execução. Para identificar qual limite foi ultrapassado, consulte cada métrica na seção `THRESHOLDS` do resumo do k6.

## CT-01 - Modelo Fechado de Carga

Em [performance.tes.js](tests/performance.tes.js), o executor `ramping-vus` controla quantos usuários virtuais executam o fluxo de produtos ao mesmo tempo. Cada VU precisa terminar uma iteração antes de iniciar a próxima. Por isso, se a API demorar mais para responder, o mesmo número de usuários fará menos requisições por segundo.

O cenário começa com 0 VUs e usa três etapas (`stages`) ao longo de dois minutos.

| Etapa | Duração | Usuários virtuais |
| --- | --- | --- |
| Ramp-up | 30 segundos | Aumenta de 0 para 10 |
| Sustentação | 1 minuto | Mantém 10 |
| Ramp-down | 30 segundos | Reduz de 10 para 0 |

### Tempo de interação (Think Time)

No cenário `closed`, [load.js](helpers/load.js) usa `sleep(thinkTime)` para simular o tempo que o usuário leva para observar os produtos. Cada VU espera um segundo entre a listagem e a pesquisa e mais um segundo após a pesquisa. Essas pausas entram na duração da iteração (`iteration_duration`) e ficam fora do tempo das requisições HTTP (`http_req_duration`).

O cenário usa o mesmo `setup()`, os termos do `SharedArray` e os checks do teste rápido de produtos. Para conferir os cinco termos uma vez, sem pausas, use `TEST=products`.

## CT-02 - Modelo Aberto de Carga

Em [performance.tes.js](tests/performance.tes.js), o executor `ramping-arrival-rate` controla quantas iterações começam por segundo (`timeUnit: '1s'`). O k6 pode iniciar uma nova iteração com outro VU enquanto o anterior aguarda a resposta da API.

| Etapa | Duração | Iterações por segundo |
| --- | --- | --- |
| Ramp-up | 30 segundos | Aumenta de 0 para 40 |
| Sustentação | 1 minuto | Mantém 40 |
| Ramp-down | 30 segundos | Reduz de 40 para 0 |

Cada iteração lista os produtos e depois pesquisa um termo do `SharedArray`, sem pausas. Durante a sustentação, 40 iterações por segundo correspondem a aproximadamente 80 requisições por segundo quando o fluxo se estabiliza. A média geral do relatório inclui as etapas de subida e descida.

O k6 reserva 130 VUs (`preAllocatedVUs`). Por exemplo, se cada iteração levar 3 segundos, serão necessários cerca de 120 VUs para iniciar 40 iterações por segundo. A métrica `dropped_iterations` indica quantas iterações programadas o k6 deixou de iniciar.

Para avaliar o resultado, verifique os thresholds de cada endpoint. Mesmo com todas as respostas HTTP 200, o k6 encerra com código de erro se a duração média ultrapassar 400 ms.

## Relatórios HTML do Web Dashboard

- [CT-01 — Modelo fechado](reports/CT-01-modelo-fechado.html)
- [CT-02 — Modelo aberto](reports/CT-02-modelo-aberto.html)

Para visualizar os gráficos, abra o arquivo HTML localmente no navegador. Se estiver no GitHub, baixe o arquivo primeiro.

### Como gerar os relatórios

Com a API em execução, abra um terminal Bash na raiz do projeto. Execute um cenário por vez para evitar que a carga de um interfira nos resultados do outro. Os comandos abaixo substituem os arquivos existentes em `reports/`.

```bash
mkdir -p reports

K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_PORT=-1 \
K6_WEB_DASHBOARD_EXPORT=reports/CT-01-modelo-fechado.html \
k6 run -e TEST=closed tests/performance.tes.js
```

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_PORT=-1 \
K6_WEB_DASHBOARD_EXPORT=reports/CT-02-modelo-aberto.html \
k6 run -e TEST=open tests/performance.tes.js
```

A opção `K6_WEB_DASHBOARD_PORT=-1` desativa o servidor do painel ao vivo. O k6 grava o HTML ao final da execução, inclusive quando um threshold é violado. Nesse caso, o k6 retorna o código 99. Consulte a seção `THRESHOLDS` no terminal para identificar as métricas que ultrapassaram os limites.

## Evidências de desempenho

Na execução do CT-02 registrada nos relatórios, a duração média ultrapassou o limite de 400 ms nos dois endpoints. Todas as consultas retornaram HTTP 200.

| Endpoint | Média no CT-01 | Média no CT-02 |
| --- | ---: | ---: |
| `GET /products` | 51,14 ms | 678,18 ms |
| `GET /search/products` | 52,77 ms | 1.603,20 ms |

O [relatório de evidências em PDF](docs/evidencias-testes-performance.pdf) apresenta as requisições, o comparativo das execuções e os comandos para reproduzir os testes.
