import { check, sleep } from 'k6';
import { getProducts } from './requests/getProducts.js';
import { getSearchProducts } from './requests/getSearchProducts.js';

export function load(baseUrl, term, thinkTime = 0) {
  const products = getProducts(baseUrl);
  check(products, {
    'listagem retorna 200': (res) => res.status === 200,
    'listagem contém produtos': (res) => res.status === 200 && res.json('items').length > 0,
  });

  if (thinkTime > 0) sleep(thinkTime);

  const search = getSearchProducts(baseUrl, term);
  check(search, {
    'pesquisa retorna 200': (res) => res.status === 200,
    'pesquisa encontra o produto solicitado': (res) =>
      res.status === 200 && res.json('items').some((item) => item.name.includes(term)),
  });

  if (thinkTime > 0) sleep(thinkTime);
}
