import { check } from 'k6';
import { getProducts } from './requests/getProducts.js';
import { getSearchProducts } from './requests/getSearchProducts.js';

export function load(baseUrl, term) {
  const products = getProducts(baseUrl);
  check(products, {
    'listagem retorna 200': (res) => res.status === 200,
    'listagem contém produtos': (res) => res.status === 200 && res.json('items').length > 0,
  });

  const search = getSearchProducts(baseUrl, term);
  check(search, {
    'pesquisa retorna 200': (res) => res.status === 200,
    'pesquisa encontra o produto solicitado': (res) =>
      res.status === 200 && res.json('items').some((item) => item.name.includes(term)),
  });
}
