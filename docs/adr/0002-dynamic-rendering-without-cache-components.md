# 2. Classic dynamic rendering instead of Cache Components

- Status: accepted
- Date: 2026-12-08

## Context and problem statement

`create-next-app` for Next.js 16 enables `cacheComponents` (and partial prefetching). With it,
any read of `cookies()` must sit behind a `<Suspense>` boundary or `'use cache: private'`, and
static shells are prerendered. Every Forkcast page except the landing page is personal: it reads
the session cookie and the user's own data. Should we adopt Cache Components?

## Considered options

1. Keep `cacheComponents: true` and restructure every page into a static shell plus
   suspended, session-reading islands, with cache tags invalidated on each mutation.
2. **Disable it** and use classic dynamic rendering: a page that reads cookies renders per request.

## Decision outcome

Chosen option: **2**. Almost nothing on a page is shareable between users, so a static shell would
hold little more than the navigation. The extra moving parts (cache lifetimes, tags, `updateTag`
after every write) would add risk without a visible win at this scale.

### Consequences

- Good: simple mental model; `requireUser()` can sit at the top of the `(app)` layout.
- Good: after a mutation, `router.refresh()` is enough to show fresh data.
- Bad: no instant static shell on navigation; mitigated by `loading.tsx` skeletons.
- Revisit if pages grow shared, cacheable content (e.g. public recipe pages).
