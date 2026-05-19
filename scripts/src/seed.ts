import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@workspace/db/schema";
import { sql } from "drizzle-orm";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be set");
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema });

const employees = [
  {
    id: 1,
    name: "Admin PlayZone",
    username: "admin",
    passwordHash: "6a2e48cfcdc0e760c2377205a1e9eca5e926534cc52fa56d47e9b6427565c21b",
    role: "admin",
    createdAt: new Date("2026-05-19T02:48:13.518Z"),
  },
  {
    id: 2,
    name: "Budi Santoso",
    username: "budi",
    passwordHash: "3a28e960a9a6141346008186563ff965598ab9fdfc6eba3f35bdbc047aecddad",
    role: "staff",
    createdAt: new Date("2026-05-19T02:48:13.518Z"),
  },
  {
    id: 3,
    name: "Siti Rahayu",
    username: "siti",
    passwordHash: "954ddceecc337fd1de6a54c93c7e024c5a5f398812e7564c921aae8fab9a1b30",
    role: "staff",
    createdAt: new Date("2026-05-19T02:48:13.518Z"),
  },
];

const members = [
  {
    id: 1,
    name: "Rizky Firmansyah",
    phone: "081234567890",
    email: "rizky@email.com",
    rfidCode: "RFID001",
    membershipType: "premium",
    balance: "150000.00",
    totalSessions: 12,
    totalSpent: "480000.00",
    isActive: true,
    createdAt: new Date("2026-05-19T02:48:18.599Z"),
  },
  {
    id: 2,
    name: "Agung Prasetyo",
    phone: "082345678901",
    email: "agung@email.com",
    rfidCode: "RFID002",
    membershipType: "regular",
    balance: "50000.00",
    totalSessions: 5,
    totalSpent: "150000.00",
    isActive: true,
    createdAt: new Date("2026-05-19T02:48:18.599Z"),
  },
  {
    id: 3,
    name: "Dewi Kusuma",
    phone: "083456789012",
    email: "dewi@email.com",
    rfidCode: "RFID003",
    membershipType: "vip",
    balance: "500000.00",
    totalSessions: 30,
    totalSpent: "1200000.00",
    isActive: true,
    createdAt: new Date("2026-05-19T02:48:18.599Z"),
  },
  {
    id: 4,
    name: "Fajar Nugroho",
    phone: "084567890123",
    email: null,
    rfidCode: "RFID004",
    membershipType: "regular",
    balance: "0.00",
    totalSessions: 2,
    totalSpent: "60000.00",
    isActive: true,
    createdAt: new Date("2026-05-19T02:48:18.599Z"),
  },
  {
    id: 5,
    name: "Laila Sari",
    phone: "085678901234",
    email: "laila@email.com",
    rfidCode: "RFID005",
    membershipType: "premium",
    balance: "200000.00",
    totalSessions: 18,
    totalSpent: "720000.00",
    isActive: true,
    createdAt: new Date("2026-05-19T02:48:18.599Z"),
  },
];

const psUnits = [
  { id: 1, name: "PS3 Unit 1", psType: "PS3", status: "available", hourlyRate: "5000.00", currentSessionId: null },
  { id: 2, name: "PS3 Unit 2", psType: "PS3", status: "available", hourlyRate: "5000.00", currentSessionId: null },
  { id: 3, name: "PS3 Unit 3", psType: "PS3", status: "available", hourlyRate: "5000.00", currentSessionId: null },
  { id: 4, name: "PS3 Unit 1", psType: "PS3", status: "available", hourlyRate: "5000.00", currentSessionId: null },
  { id: 7, name: "PS3 Unit 5", psType: "PS3", status: "available", hourlyRate: "5000.00", currentSessionId: null },
];

async function seed() {
  console.log("Seeding database...");

  // Clear existing data in dependency order
  await db.delete(schema.sessionsTable);
  await db.delete(schema.psUnitsTable);
  await db.delete(schema.membersTable);
  await db.delete(schema.employeesTable);

  // Insert employees
  await db.insert(schema.employeesTable).values(employees);
  // Reset sequence
  await db.execute(sql`SELECT setval('employees_id_seq', (SELECT MAX(id) FROM employees))`);
  console.log(`Inserted ${employees.length} employees`);

  // Insert members
  await db.insert(schema.membersTable).values(members);
  await db.execute(sql`SELECT setval('members_id_seq', (SELECT MAX(id) FROM members))`);
  console.log(`Inserted ${members.length} members`);

  // Insert ps_units
  await db.insert(schema.psUnitsTable).values(psUnits);
  await db.execute(sql`SELECT setval('ps_units_id_seq', (SELECT MAX(id) FROM ps_units))`);
  console.log(`Inserted ${psUnits.length} PS units`);

  // Sessions are empty
  console.log("Sessions: none to insert");

  console.log("Seeding complete!");
  await pool.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
