// Run with: tsx scripts/seed.ts (or compile + node)
import { db } from "@/db/client";
import { services } from "@/db/schema";

async function main() {
  await db
    .insert(services)
    .values([
      { name: "Haircut", durationMin: 30, priceCents: 4000 },
      { name: "Beard trim", durationMin: 20, priceCents: 2500 },
      { name: "Cut + Beard", durationMin: 45, priceCents: 5500 },
    ])
    .onConflictDoNothing();
  console.log("seeded");
  process.exit(0);
}
main();
