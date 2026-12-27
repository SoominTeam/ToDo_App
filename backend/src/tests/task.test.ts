import "dotenv/config";
import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
  vi,
} from "vitest";
import request from "supertest";
import app from "../app";
import { PrismaClient } from "@prisma/client";

vi.setConfig({ testTimeout: 15000 });

const prisma = new PrismaClient();

beforeAll(async () => {
  await prisma.task.deleteMany({});
});

beforeEach(async () => {
  await prisma.task.deleteMany({});
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Done & Dusted - Backend Automation Tests", () => {

  // (Create Task)
  describe("POST /api/tasks", () => {
    it("TC-01: باید یک وظیفه با اطلاعات معتبر ایجاد کند (201)", async () => {
      const res = await request(app)
        .post("/api/tasks")
        .send({ title: "خرید کتاب", description: "مطالعه برای امتحان" });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty("id");
      expect(res.body.title).toBe("خرید کتاب");
      expect(res.body.status).toBe("TODO");
    });

    it("TC-02: باید عنوان یک‌کاراکتری را بپذیرد (Boundary - Min)", async () => {
      const res = await request(app).post("/api/tasks").send({ title: "A" });

      expect(res.status).toBe(201);
      expect(res.body.title).toBe("A");
    });

    it("TC-03: باید عنوان ۱۰۰ کاراکتری را بپذیرد (Boundary - Max)", async () => {
      const title100 = "a".repeat(100);
      const res = await request(app)
        .post("/api/tasks")
        .send({ title: title100 });

      expect(res.status).toBe(201);
      expect(res.body.title.length).toBe(100);
    });

    it("TC-04: باید عنوان ۱۰۱ کاراکتری را رد کند (Boundary - Over Max)", async () => {
      const title101 = "a".repeat(101);
      const res = await request(app)
        .post("/api/tasks")
        .send({ title: title101 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("TITLE_TOO_LONG");
    });

    it("TC-05: باید عنوان خالی یا فقط فاصله را رد کند", async () => {
      const res1 = await request(app).post("/api/tasks").send({ title: "" });
      expect(res1.status).toBe(400);
      expect(res1.body.error).toBe("TITLE_REQUIRED");

      const res2 = await request(app)
        .post("/api/tasks")
        .send({ title: "   " });
      expect(res2.status).toBe(400);
      expect(res2.body.error).toBe("TITLE_REQUIRED");
    });

    it("TC-06: باید نوع داده نامعتبر (عدد) را رد کند", async () => {
      const res = await request(app).post("/api/tasks").send({ title: 12345 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("INVALID_INPUT");
    });

    it("TC-07: باید توضیحات ۵۰۰ کاراکتری را بپذیرد (Boundary - Max Desc)", async () => {
      const desc500 = "b".repeat(500);
      const res = await request(app)
        .post("/api/tasks")
        .send({ title: "تست توضیحات", description: desc500 });

      expect(res.status).toBe(201);
      expect(res.body.description.length).toBe(500);
    });

    it("TC-08: باید توضیحات ۵۰۱ کاراکتری را رد کند (Boundary - Over Desc)", async () => {
      const desc501 = "b".repeat(501);
      const res = await request(app)
        .post("/api/tasks")
        .send({ title: "تست", description: desc501 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("INVALID_INPUT");
    });

    it("TC-09: باید ایجاد وظیفه بدون توضیحات را بپذیرد و مقدار پیش‌فرض بدهد", async () => {
      const res = await request(app)
        .post("/api/tasks")
        .send({ title: "بدون توضیحات" });

      expect(res.status).toBe(201);
      expect(res.body.description).toBe("");
    });

    // --- تست‌های جدید اسپرینت ۴ (Task Priority) ---

    it("TC-PR-01: باید وظیفه بدون ارسال اولویت را با MEDIUM ذخیره کند", async () => {
      const response = await request(app).post("/api/tasks").send({
        title: "Priority Default Test",
        description: "Testing default priority",
      });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty("id");
      expect(response.body.priority).toBe("MEDIUM");

      const savedTask = await prisma.task.findUnique({
        where: { id: response.body.id },
      });
      expect(savedTask?.priority).toBe("MEDIUM");
    });

    it("TC-PR-03: باید اولویت نامعتبر را رد کند (400)", async () => {
      const response = await request(app)
        .post("/api/tasks")
        .send({ title: "Invalid Priority Test", priority: "URGENT" });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("INVALID_INPUT");

      const count = await prisma.task.count();
      expect(count).toBe(0);
    });
  });


  // (View Tasks)
  describe("GET /api/tasks", () => {
    it("TC-10: باید در صورت خالی بودن دیتابیس، آرایه خالی برگرداند", async () => {
      const res = await request(app).get("/api/tasks");
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    it("TC-11: باید فهرست وظایف را به ترتیب نزولی (جدیدترین اول) برگرداند", async () => {
      const task1 = await prisma.task.create({ data: { title: "قدیمی" } });
      await new Promise((resolve) => setTimeout(resolve, 10));
      const task2 = await prisma.task.create({ data: { title: "جدید" } });

      const res = await request(app).get("/api/tasks");

      expect(res.status).toBe(200);
      expect(res.body.length).toBe(2);
      expect(res.body[0].id).toBe(task2.id);
      expect(res.body[1].id).toBe(task1.id);
    });
  });


  // (Edit Task)
  describe("PUT /api/tasks/:id", () => {
    it("TC-12: باید وظیفه را با موفقیت ویرایش کند (200)", async () => {
      const task = await prisma.task.create({
        data: { title: "عنوان قدیمی", description: "توضیح قدیمی" },
      });

      const res = await request(app)
        .put(`/api/tasks/${task.id}`)
        .send({ title: "عنوان جدید", description: "توضیح جدید" });

      expect(res.status).toBe(200);
      expect(res.body.title).toBe("عنوان جدید");
      expect(res.body.description).toBe("توضیح جدید");
      expect(res.body.status).toBe(task.status);
    });

    it("TC-13: باید عنوان ۱۰۱ کاراکتری را در ویرایش رد کند", async () => {
      const task = await prisma.task.create({ data: { title: "تست" } });
      const title101 = "a".repeat(101);

      const res = await request(app)
        .put(`/api/tasks/${task.id}`)
        .send({ title: title101 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("TITLE_TOO_LONG");
    });

    // --- تست‌های جدید اسپرینت ۴ (Task Priority) ---

    it("TC-PR-02: باید اولویت را از MEDIUM به HIGH تغییر دهد و در دیتابیس ذخیره کند", async () => {
      const task = await prisma.task.create({
        data: { title: "Priority Change Test" },
      });
      expect(task.priority).toBe("MEDIUM");

      const updateResponse = await request(app)
        .put(`/api/tasks/${task.id}`)
        .send({
          title: "Priority Change Test",
          description: "",
          priority: "HIGH",
        });

      expect(updateResponse.status).toBe(200);
      expect(updateResponse.body.priority).toBe("HIGH");

      const dbTask = await prisma.task.findUnique({ where: { id: task.id } });
      expect(dbTask?.priority).toBe("HIGH");

      const listResponse = await request(app).get("/api/tasks");
      expect(listResponse.status).toBe(200);
      const foundInList = listResponse.body.find(
        (t: { id: number }) => t.id === task.id,
      );
      expect(foundInList).toBeDefined();
      expect(foundInList.priority).toBe("HIGH");
    });

    it("TC-PR-04: باید در ویرایش بدون ارسال priority، مقدار قبلی حفظ شود", async () => {
      const task = await prisma.task.create({
        data: { title: "Keep Priority Test", priority: "HIGH" },
      });

      const response = await request(app)
        .put(`/api/tasks/${task.id}`)
        .send({ title: "Updated Title", description: "Updated description" });

      expect(response.status).toBe(200);
      expect(response.body.title).toBe("Updated Title");
      expect(response.body.priority).toBe("HIGH");

      const dbTask = await prisma.task.findUnique({ where: { id: task.id } });
      expect(dbTask?.priority).toBe("HIGH");
    });
  });


  // (Status)
  describe("PATCH /api/tasks/:id/status", () => {
    it("باید وضعیت را به DONE تغییر دهد", async () => {
      const task = await prisma.task.create({ data: { title: "تست" } });

      const res = await request(app)
        .patch(`/api/tasks/${task.id}/status`)
        .send({ status: "DONE" });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("DONE");
    });

    it("باید وضعیت نامعتبر را رد کند (400)", async () => {
      const task = await prisma.task.create({ data: { title: "تست" } });

      const res = await request(app)
        .patch(`/api/tasks/${task.id}/status`)
        .send({ status: "INVALID_STATUS" });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("INVALID_INPUT");
    });

    // --- تست جدید اسپرینت ۴ ---

    it("TC-PR-05: باید اولویت هنگام تغییر وضعیت حفظ شود", async () => {
      const task = await prisma.task.create({
        data: { title: "Status Priority Test", priority: "HIGH" },
      });

      const response = await request(app)
        .patch(`/api/tasks/${task.id}/status`)
        .send({ status: "DONE" });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("DONE");
      expect(response.body.priority).toBe("HIGH");

      const dbTask = await prisma.task.findUnique({ where: { id: task.id } });
      expect(dbTask?.status).toBe("DONE");
      expect(dbTask?.priority).toBe("HIGH");
    });
  });


  // (Delete Task)
  describe("DELETE /api/tasks/:id", () => {
    it("TC-34: باید وظیفه را با موفقیت حذف کند (200)", async () => {
      const task = await prisma.task.create({ data: { title: "برای حذف" } });

      const res = await request(app).delete(`/api/tasks/${task.id}`);

      expect(res.status).toBe(200);
      expect(res.body.message).toBe("TASK_DELETED");
      expect(res.body.id).toBe(task.id);

      const deletedTask = await prisma.task.findUnique({
        where: { id: task.id },
      });
      expect(deletedTask).toBeNull();
    });

    it("TC-36: باید برای حذف وظیفه‌ی ناموجود 404 برگرداند", async () => {
      const res = await request(app).delete("/api/tasks/99999");

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("TASK_NOT_FOUND");
    });

    it("TC-37: باید شناسه‌ی نامعتبر (abc) را در حذف رد کند (400)", async () => {
      const res = await request(app).delete("/api/tasks/abc");

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("INVALID_INPUT");
    });
  });


  // (Error Handling)
  describe("Error Handling & Edge Cases", () => {
    it("باید JSON خراب را با 400 رد کند", async () => {
      const res = await request(app)
        .post("/api/tasks")
        .set("Content-Type", "application/json")
        .send("{bad json");

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("INVALID_INPUT");
    });
  });
});