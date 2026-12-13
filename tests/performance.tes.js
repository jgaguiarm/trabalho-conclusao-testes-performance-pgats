import { smoke } from '../helpers/smoke.js';

export const options = {
  vus: 1,
  iterations: 1,
  thresholds: { checks: ['rate==1'] },
};

export default function () {
  smoke(__ENV.BASE_URL || 'http://localhost:3000');
}
