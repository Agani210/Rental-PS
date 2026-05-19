import { Router } from "express";
import { db, membersTable } from "@workspace/db";
import { eq, ilike, or, sql } from "drizzle-orm";
import { CreateMemberBody, UpdateMemberBody } from "@workspace/api-zod";

const router = Router();

router.get("/members", async (req, res) => {
  const search = req.query.search as string | undefined;
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const offset = (page - 1) * limit;

  let query = db.select().from(membersTable);
  if (search) {
    query = query.where(or(
      ilike(membersTable.name, `%${search}%`),
      ilike(membersTable.phone, `%${search}%`),
    )) as typeof query;
  }

  const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(membersTable)
    .where(search ? or(ilike(membersTable.name, `%${search}%`), ilike(membersTable.phone, `%${search}%`)) : undefined);

  const members = await query.limit(limit).offset(offset).orderBy(membersTable.createdAt);
  return res.json({
    data: members.map(m => ({
      ...m,
      balance: Number(m.balance),
      totalSpent: Number(m.totalSpent),
      createdAt: m.createdAt.toISOString(),
    })),
    total: Number(countResult.count),
    page,
    limit,
  });
});

router.post("/members", async (req, res) => {
  const parsed = CreateMemberBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const [member] = await db.insert(membersTable).values({
    name: parsed.data.name,
    phone: parsed.data.phone,
    email: parsed.data.email ?? null,
    rfidCode: parsed.data.rfidCode ?? null,
    membershipType: parsed.data.membershipType || "regular",
    balance: "0",
  }).returning();

  return res.status(201).json({
    ...member,
    balance: Number(member.balance),
    totalSpent: Number(member.totalSpent),
    createdAt: member.createdAt.toISOString(),
  });
});

router.get("/members/rfid/:rfidCode", async (req, res) => {
  const { rfidCode } = req.params;
  const [member] = await db.select().from(membersTable).where(eq(membersTable.rfidCode, rfidCode));
  if (!member) return res.status(404).json({ error: "Member tidak ditemukan" });
  return res.json({
    ...member,
    balance: Number(member.balance),
    totalSpent: Number(member.totalSpent),
    createdAt: member.createdAt.toISOString(),
  });
});

router.get("/members/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
  const [member] = await db.select().from(membersTable).where(eq(membersTable.id, id));
  if (!member) return res.status(404).json({ error: "Member tidak ditemukan" });
  return res.json({
    ...member,
    balance: Number(member.balance),
    totalSpent: Number(member.totalSpent),
    createdAt: member.createdAt.toISOString(),
  });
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
  return res.json({
    ...updated,
    balance: Number(updated.balance),
    totalSpent: Number(updated.totalSpent),
    createdAt: updated.createdAt.toISOString(),
  });
});

router.delete("/members/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
  await db.delete(membersTable).where(eq(membersTable.id, id));
  return res.json({ success: true, message: "Member berhasil dihapus" });
});

export default router;
