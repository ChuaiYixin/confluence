// Compliance & risk (simulated, but wired into the real flow).
//   R15 / R13: address screening against a LOCAL demo list — not a real sanctions provider.
//   Buyer-location gating (R16) and the enhanced travel-rule tier were removed on 2026-12-01 (owner decision).
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";

export interface ScreeningResult {
  hit: boolean;
  label?: string;
  checkedAt: number;
  provider: string;
}

export async function screenAddress(address: string): Promise<ScreeningResult> {
  const row = await db.query.riskAddresses.findFirst({
    where: eq(schema.riskAddresses.address, address.toLowerCase()),
  });
  return { hit: !!row, label: row?.label, checkedAt: Date.now(), provider: "Internal screening list" };
}

/** Orders keep the tier they were placed with; every order is now "basic" (payer name, country, email). */
export type TravelRuleTier = "basic" | "enhanced";
