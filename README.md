# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is currently not compatible with SWC. See [this issue](https://github.com/vitejs/vite-plugin-react/issues/428) for tracking the progress.

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

## CI branches (self-hosted runners)

| Branch    | Workflow              | Runner labels        | Build / URL (default) |
|-----------|----------------------|----------------------|------------------------|
| `staging` | `deploy-staging.yml` | `self-hosted`, `staging` | `build:staging`, base `/chalochutti/`, same API as `.env.staging` |
| `uat`     | `deploy-uat.yml`     | `self-hosted`, `uat`     | `build:uat`, base `/chalochutti/`, API `https://api-staging.chalochutti.com/staycore/api/v1` |
| `main`    | `deploy-production.yml` | `self-hosted`, `production` | `build:production`, app at `/` |

On GitHub, add an **uat** environment with `DEPLOY_DIR` and `VITE_GOOGLE_MAPS_API_KEY` (API URL is fixed in `.env.uat` / `deploy-uat.yml`, not staging’s). Register the UAT server runner with labels `self-hosted` and `uat`.

## Production deployment

- **Base path:** The app is built with base path `/chalochutti/` (see `vite.config.ts`). Deploy the `dist/` folder so the app is served at **`https://your-domain.com/chalochutti/`**. The login page will be at `https://your-domain.com/chalochutti/auth/login`. If you serve the app at root (`/`) instead, assets will 404 and the app will not load; in that case set `base: "/"` in `vite.config.ts` and rebuild.
- **API URL:** Set `VITE_API_BASE_URL` when building (e.g. in CI or `.env.production`) so production uses your real API, e.g. `VITE_API_BASE_URL=https://api.your-domain.com/api`.
- **SPA fallback:** Ensure your server returns `index.html` for all routes under the base path (e.g. `/chalochutti/*`) so client-side routing works.
