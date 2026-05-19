import { Router } from "express";
import { db, employeesTable, sessionTokensTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { createHash } from "crypto";
import { LoginBody } from "@workspace/api-zod";

const router = Router();

function hashPassword(password: string): string {
  return createHash("sha256").update(password + "playzone_salt").digest("hex");
}

export async function getSessionEmployee(token: string | undefined) {
  if (!token) return null;
  const [row] = await db
    .select({
      id: employeesTable.id,
      name: employeesTable.name,
      username: employeesTable.username,
      role: employeesTable.role,
    })
    .from(sessionTokensTable)
    .innerJoin(employeesTable, eq(sessionTokensTable.employeeId, employeesTable.id))
    .where(eq(sessionTokensTable.token, token));
  return row ?? null;
}

router.post("/auth/login", async (req, res) => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid input" });
  }
  const { username, password } = parsed.data;
  const [employee] = await db.select().from(employeesTable).where(eq(employeesTable.username, username));
  if (!employee || employee.passwordHash !== hashPassword(password)) {
    return res.status(401).json({ error: "Username atau password salah" });
  }

  const token = createHash("sha256").update(`${employee.id}:${Date.now()}:playzone`).digest("hex");
  await db.insert(sessionTokensTable).values({ token, employeeId: employee.id });

  return res.json({
    employee: {
      id: employee.id,
      name: employee.name,
      username: employee.username,
      role: employee.role,
      createdAt: employee.createdAt.toISOString(),
    },
    token,
  });
});

router.post("/auth/logout", async (req, res) => {
  const token = req.headers["authorization"]?.replace("Bearer ", "");
  if (token) await db.delete(sessionTokensTable).where(eq(sessionTokensTable.token, token));
  return res.json({ success: true, message: "Logged out" });
});

router.get("/auth/me", async (req, res) => {
  const token = req.headers["authorization"]?.replace("Bearer ", "");
  const employee = await getSessionEmployee(token);
  if (!employee) return res.status(401).json({ error: "Unauthorized" });
  const [full] = await db.select().from(employeesTable).where(eq(employeesTable.id, employee.id));
  if (!full) return res.status(401).json({ error: "Unauthorized" });
  return res.json({
    id: full.id,
    name: full.name,
    username: full.username,
    role: full.role,
    createdAt: full.createdAt.toISOString(),
  });
});

export { hashPassword };
export default router;
