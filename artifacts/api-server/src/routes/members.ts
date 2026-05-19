import { Router } from "express";
import { db, membersTable } from "@workspace/db";
import { eq, ilike, or, sql } from "drizzle-orm";
import { CreateMemberBody, UpdateMemberBody } from "@workspace/api-zod";
import { sessionStore } from "./auth";

const router = Router();

function formatMember(m: typeof membersTable.$inferSelect) {
  return {
    ...m,
    balance: Number(m.balance),
    totalSpent: Number(m.totalSpent),
    createdAt: m.createdAt.toISOString(),
  };
}

function getAuthEmployee(req: Parameters<Parameters<Router["get"]>[1]>[0]) {
  const token = req.headers["authorization"]?.replace("Bearer ", "");
  if (!token) return null;
  return sessionStore.get(token) || null;
}

router.get("/members", async (req, res) => {
  const search = req.query.search as string | undefined;
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const offset = (page - 1) * limit;

  const whereClause = search
    ? or(ilike(membersTable.name, `%${search}%`), ilike(membersTable.phone, `%${search}%`))
    : undefined;

  const [countResult] = await db.select({ count: sql<number>`count(*)` })
    .from(membersTable).where(whereClause);

  const members = await db.select().from(membersTable)
    .where(whereClause).limit(limit).offset(offset).orderBy(membersTable.createdAt);

  return res.json({
    data: members.map(formatMember),
    total: Number(countResult.count),
    page,
    limit,
  });
});

// Public registration endpoint
router.post("/members/register", async (req, res) => {
  const parsed = CreateMemberBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Input tidak valid" });

  if (parsed.data.rfidCode) {
    const [existing] = await db.select().from(membersTable)
      .where(eq(membersTable.rfidCode, parsed.data.rfidCode));
    if (existing) return res.status(409).json({ error: "Kode RFID sudah digunakan" });
  }

  const [member] = await db.insert(membersTable).values({
    name: parsed.data.name,
    phone: parsed.data.phone,
    email: parsed.data.email ?? null,
    rfidCode: parsed.data.rfidCode ?? null,
    membershipType: parsed.data.membershipType || "regular",
    balance: "0",
    isActive: true,
  }).returning();

  return res.status(201).json(formatMember(member));
});

router.post("/members", async (req, res) => {
  const parsed = CreateMemberBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  if (parsed.data.rfidCode) {
    const [existing] = await db.select().from(membersTable)
      .where(eq(membersTable.rfidCode, parsed.data.rfidCode));
    if (existing) return res.status(409).json({ error: "Kode RFID sudah digunakan" });
  }

  const [member] = await db.insert(membersTable).values({
    name: parsed.data.name,
    phone: parsed.data.phone,
    email: parsed.data.email ?? null,
    rfidCode: parsed.data.rfidCode ?? null,
    membershipType: parsed.data.membershipType || "regular",
    balance: "0",
    isActive: true,
  }).returning();

  return res.status(201).json(formatMember(member));
});

router.get("/members/rfid/:rfidCode", async (req, res) => {
  const { rfidCode } = req.params;
  const [member] = await db.select().from(membersTable).where(eq(membersTable.rfidCode, rfidCode));
  if (!member) return res.status(404).json({ error: "Member tidak ditemukan" });
  return res.json(formatMember(member));
});

router.get("/members/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
  const [member] = await db.select().from(membersTable).where(eq(membersTable.id, id));
  if (!member) return res.status(404).json({ error: "Member tidak ditemukan" });
  return res.json(formatMember(member));
});

router.patch("/members/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
  const parsed = UpdateMemberBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const updateData: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.phone !== undefined) updateData.phone = parsed.data.phone;
  if (parsed.data.email !== undefined) updateData.email = parsed.data.email;
  if (parsed.data.rfidCode !== undefined) updateData.rfidCode = parsed.data.rfidCode;
  if (parsed.data.membershipType !== undefined) updateData.membershipType = parsed.data.membershipType;
  if (parsed.data.balance !== undefined) updateData.balance = String(parsed.data.balance);

  const [updated] = await db.update(membersTable).set(updateData).where(eq(membersTable.id, id)).returning();
  if (!updated) return res.status(404).json({ error: "Member tidak ditemukan" });
  return res.json(formatMember(updated));
});

router.delete("/members/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
  await db.delete(membersTable).where(eq(membersTable.id, id));
  return res.json({ success: true, message: "Member berhasil dihapus" });
});

// Toggle active/inactive status
router.post("/members/:id/toggle-status", async (req, res) => {
  const employee = getAuthEmployee(req);
  if (!employee) return res.status(401).json({ error: "Unauthorized" });

  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const [member] = await db.select().from(membersTable).where(eq(membersTable.id, id));
  if (!member) return res.status(404).json({ error: "Member tidak ditemukan" });

  const [updated] = await db.update(membersTable)
    .set({ isActive: !member.isActive })
    .where(eq(membersTable.id, id))
    .returning();

  return res.json(formatMember(updated));
});

// Top-up member balance
router.post("/members/:id/top-up", async (req, res) => {
  const employee = getAuthEmployee(req);
  if (!employee) return res.status(401).json({ error: "Unauthorized" });

  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const amount = Number(req.body?.amount);
  if (!amount || amount < 1000) return res.status(400).json({ error: "Nominal tidak valid (min Rp 1.000)" });

  const [member] = await db.select().from(membersTable).where(eq(membersTable.id, id));
  if (!member) return res.status(404).json({ error: "Member tidak ditemukan" });

  const newBalance = Number(member.balance) + amount;
  const [updated] = await db.update(membersTable)
    .set({ balance: String(newBalance) })
    .where(eq(membersTable.id, id))
    .returning();

  return res.json(formatMember(updated));
});

export default router;
