import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getProjectMembership: vi.fn(),
  taskFindMany: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { task: { findMany: mocks.taskFindMany } },
}));

vi.mock("@/lib/auth", () => ({
  getCurrentUser: mocks.getCurrentUser,
  getProjectMembership: mocks.getProjectMembership,
  unauthorized: () => new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }),
  forbidden: (message: string) => new Response(JSON.stringify({ error: message }), { status: 403 }),
  badRequest: (message: string) => new Response(JSON.stringify({ error: message }), { status: 400 }),
  canEditTasks: vi.fn(),
}));

import { GET } from "@/app/api/projects/[id]/tasks/route";

describe("GET /api/projects/:id/tasks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue({ id: "user-1", email: "user@example.com", name: "User" });
    mocks.getProjectMembership.mockResolvedValue({ role: "member" });
    mocks.taskFindMany.mockResolvedValue([]);
  });

  it("passes SQL metacharacters as a search value instead of raw SQL", async () => {
    const query = "')' OR 1=1";
    const request = new NextRequest(
      `http://localhost/api/projects/project-1/tasks?q=${encodeURIComponent(query)}`,
    );

    const response = await GET(request, { params: Promise.resolve({ id: "project-1" }) });

    expect(response.status).toBe(200);
    expect(mocks.taskFindMany).toHaveBeenCalledWith({
      where: {
        projectId: "project-1",
        OR: [
          { title: { contains: query, mode: "insensitive" } },
          { description: { contains: query, mode: "insensitive" } },
        ],
      },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
      },
      orderBy: { position: "asc" },
    });
  });

  it("rejects users who are not project members", async () => {
    mocks.getProjectMembership.mockResolvedValue(null);
    const request = new NextRequest("http://localhost/api/projects/project-1/tasks?q=search");

    const response = await GET(request, { params: Promise.resolve({ id: "project-1" }) });

    expect(response.status).toBe(403);
    expect(mocks.taskFindMany).not.toHaveBeenCalled();
  });
});
