import { Router } from "express";
import { db, sessionsTable, psUnitsTable, membersTable, employeesTable } from "@workspace/db";
import { eq, and, sql, gte, desc } from "drizzle-orm";
import { CreateSessionBody, EndSessionBody } from "@workspace/api-zod";
import { getSessionEmployee } from "./auth";

const router = Router();

function getAuthEmployee(req: Parameters<Parameters<Router["get"]>[1]>[0]) {
  const token = req.headers["authorization"]?.replace("Bearer ", "");
  return getSessionEmployee(token);
}

async function formatSession(session: typeof sessionsTable.$inferSelect) {
  const [unit] = await db.select().from(psUnitsTable).where(eq(psUnitsTable.id, session.psUnitId));
  const [employee] = await db.select().from(employeesTable).where(eq(employeesTable.id, session.employeeId));
  let memberName = null;
  if (session.memberId) {
    const [member] = await db.select().from(membersTable).where(eq(membersTable.id, session.memberId));
    memberName = member?.name || null;
  }

  return {
    id: session.id,
    psUnitId: session.psUnitId,
    psUnitName: unit?.name || "Unknown",
    psType: unit?.psType || "PS4",
    memberId: session.memberId,
    memberName,
    guestName: session.guestName,
    startTime: session.startTime.toISOString(),
    endTime: session.endTime?.toISOString() || null,
    plannedDurationMinutes: session.plannedDurationMinutes ?? null,
    durationMinutes: session.durationMinutes,
    amount: session.amount ? Number(session.amount) : null,
    paymentMethod: session.paymentMethod,
    status: session.status,
    employeeId: session.employeeId,
    employeeName: employee?.name || "Unknown",
  };
}

router.get("/sessions", async (req, res) => {
  const status = req.query.status as string | undefined;
  const date = req.query.date as string | undefined;
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const offset = (page - 1) * limit;

  const conditions = [];
  if (status) conditions.push(eq(sessionsTable.status, status));
  if (date) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    conditions.push(gte(sessionsTable.startTime, start));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countResult] = await db.select({ count: sql<number>`count(*)` })
    .from(sessionsTable)
    .where(whereClause);

  const sessions = await db.select().from(sessionsTable)
    .where(whereClause)
    .orderBy(desc(sessionsTable.startTime))
    .limit(limit)
    .offset(offset);

  const formatted = await Promise.all(sessions.map(formatSession));

  return res.json({
    data: formatted,
    total: Number(countResult.count),
    page,
    limit,
  });
});

router.get("/sessions/active", async (_req, res) => {
  const activeSessions = await db.select().from(sessionsTable)
    .where(eq(sessionsTable.status, "active"))
    .orderBy(sessionsTable.startTime);

  const result = await Promise.all(activeSessions.map(async session => {
    const [unit] = await db.select().from(psUnitsTable).where(eq(psUnitsTable.id, session.psUnitId));
    let memberName = null;
    let memberBalance = null;
    let memberBonusBalance = null;
    if (session.memberId) {
      const [member] = await db.select().from(membersTable).where(eq(membersTable.id, session.memberId));
      memberName = member?.name || null;
      memberBalance = member ? Number(member.balance) : null;
      memberBonusBalance = member ? Number(member.bonusBalance) : null;
    }

    const now = new Date();
    const elapsedMs = now.getTime() - session.startTime.getTime();
    const elapsedMinutes = Math.floor(elapsedMs / 60000);
    const hourlyRate = Number(unit?.hourlyRate || 0);
    const plannedDurationMinutes = session.plannedDurationMinutes ?? null;

    // If planned duration is set, bill based on that; otherwise bill by actual elapsed time
    const billingMinutes = plannedDurationMinutes ?? elapsedMinutes;
    const currentAmount = (billingMinutes / 60) * hourlyRate;

    const remainingMinutes = plannedDurationMinutes !== null
      ? Math.max(0, plannedDurationMinutes - elapsedMinutes)
      : null;

    return {
      id: session.id,
      psUnitId: session.psUnitId,
      psUnitName: unit?.name || "Unknown",
      psType: unit?.psType || "PS4",
      memberId: session.memberId,
      memberName,
      memberBalance,
      memberBonusBalance,
      guestName: session.guestName,
      startTime: session.startTime.toISOString(),
      elapsedMinutes,
      currentAmount: Math.round(currentAmount),
      hourlyRate,
      plannedDurationMinutes,
      remainingMinutes,
    };
  }));

  return res.json(result);
});

