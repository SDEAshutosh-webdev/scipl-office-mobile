# SCIPL Office | Engineering handoff
**Edition 1.0 — 27 November 2026 | Architecture and implementation blueprint**

This is the handoff for an AI coding agent and the human development team. The goal is a production native iOS/Android executive and employee workspace, reproducing the V51 prototype experience without porting its browser implementation. It is a plan, reference schema and contract starter, not a built mobile application or deployed API.

## Start here
1. Read `AGENTS.md` and `START-HERE-PROMPT.md`.
2. Read `docs/01-product-and-ux.md`, `docs/02-architecture.md`, `mobile/01-mobile-architecture.md`, `mobile/02-design-system.md`.
3. Review `backend/01-backend-architecture.md`, `database/README.md`, `contracts/README.md`, `docs/03-access-control.md` and `backend/02-workflow.md` before writing any code.
4. Resolve the open decisions in `docs/06-decisions.md`. Implement the gates in `delivery/implementation-plan.md`; test against `qa/acceptance-tests.md`.

## Final stack
Bare React Native Community CLI, TypeScript strict, New Architecture (Fabric/TurboModules/Codegen), Hermes, Metro, React Navigation Native Stack and Bottom Tabs; TanStack Query for server state; Zustand for small local stores; React Hook Form + Zod; shared design system and native adapters. ASP.NET Core .NET 10 LTS modular monolith, SQL Server, EF Core for writes, Dapper for measured reporting needs, SignalR, private object storage, durable SQL outbox and .NET Worker. No Expo/Expo Router, TanStack Router, WebView UI, Kafka, microservices or Kubernetes as a starting requirement.

## What is included
- Product requirements, exact layout priorities, role and scope rules, component inventory, screen/interaction specifications, design tokens and native engine interfaces.
- Backend modules, API endpoint inventory and typed OpenAPI **draft**, task state machine, worker algorithms, SQL Server **reference DDL**, relationship/data dictionary and KPI semantics.
- Development gates, acceptance tests, threat model, observability, operational runbook, agent rules and decision log.
- Screenshots uploaded in this conversation (historical visual references, not necessarily V51). The original V51 HTML and PWA ZIP were located in the Library but original bytes could not be materialized in this environment. Add `md-dashboard-v51.html` and `md-office-v51-pwa.zip` from the Library to `ux-reference/` before pixel-level parity work. Source text from the beginning of the exact V51 HTML was inspected; base palette was confirmed. Never claim this pack contains the original V51 binary.

## Status / safety
All schema, API and workflow choices are proposed until reviewed against existing systems and approved. SQL is designed for an empty development database; it has not been executed against SQL Server. OpenAPI is a design contract, not a live service; generated clients and compatibility builds remain engineering tasks. No production credentials, employee records or secrets are supplied. Screenshots show sample/illustrative data. Do not run migrations against existing NTIS/Payroll databases without an approved integration and migration plan. No payroll, salary or finance features.

Priority in a conflict: explicit latest user requirements > approved ADR/business decisions > this blueprint > historic screenshots. Never infer a security rule from a prototype. Use `docs/06-decisions.md` to document changes and obtain approval before irreversible work.
