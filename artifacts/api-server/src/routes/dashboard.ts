import { Router } from "express";
import { db, membersTable, sessionsTable, psUnitsTable } from "@workspace/db";
import { eq, gte, sql, desc } from "drizzle-orm";

const router = Router();

router.get("/dashboard/stats", async (_req, res) => {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [totalMembersResult] = await db.select({ count: sql<number>`count(*)` }).from(membersTable);
  const [activeSessionsResult] = await db.select({ count: sql<number>`count(*)` })
    .from(sessionsTable).where(eq(sessionsTable.status, "active"));

  const [todayRevenueResult] = await db.select({ total: sql<number>`coalesce(sum(amount::numeric), 0)` })
    .from(sessionsTable)
    .where(gte(sessionsTable.startTime, todayStart));

  const [monthRevenueResult] = await db.select({ total: sql<number>`coalesce(sum(amount::numeric), 0)` })
    .from(sessionsTable)
    .where(gte(sessionsTable.startTime, monthStart));

  const [todaySessionsResult] = await db.select({ count: sql<number>`count(*)` })
    .from(sessionsTable).where(gte(sessionsTable.startTime, todayStart));

  const allUnits = await db.select().from(psUnitsTable);
  const totalPsUnits = allUnits.length;
  const availableUnits = allUnits.filter(u => u.status === "available").length;
  const occupiedUnits = allUnits.filter(u => u.status === "occupied").length;

  const recentSessionsRaw = await db.select().from(sessionsTable)
    .orderBy(desc(sessionsTable.startTime))
    .limit(5);

  const recentSessions = await Promise.all(recentSessionsRaw.map(async session => {
    const [unit] = await db.select().from(psUnitsTable).where(eq(psUnitsTable.id, session.psUnitId));
    const [employee] = await db.select().from(membersTable).where(sql`1=0`); // placeholder
    return {
      id: session.id,
      psUnitId: session.psUnitId,
      psUnitName: unit?.name || "Unknown",
      psType: unit?.psType || "PS4",
      memberId: session.memberId,
      memberName: null as string | null,
      guestName: session.guestName,
      startTime: session.startTime.toISOString(),
      endTime: session.endTime?.toISOString() || null,
      durationMinutes: session.durationMinutes,
      amount: session.amount ? Number(session.amount) : null,
      paymentMethod: session.paymentMethod,
      status: session.status,
      employeeId: session.employeeId,
      employeeName: "Staff",
    };
  }));

  return res.json({
    totalMembers: Number(totalMembersResult.count),
    activeSessionsCount: Number(activeSessionsResult.count),
    todayRevenue: Number(todayRevenueResult.total),
    totalPsUnits,
    availableUnits,
    occupiedUnits,
    todaySessions: Number(todaySessionsResult.count),
    monthRevenue: Number(monthRevenueResult.total),
    recentSessions,
  });
});

export default router;
