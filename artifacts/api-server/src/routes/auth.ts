import { Router } from "express";
import { db, employeesTable, sessionTokensTable, membersTable, memberTokensTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { createHash } from "crypto";
import { LoginBody } from "@workspace/api-zod";

const router = Router();

function hashPassword(password: string): string {
  return createHash("sha256").update(password + "playzone_salt").digest("hex");
}

export async function getSessionMember(token: string | undefined) {
  if (!token) return null;
  const [row] = await db
    .select({
      id: membersTable.id,
      name: membersTable.name,
      phone: membersTable.phone,
      email: membersTable.email,
      membershipType: membersTable.membershipType,
      balance: membersTable.balance,
      bonusBalance: membersTable.bonusBalance,
      totalTopUp: membersTable.totalTopUp,
      totalSessions: membersTable.totalSessions,
      totalSpent: membersTable.totalSpent,
      isActive: membersTable.isActive,
      createdAt: membersTable.createdAt,
    })
    .from(memberTokensTable)
    .innerJoin(membersTable, eq(memberTokensTable.memberId, membersTable.id))
    .where(eq(memberTokensTable.token, token));
  return row ?? null;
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

router.post("/auth/member-login", async (req, res) => {
  const { phone, pin } = req.body || {};
  if (!phone || !pin) {
    return res.status(400).json({ error: "Nomor HP dan PIN wajib diisi" });
  }
  const [member] = await db.select().from(membersTable).where(eq(membersTable.phone, String(phone)));
  if (!member || !member.isActive) {
    return res.status(401).json({ error: "Nomor HP tidak ditemukan atau akun tidak aktif" });
  }
  if (member.pin !== String(pin)) {
    return res.status(401).json({ error: "PIN salah" });
  }

  const token = createHash("sha256").update(`member:${member.id}:${Date.now()}:spawnarena`).digest("hex");
  await db.insert(memberTokensTable).values({ token, memberId: member.id });

  return res.json({
    member: {
      id: member.id,
      name: member.name,
      phone: member.phone,
      email: member.email,
      membershipType: member.membershipType,
      balance: Number(member.balance),
      bonusBalance: Number(member.bonusBalance),
      totalTopUp: Number(member.totalTopUp),
      totalSessions: member.totalSessions,
      totalSpent: Number(member.totalSpent),
      isActive: member.isActive,
      createdAt: member.createdAt.toISOString(),
    },
    token,
  });
});

router.post("/auth/member-logout", async (req, res) => {
  const token = req.headers["authorization"]?.replace("Bearer ", "");
  if (token) await db.delete(memberTokensTable).where(eq(memberTokensTable.token, token));
  return res.json({ success: true, message: "Logged out" });
});

router.get("/auth/member-me", async (req, res) => {
  const token = req.headers["authorization"]?.replace("Bearer ", "");
  const member = await getSessionMember(token);
  if (!member) return res.status(401).json({ error: "Unauthorized" });
  const [full] = await db.select().from(membersTable).where(eq(membersTable.id, member.id));
  if (!full || !full.isActive) return res.status(401).json({ error: "Unauthorized" });
  return res.json({
    id: full.id,
    name: full.name,
    phone: full.phone,
    email: full.email,
    membershipType: full.membershipType,
    balance: Number(full.balance),
    bonusBalance: Number(full.bonusBalance),
    totalTopUp: Number(full.totalTopUp),
    totalSessions: full.totalSessions,
    totalSpent: Number(full.totalSpent),
    isActive: full.isActive,
    createdAt: full.createdAt.toISOString(),
  });
});

export { hashPassword };
export default router;
