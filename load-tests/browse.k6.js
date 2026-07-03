// k6 load test for the public catalog browse path (read-heavy hot path).
//   k6 run -e BASE_URL=https://api.gep.example.com load-tests/browse.k6.js
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:4000';

export const options = {
  stages: [
    { duration: '30s', target: 50 }, // ramp up
    { duration: '1m', target: 200 }, // sustain
    { duration: '2m', target: 500 }, // peak
    { duration: '30s', target: 0 }, // ramp down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'], // <1% errors
    http_req_duration: ['p(95)<400', 'p(99)<800'], // latency budget (ms)
  },
};

export default function () {
  const list = http.get(`${BASE}/api/v1/courses?pageSize=20`);
  check(list, {
    'catalog 200': (r) => r.status === 200,
    'has envelope': (r) => r.json('success') === true,
  });

  const health = http.get(`${BASE}/api/health/live`);
  check(health, { 'live 200': (r) => r.status === 200 });

  sleep(1);
}
