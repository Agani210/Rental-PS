import { Router } from "express";
import { db, membersTable, topupHistoryTable, employeesTable, sessionsTable, psUnitsTable } from "@workspace/db";
import { eq, ilike, or, sql, desc, isNull } from "drizzle-orm";
import { CreateMemberBody, UpdateMemberBody } from "@workspace/api-zod";
import { getSessionEmployee } from "./auth";

const router = Router();

const BONUS_MILESTONE = 50000;
const BONUS_PER_MILESTONE = 5000;
const REFERRAL_BONUS = 10000;
const REFERRAL_MILESTONE = 5;

function generateReferralCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

async function getUniqueReferralCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateReferralCode();
    const [existing] = await db.select({ id: membersTable.id })
      .from(membersTable).where(eq(membersTable.referralCode, code));
    if (!existing) return code;
  }
  throw new Error("Gagal generate kode referral unik");
}

function formatMember(m: typeof membersTable.$inferSelect) {
  return {
    ...m,
    balance: Number(m.balance),
    bonusBalance: Number(m.bonusBalance),
    totalTopUp: Number(m.totalTopUp),
    totalSpent: Number(m.totalSpent),
    referralCount: m.referralCount ?? 0,
    referralCode: m.referralCode ?? null,
    referredBy: m.referredBy ?? null,
    createdAt: m.createdAt.toISOString(),
  };
}

