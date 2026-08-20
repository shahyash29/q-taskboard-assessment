# Security Review

Findings are ranked by business impact, from highest to lowest.

## 1. SQL Injection in Task Search

- **Category:** Injection
- **Severity:** Critical
- **File and lines:** [src/app/api/projects/[id]/tasks/route.ts](src/app/api/projects/[id]/tasks/route.ts#L23-L34)

### Description
The `q` query parameter is interpolated directly into a SQL string and executed with `prisma.$queryRawUnsafe`. An attacker can alter the intended task-search query and potentially read or manipulate data beyond the authorized project, depending on database permissions.

### Recommended Fix
Use Prisma's parameterized tagged SQL API, such as `Prisma.sql`, for dynamic values, or replace the raw query with `prisma.task.findMany` and parameterized `contains` filters. Preserve the project-membership check and test search input containing SQL metacharacters.

### Bug Proof
- `q` is read from the request at line 23.
- It is inserted into the SQL string at line 31.
- The constructed string is executed at line 34 with `prisma.$queryRawUnsafe`.

**Observed response:** _Pending terminal evidence._

## 2. Task Update Authorization Bypass

- **Category:** Broken Access Control
- **Severity:** High
- **File and lines:** [src/app/api/tasks/[id]/route.ts](src/app/api/tasks/[id]/route.ts#L16-L31)

### Description
The PATCH handler authenticates the caller but does not verify membership in the task's project or require an editable project role before updating the task. Any authenticated user who obtains a task ID can change task data, including title, status, assignee, or position, across project boundaries.

### Recommended Fix
After loading the task, call `getProjectMembership(user.id, existing.projectId)`, reject non-members, and require `canEditTasks(membership.role)` before calling `prisma.task.update`. Add focused tests for unauthenticated users, non-members, viewers, and members/admins.

### Bug Proof
- Authentication is checked at lines 17-18.
- The task is loaded at line 26.
- The handler proceeds directly to `prisma.task.update` at lines 29-31 without a membership or role check.
- The DELETE handler in the same file demonstrates the expected membership and role checks at lines 39-47.

**Observed response:** _Pending terminal evidence._

## 3. Assignee Can Be Outside the Project

- **Category:** Data Integrity / Authorization
- **Severity:** High
- **File and lines:** [src/app/api/projects/[id]/tasks/route.ts](src/app/api/projects/[id]/tasks/route.ts#L60-L80); [src/schemas/task.ts](src/schemas/task.ts#L8-L14); [src/app/api/tasks/[id]/route.ts](src/app/api/tasks/[id]/route.ts#L22-L31)

### Description
Task creation and task updates accept an arbitrary existing `assigneeId` without checking whether that user is a member of the task's project. This permits cross-project assignment, creates incorrect project ownership data, and can route project work to users who should not be associated with it.

### Recommended Fix
When `assigneeId` is non-null, query `Membership` using the task's `projectId` and the requested user ID. Reject the request if no membership exists, and apply the same validation to both POST task creation and PATCH task updates.

### Bug Proof
- The schemas accept nullable arbitrary string IDs at [src/schemas/task.ts](src/schemas/task.ts#L3-L14).
- POST writes `parsed.data.assigneeId` directly at [src/app/api/projects/[id]/tasks/route.ts](src/app/api/projects/[id]/tasks/route.ts#L73-L80).
- PATCH passes the parsed body directly to `prisma.task.update` at [src/app/api/tasks/[id]/route.ts](src/app/api/tasks/[id]/route.ts#L22-L31).
- Neither path performs a membership lookup for the assignee.

**Observed response:** _Pending terminal evidence._

## 4. Password Hashes Exposed Through Project Details

- **Category:** Sensitive Data Exposure
- **Severity:** Medium
- **File and lines:** [src/app/api/projects/[id]/route.ts](src/app/api/projects/[id]/route.ts#L25-L40)

### Description
The project detail query includes complete related `User` records for the owner, project members, task assignees, and task creators. Because `User` contains `passwordHash`, the API response can disclose password hashes to any authorized project member.

### Recommended Fix
Replace relation-wide includes with explicit `select` clauses containing only required public fields, such as `id`, `name`, and `email`. Exclude `passwordHash` from every user relation returned by project and task APIs, and add a response-shape regression test.

### Bug Proof
- `owner: true` is used at line 28.
- Membership users are included with `user: true` at lines 29-30.
- Task assignees and creators are included with `assignee: true` and `createdBy: true` at lines 32-35.
- The `User` model contains `passwordHash` in [prisma/schema.prisma](prisma/schema.prisma#L24-L35).

**Observed response:** _Pending terminal evidence._
