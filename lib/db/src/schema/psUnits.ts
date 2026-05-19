import { pgTable, serial, text, integer, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const psUnitsTable = pgTable("ps_units", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  psType: text("ps_type").notNull().default("PS4"),
  status: text("status").notNull().default("available"),
  hourlyRate: numeric("hourly_rate", { precision: 12, scale: 2 }).notNull(),
  currentSessionId: integer("current_session_id"),
});

export const insertPsUnitSchema = createInsertSchema(psUnitsTable).omit({ id: true, currentSessionId: true, status: true });
export type InsertPsUnit = z.infer<typeof insertPsUnitSchema>;
export type PsUnit = typeof psUnitsTable.$inferSelect;
