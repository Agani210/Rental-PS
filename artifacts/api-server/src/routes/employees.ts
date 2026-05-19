import { Router } from "express";
import { db, employeesTable } from "@workspace/db";
import { eq, ilike } from "drizzle-orm";
import { CreateEmployeeBody, UpdateEmployeeBody } from "@workspace/api-zod";
import { hashPassword } from "./auth";

const router = Router();

router.get("/employees", async (req, res) => {
  const search = req.query.search as string | undefined;
  let query = db.select({
    id: employeesTable.id,
    name: employeesTable.name,
    username: employeesTable.username,
    role: employeesTable.role,
    createdAt: employeesTable.createdAt,
  }).from(employeesTable);

  if (search) {
    query = query.where(ilike(employeesTable.name, `%${search}%`)) as typeof query;
  }

  const employees = await query.orderBy(employeesTable.createdAt);
  return res.json(employees.map(e => ({ ...e, createdAt: e.createdAt.toISOString() })));
});

router.post("/employees", async (req, res) => {
  const parsed = CreateEmployeeBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const [employee] = await db.insert(employeesTable).values({
    name: parsed.data.name,
    username: parsed.data.username,
    passwordHash: hashPassword(parsed.data.password),
    role: parsed.data.role || "staff",
  }).returning();

  return res.status(201).json({
    id: employee.id,
    name: employee.name,
    username: employee.username,
    role: employee.role,
    createdAt: employee.createdAt.toISOString(),
  });
});

router.get("/employees/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
  const [employee] = await db.select({
    id: employeesTable.id,
    name: employeesTable.name,
    username: employeesTable.username,
    role: employeesTable.role,
    createdAt: employeesTable.createdAt,
  }).from(employeesTable).where(eq(employeesTable.id, id));
  if (!employee) return res.status(404).json({ error: "Pegawai tidak ditemukan" });
  return res.json({ ...employee, createdAt: employee.createdAt.toISOString() });
});

router.patch("/employees/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
  const parsed = UpdateEmployeeBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const updateData: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.username !== undefined) updateData.username = parsed.data.username;
  if (parsed.data.password !== undefined) updateData.passwordHash = hashPassword(parsed.data.password);
  if (parsed.data.role !== undefined) updateData.role = parsed.data.role;

  const [updated] = await db.update(employeesTable).set(updateData).where(eq(employeesTable.id, id)).returning();
  if (!updated) return res.status(404).json({ error: "Pegawai tidak ditemukan" });
  return res.json({
    id: updated.id,
    name: updated.name,
    username: updated.username,
    role: updated.role,
    createdAt: updated.createdAt.toISOString(),
  });
});

router.delete("/employees/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
  await db.delete(employeesTable).where(eq(employeesTable.id, id));
  return res.json({ success: true, message: "Pegawai berhasil dihapus" });
});

export default router;
