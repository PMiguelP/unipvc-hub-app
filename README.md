# UNIPVC Hub (aplicação web)

Espaços de estudo em tempo real, marketplace e apontamentos para os estudantes do IPVC.
Projeto Final de Sistemas de Informação em Rede, 2026/2027.

A API está em [Estvexx/Back_UnipvcHUB](https://github.com/Estvexx/Back_UnipvcHUB).

## Tecnologias

Svelte 5 e SvelteKit, TypeScript, Tailwind CSS, TanStack Query, Socket.IO e Keycloak (OAuth2 com PKCE).

## Executar localmente

Requer Node.js 22 ou superior e pnpm.

```bash
cp .env.example .env
pnpm install
pnpm dev
```

O endereço `http://localhost:5173/auth/callback` tem de estar autorizado no cliente do Keycloak para o login funcionar.

## Publicar no Render

O `render.yaml` define o serviço. As variáveis `VITE_*` são lidas durante o build, por isso qualquer alteração exige novo deploy.
Depois de publicar, autoriza no Keycloak `https://<endereço>/auth/callback`, a origem `https://<endereço>` e, para terminar sessão, `https://<endereço>/login`.

## Organização

- `src/routes`: páginas.
- `src/lib/services`: pedidos à API e conversão dos dados.
- `src/lib/http`: sessão, cliente HTTP e Socket.IO.
- `src/hooks.server.ts`: encaminha `/api` para a API, que não tem CORS.
