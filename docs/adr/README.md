# Architecture decision records

Decisions that shaped Forkcast, written in the [MADR](https://adr.github.io/madr/) format. Each record
is immutable once accepted; a later decision supersedes it with a new record.

| #                                                          | Decision                                                     | Status   | Date       |
| ---------------------------------------------------------- | ------------------------------------------------------------ | -------- | ---------- |
| [0001](0001-nextjs-full-stack-single-deployable.md)        | Next.js App Router as one deployable for UI and REST API     | Accepted | 2026-12-08 |
| [0002](0002-dynamic-rendering-without-cache-components.md) | Classic dynamic rendering instead of Cache Components        | Accepted | 2026-12-08 |
| [0003](0003-drizzle-orm-and-sql-migrations.md)             | Drizzle ORM with SQL migrations instead of Prisma            | Accepted | 2026-12-08 |
| [0004](0004-database-sessions-and-argon2id.md)             | Server-side sessions in PostgreSQL, argon2id password hashes | Accepted | 2026-12-08 |
| [0005](0005-dimension-aware-quantities-and-exact-undo.md)  | Dimension-aware quantities and stored pantry deductions      | Accepted | 2026-12-08 |

## Writing a new ADR

1. Copy the newest record, bump the number and give it a short, hyphenated title.
2. Fill in context, the options you looked at and the decision with its consequences.
3. Add it to the table above in the same pull request as the change it describes.
