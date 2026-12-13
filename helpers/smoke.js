import { check } from 'k6';
import { postUserRegister } from './requests/postUserRegister.js';
import { postUserLogin } from './requests/postUserLogin.js';

export function smoke(baseUrl) {
  const user = {
    name: 'Usuário Smoke',
    email: `smoke-${Date.now()}-${__VU}-${__ITER}@example.local`,
    password: 'smoke123',
  };

  const registration = postUserRegister(baseUrl, user);
  const created = check(registration, {
    'cadastro retorna 201': (res) => res.status === 201,
  });
  if (!created) return;

  const login = postUserLogin(baseUrl, user);
  check(login, {
    'login retorna 200': (res) => res.status === 200,
    'login retorna token': (res) => res.status === 200 && !!res.json('token'),
    'login identifica o usuário cadastrado': (res) =>
      res.status === 200 && res.json('user.email') === user.email,
  });
}
