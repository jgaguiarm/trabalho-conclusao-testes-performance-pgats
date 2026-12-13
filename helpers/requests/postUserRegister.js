import http from 'k6/http';

export function postUserRegister(baseUrl, user) {
  return http.post(`${baseUrl}/auth/register`, JSON.stringify(user), {
    headers: { 'Content-Type': 'application/json' },
  });
}
