import { Router } from "express";
import { db, psUnitsTable, sessionsTable, membersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreatePsUnitBody, UpdatePsUnitBody } from "@workspace/api-zod";

const router = Router();

async function getPsUnitsWithSessionInfo() {
  const units = await db.select().from(psUnitsTable).orderBy(psUnitsTable.id);
  const result = [];

  for (const unit of units) {
    let currentMemberName = null;
    let sessionStartTime = null;

    if (unit.currentSessionId) {
      const [session] = await db.select({
        startTime: sessionsTable.startTime,
        memberId: sessionsTable.memberId,
        guestName: sessionsTable.guestName,
        memberName: membersTable.name,
      })
        .from(sessionsTable)
        .leftJoin(membersTable, eq(sessionsTable.memberId, membersTable.id))
        .where(eq(sessionsTable.id, unit.currentSessionId));

      if (session) {
        currentMemberName = session.memberName || session.guestName;
        sessionStartTime = session.startTime.toISOString();
      }
    }

    result.push({
      id: unit.id,
      name: unit.name,
      psType: unit.psType,
      status: unit.status,
      hourlyRate: Number(unit.hourlyRate),
      currentSessionId: unit.currentSessionId,
      currentMemberName,
      sessionStartTime,
    });
  }
  return result;
}

router.get("/ps-units", async (_req, res) => {
  const units = await getPsUnitsWithSessionInfo();
  return res.json(units);
});

router.get("/ps-units/availability", async (_req, res) => {
  const units = await getPsUnitsWithSessionInfo();
  const available = units.filter(u => u.status === "available").length;
  const occupied = units.filter(u => u.status === "occupied").length;
  const maintenance = units.filter(u => u.status === "maintenance").length;
  return res.json({
    total: units.length,
    available,
    occupied,
    maintenance,
    units,
  });
});

router.post("/ps-units", async (req, res) => {
  const parsed = CreatePsUnitBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const [unit] = await db.insert(psUnitsTable).values({
    name: parsed.data.name,
    psType: parsed.data.psType,
    hourlyRate: String(parsed.data.hourlyRate),
    status: "available",
  }).returning();

  return res.status(201).json({
    ...unit,
    hourlyRate: Number(unit.hourlyRate),
    currentMemberName: null,
    sessionStartTime: null,
  });
});

router.get("/ps-units/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
  const units = await getPsUnitsWithSessionInfo();
  const unit = units.find(u => u.id === id);
  if (!unit) return res.status(404).json({ error: "PS unit tidak ditemukan" });
  return res.json(unit);
});

router.patch("/ps-units/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
  const parsed = UpdatePsUnitBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const updateData: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.psType !== undefined) updateData.psType = parsed.data.psType;
  if (parsed.data.status !== undefined) updateData.status = parsed.data.status;
  if (parsed.data.hourlyRate !== undefined) updateData.hourlyRate = String(parsed.data.hourlyRate);

  const [updated] = await db.update(psUnitsTable).set(updateData).where(eq(psUnitsTable.id, id)).returning();
  if (!updated) return res.status(404).json({ error: "PS unit tidak ditemukan" });
  return res.json({
    ...updated,
    hourlyRate: Number(updated.hourlyRate),
    currentMemberName: null,
    sessionStartTime: null,
  });
});

router.delete("/ps-units/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
  await db.delete(psUnitsTable).where(eq(psUnitsTable.id, id));
  return res.json({ success: true, message: "PS unit berhasil dihapus" });
});

export default router;
