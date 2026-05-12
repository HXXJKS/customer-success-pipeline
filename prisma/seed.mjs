import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "crypto";

const prisma = new PrismaClient();

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

const isProduction = process.env.NODE_ENV === "production";
const adminEmail = process.env.APP_ADMIN_EMAIL || "admin@example.com";
const adminName = process.env.APP_ADMIN_NAME || "Admin";
const adminPassword = process.env.APP_ADMIN_PASSWORD || (isProduction ? undefined : "dev-password");

if (!adminPassword) {
  throw new Error("APP_ADMIN_PASSWORD is required when seeding production data.");
}

const admin = await prisma.user.upsert({
  where: { email: adminEmail.toLowerCase() },
  update: {
    name: adminName,
    role: "admin",
    passwordHash: hashPassword(adminPassword),
  },
  create: {
    name: adminName,
    email: adminEmail.toLowerCase(),
    role: "admin",
    passwordHash: hashPassword(adminPassword),
  },
});

const tags = [
  ["bug", "#b42318"],
  ["support", "#2f6f73"],
  ["feature-request", "#475467"],
  ["device", "#175cd3"],
  ["firmware", "#7a5af8"],
  ["discord", "#5865f2"],
];

for (const [name, color] of tags) {
  await prisma.tag.upsert({
    where: { name },
    update: { color },
    create: { name, color },
  });
}

const existingIssueCount = await prisma.issue.count();

if (existingIssueCount === 0 && !isProduction) {
  const issue = await prisma.issue.create({
    data: {
      title: "Example Discord issue",
      summary: "Customer reports that the device disconnects after a firmware update.",
      discordUrl: "https://discord.com/channels/example/thread/123",
      discordChannelName: "support",
      discordAuthorName: "miffy",
      customerName: "Miffy",
      status: "triaging",
      priority: "high",
      productArea: "firmware",
      nextAction: "Confirm firmware version and ask for logs.",
      customerWaiting: true,
      ownerId: admin.id,
      createdById: admin.id,
    },
  });

  const note = await prisma.note.create({
    data: {
      body: "Need to check whether this correlates with the latest firmware release.",
      issueId: issue.id,
      createdById: admin.id,
    },
  });

  const task = await prisma.task.create({
    data: {
      title: "Review disconnect reports after firmware update",
      description: note.body,
      issueId: issue.id,
      sourceNoteId: note.id,
      bucket: "next_week",
      status: "todo",
      createdById: admin.id,
      ownerId: admin.id,
    },
  });

  await prisma.note.update({
    where: { id: note.id },
    data: { promotedTaskId: task.id },
  });

  await prisma.activityEvent.create({
    data: {
      issueId: issue.id,
      actorId: admin.id,
      type: "issue_created",
      summary: "Seeded example issue.",
    },
  });
}

console.log(`Seed complete. Login with ${adminEmail}${isProduction ? "." : " / dev-password."}`);

await prisma.$disconnect();