router.post("/sessions", async (req, res) => {
  const employee = await getAuthEmployee(req);
  if (!employee) return res.status(401).json({ error: "Unauthorized" });

  const parsed = CreateSessionBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const [unit] = await db.select().from(psUnitsTable).where(eq(psUnitsTable.id, parsed.data.psUnitId));
  if (!unit) return res.status(404).json({ error: "PS unit tidak ditemukan" });
  if (unit.status !== "available") return res.status(400).json({ error: "PS unit sedang tidak tersedia" });

  let memberId: number | null = null;
  let guestName: string | null = parsed.data.guestName || null;

  // RFID lookup
  if (parsed.data.rfidCode) {
    const [member] = await db.select().from(membersTable).where(eq(membersTable.rfidCode, parsed.data.rfidCode));
    if (member) memberId = member.id;
  } else if (parsed.data.memberId) {
    memberId = parsed.data.memberId;
  }

  const [session] = await db.insert(sessionsTable).values({
    psUnitId: parsed.data.psUnitId,
    memberId,
    guestName,
    employeeId: employee.id,
    status: "active",
    startTime: new Date(),
    plannedDurationMinutes: parsed.data.plannedDurationMinutes ?? null,
  }).returning();

  // Update PS unit status
  await db.update(psUnitsTable).set({
    status: "occupied",
    currentSessionId: session.id,
  }).where(eq(psUnitsTable.id, parsed.data.psUnitId));

  const formatted = await formatSession(session);
  return res.status(201).json(formatted);
});

router.get("/sessions/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
  const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, id));
  if (!session) return res.status(404).json({ error: "Session tidak ditemukan" });
  return res.json(await formatSession(session));
});

