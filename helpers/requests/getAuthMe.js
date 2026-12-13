import http from 'k6/http';

export function getAuthMe(baseUrl, token) {
  return http.get(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}
