import http from 'k6/http';

export function getSearchProducts(baseUrl, term) {
  return http.get(`${baseUrl}/search/products?q=${encodeURIComponent(term)}`, {
    tags: { name: 'GET /search/products' },
  });
}
