# Shared module

Owns reusable layout, navigation, state, hooks, configuration, and request contracts used by multiple application modules.

## Interface

```tsx
import { AppStateProvider, Container, Footer, Navigation } from '@/modules/shared';
```

The home route uses the shared provider for theme and drawer state. Project lists are passed directly to the work module and are not read there from global state.

## Request error

`RequestError` represents a request failure with a numeric `code` and readable `message`.

```ts
import { RequestError } from '@/modules/shared';

throw new RequestError({
  code: 404,
  message: 'Project not found.',
});
```

## Files

- `index.ts`: public exports for the shared module.
- `components/container/*`: polymorphic layout wrapper, styles, and tests.
- `components/error-page/*`: shared full-page not-found and recovery presentation.
- `components/navigation/*`: responsive home navigation, active-section hook, styles, and tests.
- `components/footer/*`: shared footer, styles, and tests.
- `components/global-error/*`: root application failure presentation, styles, and tests.
- `components/error-boundary/*`: reusable client error boundary.
- `config/constants.ts`: environment-aware portfolio API and site origins, site name, and chat request counts shared by browser and server enforcement. Development reads API data from `http://127.0.0.1:4173`; production uses the published GitHub Pages API.
- `errors/request.error.ts`: shared request error implementation.
- `errors/request.error.test.ts`: constructor contract tests.
- `services/rate-limit.service.ts`: distributed production quotas with a local in-memory fallback.
- `services/request-protection.service.ts`: same-origin checks, browser conversation identities, IP-derived quota identities, and composed request quotas.
- `server/index.ts`: server-only public boundary used by the root API proxy and route handlers.
- `services/*.test.ts`: rate-limit, origin, and request-identity behavior coverage.
- `hooks/use-scroll-spy/*`: reusable section-observation hook and tests.
- `providers/app-state/app-state.provider.tsx`: theme and drawer client state.

The root `proxy.ts` selects and enforces the named quota for `/api/chat` and `/api/mcp`. Route handlers keep only their own payload, origin, streaming, and response behavior.
