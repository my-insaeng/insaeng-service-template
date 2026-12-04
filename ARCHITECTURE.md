# Architecture

This service follows the shared insaeng service architecture. The canonical document is [insaeng-service-config/ARCHITECTURE.md](https://github.com/my-insaeng/insaeng-service-config/blob/main/ARCHITECTURE.md). Read it for the reasoning, the request flow, and the database and testing conventions. This page is a summary, and the canonical document wins where they differ.

## Layout

```text
src/
  domain/<feature>/
    entity.ts          types and the rules that apply to them
    repo.ts            the port: the data the feature needs, in domain terms
    use-case.ts        the operations the service offers
  data/
    sources/<system>/  connection and raw calls to one external system
    <feature>/repo.ts  the adapter that implements the feature's port
  app/
    config.ts          config, validated with zod
    http/<feature>/routes.ts
  main.ts              the composition root
```

## Layers

- **Domain** holds what the service does. It does no I/O and imports no framework or database code, so it runs the same in a test as in production. It may import other features' domain code.
- **Data** makes the domain's ports real. A data source owns the connection and the raw calls, parses what comes back with zod, and returns rows or response shapes, not domain types. A repo adapter implements one feature's port, picks the data sources behind it, and maps their shapes to entities. Data depends on the domain and never on `app/`.
- **App** is how the outside world reaches the service. Routes map HTTP requests to use cases and the results back to responses. They receive the use cases they call rather than building them. App depends on the domain and never on `data/`.
- **`main.ts`** is the only file that sees every layer. It loads config, builds the data sources, passes them into the repo adapters, passes the adapters into the use cases, passes the use cases into the app, and starts the server. Each use case is a factory that takes a typed `deps` object. There is no DI container.

`@insaeng/eslint-config` enforces this layout and these import directions in `pnpm lint`.
