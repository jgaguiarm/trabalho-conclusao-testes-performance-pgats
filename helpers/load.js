import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { getProducts } from './requests/getProducts.js';
import { getSearchProducts } from './requests/getSearchProducts.js';

const listagemDuration = new Trend('listagem_produtos_duration', true);
const pesquisaDuration = new Trend('pesquisa_produtos_duration', true);
const listagemErros = new Rate('listagem_produtos_erros');
const pesquisaErros = new Rate('pesquisa_produtos_erros');

export function load(baseUrl, term, thinkTime = 0) {
  const products = getProducts(baseUrl);
  listagemDuration.add(products.timings.duration);
  listagemErros.add(products.status >= 500 && products.status < 600);
  check(products, {
    'listagem retorna 200': (res) => res.status === 200,
    'listagem contém produtos': (res) => res.status === 200 && res.json('items').length > 0,
  });

  if (thinkTime > 0) sleep(thinkTime);

  const search = getSearchProducts(baseUrl, term);
  pesquisaDuration.add(search.timings.duration);
  pesquisaErros.add(search.status >= 500 && search.status < 600);
  check(search, {
    'pesquisa retorna 200': (res) => res.status === 200,
    'pesquisa encontra o produto solicitado': (res) =>
      res.status === 200 && res.json('items').some((item) => item.name.includes(term)),
  });

  if (thinkTime > 0) sleep(thinkTime);
}
