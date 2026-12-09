// Prisma 7 client, one per process. On Vercel, with Neon, it goes through Neon's serverless adapter; locally and in the
// CI, with a plain Postgres, through `pg` (design.md of bootstrap-platform, decision 4).
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "./env";
import { PrismaClient } from "./generated/prisma/client";

/** Whether a Postgres URL points to Neon, which only talks to its own proxy: any other Postgres needs `pg`. */
export function isNeon(url: string): boolean {
	return /\.neon\.tech(?::\d+)?\//.test(url);
}

/** A Prisma client for `url`, with the adapter its Postgres needs. Scripts that only need the database use it. */
export function createPrisma(url: string): PrismaClient {
	const adapter = isNeon(url)
		? new PrismaNeon({ connectionString: url })
		: new PrismaPg({ connectionString: url });
	return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** The Prisma client of the app, created the first time it is needed so `next build` needs no database. */
export function db(): PrismaClient {
	globalForPrisma.prisma ??= createPrisma(env().DATABASE_URL);
	return globalForPrisma.prisma;
}
