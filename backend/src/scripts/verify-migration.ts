import { PrismaClient } from "@prisma/client";
import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";

const MIGRATION_TEST_DB_URL =
  process.env.MIGRATION_TEST_DATABASE_URL ||
  "postgresql://test:test@localhost:5433/todo_migration_test?schema=public";

const prisma = new PrismaClient({
  datasources: { db: { url: MIGRATION_TEST_DB_URL } },
});

interface TaskSnapshot {
  id: number;
  title: string;
  description: string | null;
  status: string;
}

function runPsql(sqlFile: string) {
  // اجرای فایل SQL با psql داخل کانتینر Docker
  // فایل را به داخل کانتینر کپی می‌کنیم و با psql اجرا می‌کنیم
  const containerPath = `/tmp/${path.basename(sqlFile)}`;
  execSync(`docker cp "${sqlFile}" todo-test-db:${containerPath}`, {
    stdio: "inherit",
  });
  execSync(
    `docker exec todo-test-db psql -U test -d todo_migration_test -f ${containerPath}`,
    { stdio: "inherit" },
  );
}

async function getSnapshot(): Promise<TaskSnapshot[]> {
  return prisma.task.findMany({
    orderBy: { id: "asc" },
    select: { id: true, title: true, description: true, status: true },
  });
}

async function main() {
  console.log("=== Migration Compatibility Validation ===\n");

  // ۱. پاک‌سازی Schema
  console.log("Step 1: Cleaning migration test database...");
  await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS public CASCADE;`);
  await prisma.$executeRawUnsafe(`CREATE SCHEMA public;`);
  console.log("  ✅ Schema cleaned\n");

  // ۲. اعمال Migration اولیه
  console.log("Step 2: Applying initial migration (v1.0.0 schema)...");
  const initMigrationPath = path.join(
    __dirname,
    "../../prisma/migrations/20261029080620_init/migration.sql",
  );
  runPsql(initMigrationPath);
  console.log("  ✅ Initial schema applied\n");

  // ۳. ایجاد ۱۰ تسک آزمایشی
  console.log("Step 3: Creating 10 test tasks (v1.0.0 data)...");
  const testTasks = [
    { title: "Task 1", description: "Description 1", status: "TODO" },
    { title: "Task 2", description: "Description 2", status: "DONE" },
    { title: "Task 3", description: "Description 3", status: "TODO" },
    { title: "Task 4", description: null, status: "DONE" },
    { title: "Task 5", description: "Description 5", status: "TODO" },
    { title: "Task 6", description: "Description 6", status: "DONE" },
    { title: "Task 7", description: "Description 7", status: "TODO" },
    { title: "Task 8", description: null, status: "DONE" },
    { title: "Task 9", description: "Description 9", status: "TODO" },
    { title: "Task 10", description: "Description 10", status: "DONE" },
  ];

  for (const task of testTasks) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "Task" ("title", "description", "status") VALUES ($1, $2, $3)`,
      task.title,
      task.description,
      task.status,
    );
  }

  const beforeSnapshot = await getSnapshot();
  console.log(`  ✅ Created ${beforeSnapshot.length} tasks\n`);

  const snapshotBeforePath = path.join(__dirname, "../../migration-snapshot-before.json");
  fs.writeFileSync(snapshotBeforePath, JSON.stringify(beforeSnapshot, null, 2));
  console.log(`Step 4: Snapshot BEFORE saved to ${snapshotBeforePath}\n`);

  // ۵. اجرای Migration دوم
  console.log("Step 5: Applying priority migration...");
  const priorityMigrationPath = path.join(
    __dirname,
    "../../prisma/migrations/20261226000000_add_task_priority/migration.sql",
  );
  runPsql(priorityMigrationPath);
  console.log("  ✅ Priority migration applied\n");

  // ۶. Snapshot بعد
  console.log("Step 6: Taking AFTER migration snapshot...");
  const afterTasks = await prisma.task.findMany({
    orderBy: { id: "asc" },
    select: { id: true, title: true, description: true, status: true, priority: true },
  });
  const snapshotAfterPath = path.join(__dirname, "../../migration-snapshot-after.json");
  fs.writeFileSync(snapshotAfterPath, JSON.stringify(afterTasks, null, 2));
  console.log(`  ✅ Snapshot AFTER saved to ${snapshotAfterPath}\n`);

  // ۷. مقایسه
  console.log("Step 7: Comparing snapshots...\n");

  const checks: { name: string; passed: boolean }[] = [];

  checks.push({
    name: "Task Count",
    passed: beforeSnapshot.length === afterTasks.length,
  });

  const beforeIds = beforeSnapshot.map((t) => t.id).sort((a, b) => a - b);
  const afterIds = afterTasks.map((t) => t.id).sort((a, b) => a - b);
  checks.push({
    name: "Task IDs",
    passed: JSON.stringify(beforeIds) === JSON.stringify(afterIds),
  });

  const beforeTitles = beforeSnapshot.map((t) => t.title).sort();
  const afterTitles = afterTasks.map((t) => t.title).sort();
  checks.push({
    name: "Titles",
    passed: JSON.stringify(beforeTitles) === JSON.stringify(afterTitles),
  });

  const beforeDescs = beforeSnapshot.map((t) => t.description).sort();
  const afterDescs = afterTasks.map((t) => t.description).sort();
  checks.push({
    name: "Descriptions",
    passed: JSON.stringify(beforeDescs) === JSON.stringify(afterDescs),
  });

  const beforeStatuses = beforeSnapshot.map((t) => t.status).sort();
  const afterStatuses = afterTasks.map((t) => t.status).sort();
  checks.push({
    name: "Statuses",
    passed: JSON.stringify(beforeStatuses) === JSON.stringify(afterStatuses),
  });

  const allMedium = afterTasks.every((t) => t.priority === "MEDIUM");
  checks.push({
    name: "Default Priority (MEDIUM)",
    passed: allMedium,
  });

  console.log("=== Migration Compatibility Validation ===\n");
  console.log(`Before Migration:`);
  console.log(`Total Tasks: ${beforeSnapshot.length}\n`);
  console.log(`After Migration:`);
  console.log(`Total Tasks: ${afterTasks.length}\n`);

  for (const check of checks) {
    console.log(`${check.name}: ${check.passed ? "PASS" : "FAIL"}`);
  }

  const allPassed = checks.every((c) => c.passed);
  console.log(`\nMigration Compatibility: ${allPassed ? "PASS" : "FAIL"}\n`);

  await prisma.$disconnect();

  if (!allPassed) {
    console.error("❌ Migration compatibility validation FAILED");
    process.exit(1);
  } else {
    console.log("✅ Migration compatibility validation PASSED");
    process.exit(0);
  }
}

main().catch((e) => {
  console.error(e);
  prisma.$disconnect();
  process.exit(1);
});