import { pgTable, serial, text, doublePrecision, timestamp, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const clientTypeEnum = pgEnum("client_type", ["company", "customer"]);
export const transactionTypeEnum = pgEnum("transaction_type", ["debit", "credit"]);

export const accountClientsTable = pgTable("account_clients", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: clientTypeEnum("type").notNull().default("customer"),
  phone: text("phone"),
  email: text("email"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const accountTransactionsTable = pgTable("account_transactions", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => accountClientsTable.id, { onDelete: "cascade" }),
  amount: doublePrecision("amount").notNull(),
  type: transactionTypeEnum("type").notNull(),
  description: text("description").notNull(),
  date: text("date").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAccountClientSchema = createInsertSchema(accountClientsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAccountTransactionSchema = createInsertSchema(accountTransactionsTable).omit({
  id: true,
  createdAt: true,
});

export type AccountClient = typeof accountClientsTable.$inferSelect;
export type AccountTransaction = typeof accountTransactionsTable.$inferSelect;
export type InsertAccountClient = z.infer<typeof insertAccountClientSchema>;
export type InsertAccountTransaction = z.infer<typeof insertAccountTransactionSchema>;
