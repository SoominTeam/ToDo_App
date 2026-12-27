import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("=== Migration Compatibility Check ===\n");

  const totalTasks = await prisma.task.count();
  console.log(`Total Tasks: ${totalTasks}`);

  const tasksWithMedium = await prisma.task.count({
    where: { priority: "MEDIUM" },
  });
  console.log(`Tasks with MEDIUM priority: ${tasksWithMedium}`);

  if (totalTasks === tasksWithMedium) {
    console.log("\n✅ PASS: All existing tasks have MEDIUM priority");
  } else {
    console.log("\n❌ FAIL: Some tasks do not have MEDIUM priority");
  }

  const sample = await prisma.task.findMany({ take: 5 });
  console.log("\nSample tasks:");
  console.table(
    sample.map((t) => ({
      id: t.id,
      title: t.title.slice(0, 20),
      status: t.status,
      priority: t.priority,
    })),
  );

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});