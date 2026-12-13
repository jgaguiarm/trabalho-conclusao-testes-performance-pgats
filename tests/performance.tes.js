import { SharedArray } from 'k6/data';
import http from 'k6/http';
import { smoke } from '../helpers/smoke.js';
import { load } from '../helpers/load.js';

const baseUrl = __ENV.BASE_URL || 'http://localhost:3000';
const test = __ENV.TEST || 'smoke';

const terms = new SharedArray('termos de pesquisa', () => {
  return JSON.parse(open('../data/products.json'));
});

// CT-01 - Modelo Fechado: carga baseada na quantidade de usuários virtuais
const closed = {
  executor: 'ramping-vus',
  startVUs: 0,
  stages: [
    { duration: '30s', target: 10 }, // Ramp-up
    { duration: '1m', target: 10 },  // Sustentação
    { duration: '30s', target: 0 },  // Ramp-down
  ],
};

// CT-02 - Modelo Aberto: carga baseada na taxa de chegada de iterações
const openLoad = {
  executor: 'ramping-arrival-rate',
  startRate: 0,
  timeUnit: '1s',
  preAllocatedVUs: 130,
  stages: [
    { duration: '30s', target: 40 }, // Ramp-up
    { duration: '1m', target: 40 },  // Sustentação
    { duration: '30s', target: 0 },  // Ramp-down
  ],
};

const quick = {
  executor: 'shared-iterations',
  vus: 1,
  iterations: test === 'products' ? terms.length : 1,
};

const scenarios = { smoke: quick, products: quick, closed, open: openLoad };

if (!Object.keys(scenarios).includes(test)) {
  throw new Error('Use TEST=smoke, TEST=products, TEST=closed ou TEST=open');
}

const thresholds = { checks: ['rate==1'] };

if (test !== 'smoke') {
  thresholds.listagem_produtos_duration = ['avg<=400'];
  thresholds.pesquisa_produtos_duration = ['avg<=400'];
  thresholds.listagem_produtos_erros = ['rate<=0.01'];
  thresholds.pesquisa_produtos_erros = ['rate<=0.01'];
}

export const options = {
  scenarios: { [test]: scenarios[test] },
  thresholds,
};

export function setup() {
  if (test === 'smoke') return;

  const response = http.get(`${baseUrl}/status`);
  if (response.status !== 200 || response.json('status') !== 'ok') {
    throw new Error(`API indisponível em ${baseUrl}/status. Teste de produtos interrompido.`);
  }
}

export default function () {
  if (test !== 'smoke') {
    const term = terms[__ITER % terms.length];
    load(baseUrl, term, test === 'closed' ? 1 : 0);
  } else {
    smoke(baseUrl);
  }
}
