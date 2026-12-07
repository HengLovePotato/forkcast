# Forkcast documentation

Organised with [Diátaxis](https://diataxis.fr/): pick the kind of help you need.

|                 | Learning                                                                                                                                         | Working                                                                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Practical**   | **Tutorial** — [Plan your first week](TUTORIAL.md): from an empty account to a finished shopping trip.                                           | **How-to guides** — [HOW-TO.md](HOW-TO.md): reset the demo, add a migration, add an API endpoint, deploy behind a proxy, run tests, back up.                       |
| **Theoretical** | **Explanation** — [Architecture](ARCHITECTURE.md) (C4, flows, state machines, data flow, limitations) and the [decision records](adr/README.md). | **Reference** — [REST API](API.md) + [openapi.yaml](openapi.yaml), [Database](DATABASE.md), configuration and scripts in the [README](../README.md#configuration). |

## Diagrams

Mermaid sources live in [`diagrams/`](diagrams/) next to rendered SVGs; the Markdown files embed
the same sources so GitHub renders them inline.

| Diagram                             | Source                                                            | Rendered                                                          |
| ----------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------- |
| Entity–relationship                 | [erd.mmd](diagrams/erd.mmd)                                       | [erd.svg](diagrams/erd.svg)                                       |
| Data flow, level 0                  | [dfd-level0.mmd](diagrams/dfd-level0.mmd)                         | [dfd-level0.svg](diagrams/dfd-level0.svg)                         |
| Data flow, level 1                  | [dfd-level1.mmd](diagrams/dfd-level1.mmd)                         | [dfd-level1.svg](diagrams/dfd-level1.svg)                         |
| C4 context                          | [c4-context.mmd](diagrams/c4-context.mmd)                         | [c4-context.svg](diagrams/c4-context.svg)                         |
| C4 container                        | [c4-container.mmd](diagrams/c4-container.mmd)                     | [c4-container.svg](diagrams/c4-container.svg)                     |
| C4 component                        | [c4-component.mmd](diagrams/c4-component.mmd)                     | [c4-component.svg](diagrams/c4-component.svg)                     |
| Sequence: sign-in                   | [sequence-auth.mmd](diagrams/sequence-auth.mmd)                   | [sequence-auth.svg](diagrams/sequence-auth.svg)                   |
| Sequence: shopping list (core flow) | [sequence-shopping-list.mmd](diagrams/sequence-shopping-list.mmd) | [sequence-shopping-list.svg](diagrams/sequence-shopping-list.svg) |
| Sequence: cooking a meal            | [sequence-cook-meal.mmd](diagrams/sequence-cook-meal.mmd)         | [sequence-cook-meal.svg](diagrams/sequence-cook-meal.svg)         |
| State: meal                         | [state-meal.mmd](diagrams/state-meal.mmd)                         | [state-meal.svg](diagrams/state-meal.svg)                         |
| State: shopping list                | [state-shopping-list.mmd](diagrams/state-shopping-list.mmd)       | [state-shopping-list.svg](diagrams/state-shopping-list.svg)       |
| Deployment                          | [deployment.mmd](diagrams/deployment.mmd)                         | [deployment.svg](diagrams/deployment.svg)                         |

Re-render after editing a source (Mermaid CLI installed globally, not as a project dependency):

```bash
npm i -g @mermaid-js/mermaid-cli
for f in docs/diagrams/*.mmd; do mmdc -i "$f" -o "${f%.mmd}.svg" -b white -t neutral; done
```

## Also in this repository

[Contributing](../CONTRIBUTING.md) · [Code of conduct](../CODE_OF_CONDUCT.md) ·
[Security policy](../SECURITY.md) · [Changelog](../CHANGELOG.md) · [Publishing to GitHub](../PUSHING.md)
