# ADR 0001 — Expo + npm workspaces instead of a React web framework

**Status:** accepted

## Context

The brief asks for a cross-platform recreation with production-grade structure.
The reference product is a native iOS app. A web-first framework would optimise
for the wrong platform: gestures, haptics and the sheet/keyboard behaviour are
the product.

## Decision

Use **Expo (SDK 58) with Expo Router** for iOS, Android and web from one
codebase, organised as an npm-workspaces monorepo:

- `apps/mobile` owns routes, composition and platform adapters.
- `packages/{domain,state,data,design}` own rules, machines, persistence and
  visual language.

No build step for packages: Metro compiles TypeScript sources directly, and
Vitest imports the same files. There is one copy of every rule.

## Consequences

- Native and web share interaction logic and tokens, which is the point.
- Web-specific code is confined to `lib/repository.ts` and `lib/share.ts`.
- Expo's Continuous Native Generation means `ios/` and `android/` are never
  hand-edited; native configuration lives in `app.json`.
- We give up server rendering and server components. For a private, local-first
  task app that is a benefit: there is no server state to render.
- Package boundaries are conventions, not enforced by a build graph. Review
  protects them; a tool like Nx would be overkill at five packages.
