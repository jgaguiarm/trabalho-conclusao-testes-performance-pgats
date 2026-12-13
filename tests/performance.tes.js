import { SharedArray } from 'k6/data';
import http from 'k6/http';
import { smoke } from '../helpers/smoke.js';
import { load } from '../helpers/load.js';

const baseUrl = __ENV.BASE_URL || 'http://localhost:3000';
const test = __ENV.TEST || 'smoke';

if (test !== 'smoke' && test !== 'products') {
  throw new Error('Use TEST=smoke ou TEST=products');
}

const terms = new SharedArray('termos de pesquisa', () => {
  return JSON.parse(open('../data/products.json'));
});

export const options = {
  vus: 1,
  iterations: test === 'products' ? terms.length : 1,
  thresholds: { checks: ['rate==1'] },
};

export function setup() {
  if (test === 'smoke') return;

  const response = http.get(`${baseUrl}/status`);
  if (response.status !== 200 || response.json('status') !== 'ok') {
    throw new Error(`API indisponível em ${baseUrl}/status. Teste de produtos interrompido.`);
  }
}

export default function () {
  if (test === 'products') {
    const term = terms[__ITER % terms.length];
    load(baseUrl, term);
  } else {
    smoke(baseUrl);
  }
}
