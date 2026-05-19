import { Router } from "express";
import { db, employeesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { createHash } from "crypto";
import { LoginBody } from "@workspace/api-zod";

const router = Router();

function hashPassword(password: string): string {
  return createHash("sha256").update(password + "playzone_salt").digest("hex");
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
  const sessionData = {
    id: employee.id,
    name: employee.name,
    username: employee.username,
    role: employee.role,
  };
  // Store in a simple server-side session map
  const token = createHash("sha256").update(`${employee.id}:${Date.now()}:playzone`).digest("hex");
  sessionStore.set(token, sessionData);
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
  if (token) sessionStore.delete(token);
  return res.json({ success: true, message: "Logged out" });
});

router.get("/auth/me", async (req, res) => {
  const token = req.headers["authorization"]?.replace("Bearer ", "");
  if (!token || !sessionStore.has(token)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const session = sessionStore.get(token)!;
  const [employee] = await db.select().from(employeesTable).where(eq(employeesTable.id, session.id));
  if (!employee) return res.status(401).json({ error: "Unauthorized" });
  return res.json({
    id: employee.id,
    name: employee.name,
    username: employee.username,
    role: employee.role,
    createdAt: employee.createdAt.toISOString(),
  });
});

export { hashPassword };
export default router;

// In-memory session store (simple, no external dep)
export const sessionStore = new Map<string, { id: number; name: string; username: string; role: string }>();