function getAuthEmployee(req: Parameters<Parameters<Router["get"]>[1]>[0]) {
  const token = req.headers["authorization"]?.replace("Bearer ", "");
  return getSessionEmployee(token);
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

  // Look up referrer by referral code
  let referredById: number | null = null;
  if (parsed.data.referralCode) {
    const [referrer] = await db.select().from(membersTable)
      .where(eq(membersTable.referralCode, parsed.data.referralCode));
    if (!referrer) return res.status(404).json({ error: "Kode referral tidak ditemukan" });
    referredById = referrer.id;
  }

  const referralCode = await getUniqueReferralCode();

  const [member] = await db.insert(membersTable).values({
    name: parsed.data.name,
    phone: parsed.data.phone,
    email: parsed.data.email ?? null,
    rfidCode: parsed.data.rfidCode ?? null,
    membershipType: parsed.data.membershipType || "regular",
    balance: "0",
    bonusBalance: "0",
    totalTopUp: "0",
    isActive: false,
    referralCode,
    referredBy: referredById,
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

  // Look up referrer by referral code
  let referredById: number | null = null;
  if (parsed.data.referralCode) {
    const [referrer] = await db.select().from(membersTable)
      .where(eq(membersTable.referralCode, parsed.data.referralCode));
    if (!referrer) return res.status(404).json({ error: "Kode referral tidak ditemukan" });
    referredById = referrer.id;
  }

  const referralCode = await getUniqueReferralCode();

  const [member] = await db.insert(membersTable).values({
    name: parsed.data.name,
    phone: parsed.data.phone,
    email: parsed.data.email ?? null,
    rfidCode: parsed.data.rfidCode ?? null,
    membershipType: parsed.data.membershipType || "regular",
    balance: "0",
    bonusBalance: "0",
    totalTopUp: "0",
    isActive: false,
    referralCode,
    referredBy: referredById,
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

// Toggle active/inactive status — awards referral bonus when activating
router.post("/members/:id/toggle-status", async (req, res) => {
  const employee = await getAuthEmployee(req);
  if (!employee) return res.status(401).json({ error: "Unauthorized" });

  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const [member] = await db.select().from(membersTable).where(eq(membersTable.id, id));
  if (!member) return res.status(404).json({ error: "Member tidak ditemukan" });

  const activating = !member.isActive;

  const [updated] = await db.update(membersTable)
    .set({ isActive: activating })
    .where(eq(membersTable.id, id))
    .returning();

  // If activating AND member was referred by someone, process referral bonus
  if (activating && member.referredBy) {
    const [referrer] = await db.select().from(membersTable)
      .where(eq(membersTable.id, member.referredBy));

    if (referrer) {
      const newReferralCount = (referrer.referralCount ?? 0) + 1;
      const prevMilestone = Math.floor((referrer.referralCount ?? 0) / REFERRAL_MILESTONE);
      const newMilestone = Math.floor(newReferralCount / REFERRAL_MILESTONE);
      const bonusTimes = newMilestone - prevMilestone;
      const bonusAmount = bonusTimes * REFERRAL_BONUS;

      await db.update(membersTable)
        .set({
          referralCount: newReferralCount,
          bonusBalance: String(Number(referrer.bonusBalance) + bonusAmount),
        })
        .where(eq(membersTable.id, referrer.id));

      if (bonusAmount > 0) {
        await db.insert(topupHistoryTable).values({
          memberId: referrer.id,
          employeeId: employee.id,
          type: "referral_bonus",
          amount: "0",
          bonusAmount: String(bonusAmount),
          note: `Bonus referral ke-${newReferralCount} (kelipatan ${REFERRAL_MILESTONE})`,
        });
      }
    }
  }

  return res.json({
    ...formatMember(updated),
    referralBonusAwarded: activating && member.referredBy ? true : false,
  });
});

// Get referral info for a member (who they referred)
router.get("/members/:id/referral-info", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const [member] = await db.select().from(membersTable).where(eq(membersTable.id, id));
  if (!member) return res.status(404).json({ error: "Member tidak ditemukan" });

  // Members referred by this member
  const referredMembers = await db.select({
    id: membersTable.id,
    name: membersTable.name,
    phone: membersTable.phone,
    isActive: membersTable.isActive,
    createdAt: membersTable.createdAt,
  }).from(membersTable)
    .where(eq(membersTable.referredBy, id))
    .orderBy(desc(membersTable.createdAt));

  // Referral bonus history
  const bonusHistory = await db.select().from(topupHistoryTable)
    .where(eq(topupHistoryTable.memberId, id))
    .orderBy(desc(topupHistoryTable.createdAt));

  const referralBonuses = bonusHistory.filter(h => h.type === "referral_bonus");

  const nextMilestone = Math.ceil(((member.referralCount ?? 0) + 1) / REFERRAL_MILESTONE) * REFERRAL_MILESTONE;
  const countToNextBonus = nextMilestone - (member.referralCount ?? 0);

  return res.json({
    referralCode: member.referralCode,
    referralCount: member.referralCount ?? 0,
    totalBonusEarned: referralBonuses.reduce((sum, h) => sum + Number(h.bonusAmount), 0),
    countToNextBonus,
    nextMilestone,
    referredMembers: referredMembers.map(m => ({
      id: m.id,
      name: m.name,
      phone: m.phone,
      isActive: m.isActive,
      createdAt: m.createdAt.toISOString(),
    })),
    bonusHistory: referralBonuses.map(h => ({
      id: h.id,
      bonusAmount: Number(h.bonusAmount),
      note: h.note,
      createdAt: h.createdAt.toISOString(),
    })),
  });
});

// Top-up member balance (with auto bonus)
router.post("/members/:id/top-up", async (req, res) => {
  const employee = await getAuthEmployee(req);
  if (!employee) return res.status(401).json({ error: "Unauthorized" });

  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const amount = Number(req.body?.amount);
  if (!amount || amount < 1000) return res.status(400).json({ error: "Nominal tidak valid (min Rp 1.000)" });

  const note = req.body?.note as string | undefined;

  const [member] = await db.select().from(membersTable).where(eq(membersTable.id, id));
  if (!member) return res.status(404).json({ error: "Member tidak ditemukan" });

  const prevTotalTopUp = Number(member.totalTopUp);
  const newTotalTopUp = prevTotalTopUp + amount;

  const prevMilestone = Math.floor(prevTotalTopUp / BONUS_MILESTONE);
  const newMilestone = Math.floor(newTotalTopUp / BONUS_MILESTONE);
  const bonusTimes = newMilestone - prevMilestone;
  const bonusAmount = bonusTimes * BONUS_PER_MILESTONE;

  const newBalance = Number(member.balance) + amount;
  const newBonusBalance = Number(member.bonusBalance) + bonusAmount;

  const [updated] = await db.update(membersTable)
    .set({
      balance: String(newBalance),
      bonusBalance: String(newBonusBalance),
      totalTopUp: String(newTotalTopUp),
    })
    .where(eq(membersTable.id, id))
    .returning();

  await db.insert(topupHistoryTable).values({
    memberId: id,
    employeeId: employee.id,
    type: "topup",
    amount: String(amount),
    bonusAmount: String(bonusAmount),
    note: note || null,
  });

  return res.json({ ...formatMember(updated), bonusEarned: bonusAmount });
});

// Manually add saldo bonus (admin/staff)
router.post("/members/:id/add-bonus", async (req, res) => {
  const employee = await getAuthEmployee(req);
  if (!employee) return res.status(401).json({ error: "Unauthorized" });

  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const amount = Number(req.body?.amount);
  if (!amount || amount < 1) return res.status(400).json({ error: "Nominal tidak valid" });

  const note = req.body?.note as string | undefined;

  const [member] = await db.select().from(membersTable).where(eq(membersTable.id, id));
  if (!member) return res.status(404).json({ error: "Member tidak ditemukan" });

  const newBonusBalance = Number(member.bonusBalance) + amount;

  const [updated] = await db.update(membersTable)
    .set({ bonusBalance: String(newBonusBalance) })
    .where(eq(membersTable.id, id))
    .returning();

  await db.insert(topupHistoryTable).values({
    memberId: id,
    employeeId: employee.id,
    type: "manual_bonus",
    amount: "0",
    bonusAmount: String(amount),
    note: note || null,
  });

  return res.json(formatMember(updated));
});

// Get session (saldo deduction) history for a member
router.get("/members/:id/session-history", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const sessions = await db.select().from(sessionsTable)
    .where(eq(sessionsTable.memberId, id))
    .orderBy(desc(sessionsTable.startTime))
    .limit(50);

  const formatted = await Promise.all(sessions.map(async (s) => {
    const [unit] = await db.select().from(psUnitsTable).where(eq(psUnitsTable.id, s.psUnitId));
    const [emp] = await db.select().from(employeesTable).where(eq(employeesTable.id, s.employeeId));
    return {
      id: s.id,
      psUnitName: unit?.name || "Unknown",
      psType: unit?.psType || "PS4",
      startTime: s.startTime.toISOString(),
      endTime: s.endTime?.toISOString() || null,
      durationMinutes: s.durationMinutes,
      amount: s.amount ? Number(s.amount) : null,
      paymentMethod: s.paymentMethod,
      status: s.status,
      employeeName: emp?.name || "Unknown",
    };
  }));

  return res.json({ data: formatted, total: formatted.length });
});

// Get top-up history for a member
router.get("/members/:id/topup-history", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const history = await db.select().from(topupHistoryTable)
    .where(eq(topupHistoryTable.memberId, id))
    .orderBy(desc(topupHistoryTable.createdAt))
    .limit(50);

  const formatted = await Promise.all(history.map(async (h) => {
    let employeeName: string | null = null;
    if (h.employeeId) {
      const [emp] = await db.select().from(employeesTable).where(eq(employeesTable.id, h.employeeId));
      employeeName = emp?.name || null;
    }
    return {
      id: h.id,
      memberId: h.memberId,
      employeeId: h.employeeId,
      employeeName,
      type: h.type,
      amount: Number(h.amount),
      bonusAmount: Number(h.bonusAmount),
      note: h.note,
      createdAt: h.createdAt.toISOString(),
    };
  }));

  return res.json({ data: formatted, total: formatted.length });
});

export default router;