router.post("/sessions/:id/end", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const parsed = EndSessionBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, id));
  if (!session) return res.status(404).json({ error: "Session tidak ditemukan" });
  if (session.status !== "active") return res.status(400).json({ error: "Session sudah selesai" });

  const [unit] = await db.select().from(psUnitsTable).where(eq(psUnitsTable.id, session.psUnitId));
  const now = new Date();
  const elapsedMs = now.getTime() - session.startTime.getTime();
  const actualDurationMinutes = Math.max(1, Math.floor(elapsedMs / 60000));
  const hourlyRate = Number(unit?.hourlyRate || 0);

  // Bill based on planned duration if set; otherwise use actual elapsed time
  const billingMinutes = session.plannedDurationMinutes ?? actualDurationMinutes;
  const durationMinutes = actualDurationMinutes;
  const amount = Math.round((billingMinutes / 60) * hourlyRate);

  // Determine actual payment source for saldo payments
  let resolvedPaymentMethod = parsed.data.paymentMethod;
  if (parsed.data.paymentMethod === "saldo") {
    if (!session.memberId) {
      return res.status(400).json({ error: "Pembayaran saldo hanya untuk sesi member" });
    }
    const [member] = await db.select().from(membersTable).where(eq(membersTable.id, session.memberId));
    if (!member) {
      return res.status(404).json({ error: "Member tidak ditemukan" });
    }
    const currentBalance = Number(member.balance);
    const currentBonusBalance = Number(member.bonusBalance);

    if (currentBalance === 0) {
      // Fallback ke saldo bonus jika saldo reguler habis
      if (currentBonusBalance < amount) {
        return res.status(400).json({
          error: `Saldo bonus tidak mencukupi (saldo bonus: Rp ${currentBonusBalance.toLocaleString("id-ID")}, tagihan: Rp ${amount.toLocaleString("id-ID")})`,
        });
      }
      resolvedPaymentMethod = "saldo_bonus";
    } else {
      if (currentBalance < amount) {
        return res.status(400).json({
          error: `Saldo tidak mencukupi (saldo: Rp ${currentBalance.toLocaleString("id-ID")}, tagihan: Rp ${amount.toLocaleString("id-ID")})`,
        });
      }
    }
  }

  const [updated] = await db.update(sessionsTable).set({
    endTime: now,
    durationMinutes,
    amount: String(amount),
    paymentMethod: resolvedPaymentMethod,
    status: "completed",
  }).where(eq(sessionsTable.id, id)).returning();

  // Free up PS unit
  await db.update(psUnitsTable).set({
    status: "available",
    currentSessionId: null,
  }).where(eq(psUnitsTable.id, session.psUnitId));

  // Update member stats (and deduct balance based on resolved payment method)
  if (session.memberId) {
    const [member] = await db.select().from(membersTable).where(eq(membersTable.id, session.memberId));
    if (member) {
      const regularDeduction = resolvedPaymentMethod === "saldo" ? amount : 0;
      const bonusDeduction = resolvedPaymentMethod === "saldo_bonus" ? amount : 0;
      await db.update(membersTable).set({
        totalSessions: member.totalSessions + 1,
        totalSpent: String(Number(member.totalSpent) + amount),
        balance: String(Number(member.balance) - regularDeduction),
        bonusBalance: String(Number(member.bonusBalance) - bonusDeduction),
      }).where(eq(membersTable.id, session.memberId));
    }
  }

  const [employee] = await db.select().from(employeesTable).where(eq(employeesTable.id, session.employeeId));
  let memberName = null;
  if (session.memberId) {
    const [member] = await db.select().from(membersTable).where(eq(membersTable.id, session.memberId));
    memberName = member?.name || null;
  }

  const receiptNumber = `PZ-${String(id).padStart(6, "0")}`;

  return res.json({
    sessionId: id,
    psUnitName: unit?.name || "Unknown",
    psType: unit?.psType || "PS4",
    memberId: session.memberId,
    memberName,
    guestName: session.guestName,
    startTime: session.startTime.toISOString(),
    endTime: now.toISOString(),
    durationMinutes,
    hourlyRate,
    amount,
    paymentMethod: parsed.data.paymentMethod,
    employeeName: employee?.name || "Unknown",
    receiptNumber,
  });
});

router.get("/sessions/:id/receipt", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, id));
  if (!session || session.status !== "completed") return res.status(404).json({ error: "Struk tidak ditemukan" });

  const [unit] = await db.select().from(psUnitsTable).where(eq(psUnitsTable.id, session.psUnitId));
  const [employee] = await db.select().from(employeesTable).where(eq(employeesTable.id, session.employeeId));
  let memberName = null;
  if (session.memberId) {
    const [member] = await db.select().from(membersTable).where(eq(membersTable.id, session.memberId));
    memberName = member?.name || null;
  }

  return res.json({
    sessionId: id,
    psUnitName: unit?.name || "Unknown",
    psType: unit?.psType || "PS4",
    memberId: session.memberId,
    memberName,
    guestName: session.guestName,
    startTime: session.startTime.toISOString(),
    endTime: session.endTime!.toISOString(),
    durationMinutes: session.durationMinutes!,
    hourlyRate: Number(unit?.hourlyRate || 0),
    amount: Number(session.amount!),
    paymentMethod: session.paymentMethod!,
    employeeName: employee?.name || "Unknown",
    receiptNumber: `PZ-${String(id).padStart(6, "0")}`,
  });
});

export default router;
