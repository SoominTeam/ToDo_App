import type {
  Task,
  CreateTaskInput,
  UpdateTaskInput,
} from "./types";

// آدرس بک‌اند از متغیر محیطی خوانده می‌شود.
const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"
).replace(/\/+$/, "");

const API_BASE_URL = `${API_URL}/api/tasks`;

export async function getTasks(): Promise<Task[]> {
  const res = await fetch(API_BASE_URL);

  if (!res.ok) {
    throw new Error("SERVER_ERROR");
  }

  return res.json();
}

export async function createTask(
  data: CreateTaskInput,
): Promise<Task> {
  const res = await fetch(API_BASE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...data,
      priority: data.priority ?? "MEDIUM",
    }),
  });

  if (!res.ok) {
    const errorData = await res.json();
    throw { response: { data: errorData } };
  }

  return res.json();
}

export async function updateTaskStatus(
  taskId: number,
  newStatus: "TODO" | "DONE" | "EXPIRED",
): Promise<Task> {
  const res = await fetch(`${API_BASE_URL}/${taskId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: newStatus }),
  });

  if (!res.ok) {
    const errorData = await res.json();
    throw { response: { data: errorData } };
  }

  return res.json();
}

export async function updateTask(
  taskId: number,
  data: UpdateTaskInput,
): Promise<Task> {
  const res = await fetch(`${API_BASE_URL}/${taskId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const errorData = await res.json();
    throw { response: { data: errorData } };
  }

  return res.json();
}

export async function deleteTask(taskId: number): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/${taskId}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({
      error: "SERVER_ERROR",
    }));

    throw { response: { data: errorData } };
  }
}