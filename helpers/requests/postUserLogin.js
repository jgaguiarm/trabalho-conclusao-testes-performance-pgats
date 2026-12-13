import http from 'k6/http';

export function postUserLogin(baseUrl, { email, password }) {
  return http.post(`${baseUrl}/auth/login`, JSON.stringify({ email, password }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
