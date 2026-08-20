# SQL Injection Proof

## Before Fix

The vulnerable implementation constructed SQL by interpolating `projectId` and `q` into a string and executed it with `prisma.$queryRawUnsafe`.

Run:

```sh
bash scripts/prove-sql-injection.sh
```

Observed response:

```text
<!-- Paste the actual terminal output here. -->
```

## After Fix

The task search now uses Prisma `findMany` filters, so the injection-shaped value is treated as search text rather than SQL syntax.

Run:

```sh
bash scripts/prove-sql-injection.sh
```

Focused test:

```sh
docker-compose exec web npx vitest run src/tests/tasks-route.test.ts
```

Observed response:

```text
<!-- Paste the actual terminal output here. -->
```# SQL Injection Verification

The proof script is [scripts/prove-sql-injection.sh](scripts/prove-sql-injection.sh).
It uses the seeded `dev@example.com` account and `password123`.

## Before Fix

Run:

```bash
bash scripts/prove-sql-injection.sh
```

Observed response:

> TODO: paste the actual terminal output here. Do not infer or fabricate it.

The vulnerable implementation was in [src/app/api/projects/[id]/tasks/route.ts](src/app/api/projects/[id]/tasks/route.ts), where the `q` value was interpolated into SQL passed to `$queryRawUnsafe`.

## After Fix

Run:

```bash
bash scripts/prove-sql-injection.sh
```

Observed response:

> TODO: paste the actual terminal output here after running the script against the fixed application.

The fixed implementation uses Prisma's parameterized `findMany` filters for the task search.