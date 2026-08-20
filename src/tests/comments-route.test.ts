import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getProjectMembership: vi.fn(),
  taskFindUnique: vi.fn(),
  commentFindMany: vi.fn(),
  commentCreate: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    task: { findUnique: mocks.taskFindUnique },
    comment: {
      findMany: mocks.commentFindMany,
      create: mocks.commentCreate,
    },
  },
}));

vi.mock("@/lib/auth", () => ({
  getCurrentUser: mocks.getCurrentUser,
  getProjectMembership: mocks.getProjectMembership,
  unauthorized: () => new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }),
  forbidden: (message: string) => new Response(JSON.stringify({ error: message }), { status: 403 }),
  notFound: (message: string) => new Response(JSON.stringify({ error: message }), { status: 404 }),
  badRequest: (message: string) => new Response(JSON.stringify({ error: message }), { status: 400 }),
  canEditTasks: (role: string) => role === "admin" || role === "member",
}));

import { GET, POST } from "@/app/api/tasks/[id]/comments/route";

const task = { projectId: "project-1" };
const user = { id: "user-1", email: "user@example.com", name: "User" };

function request(method: "GET" | "POST", body?: unknown) {
  return new NextRequest("http://localhost/api/tasks/task-1/comments", {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    headers: { "Content-Type": "application/json" },
  });
}

const params = { params: Promise.resolve({ id: "task-1" }) };

describe("task comments routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.taskFindUnique.mockResolvedValue(task);
    mocks.getProjectMembership.mockResolvedValue({ role: "member" });
    mocks.commentFindMany.mockResolvedValue([]);
    mocks.commentCreate.mockResolvedValue({
      id: "comment-1",
      taskId: "task-1",
      authorId: "user-1",
      body: "Looks good",
      createdAt: new Date().toISOString(),
      author: user,
    });
  });

  it("requests comments in oldest-to-newest order", async () => {
    const response = await GET(request("GET"), params);

    expect(response.status).toBe(200);
    expect(mocks.commentFindMany).toHaveBeenCalledWith({
      where: { taskId: "task-1" },
      include: { author: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "asc" },
    });
  });

  it("denies viewers from posting comments", async () => {
    mocks.getProjectMembership.mockResolvedValue({ role: "viewer" });

    const response = await POST(request("POST", { body: "Nope" }), params);

    expect(response.status).toBe(403);
    expect(mocks.commentCreate).not.toHaveBeenCalled();
  });

  it("denies outsiders from reading and posting comments", async () => {
    mocks.getProjectMembership.mockResolvedValue(null);

    const getResponse = await GET(request("GET"), params);
    const postResponse = await POST(request("POST", { body: "Nope" }), params);

    expect(getResponse.status).toBe(403);
    expect(postResponse.status).toBe(403);
    expect(mocks.commentFindMany).not.toHaveBeenCalled();
    expect(mocks.commentCreate).not.toHaveBeenCalled();
  });

  it("uses the authenticated user as the comment author", async () => {
    const response = await POST(request("POST", { body: "Looks good", authorId: "different-user" }), params);

    expect(response.status).toBe(201);
    expect(mocks.commentCreate).toHaveBeenCalledWith({
      data: {
        taskId: "task-1",
        authorId: "user-1",
        body: "Looks good",
      },
      include: { author: { select: { id: true, name: true, email: true } } },
    });
  });
});
