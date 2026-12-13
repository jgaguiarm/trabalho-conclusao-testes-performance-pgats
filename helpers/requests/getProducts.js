import http from 'k6/http';

export function getProducts(baseUrl) {
  return http.get(`${baseUrl}/products`);
}
