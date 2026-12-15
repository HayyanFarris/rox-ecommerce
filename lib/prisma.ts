// lib/prisma.ts (atau src/lib/prisma.ts)

import { PrismaClient } from "@/generated/prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

function createDbAdapter() {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error("DATABASE_URL is not set");
  }

  const dbUrl = new URL(rawUrl);
  const isLocal =
    dbUrl.hostname === "localhost" || dbUrl.hostname === "127.0.0.1";

  return new PrismaMariaDb({
    host: isLocal ? "127.0.0.1" : dbUrl.hostname,
    port: Number(dbUrl.port) || 3306,
    user: decodeURIComponent(dbUrl.username),
    password: decodeURIComponent(dbUrl.password),
    database: dbUrl.pathname.replace(/^\//, ""),
    connectionLimit: 5,
    connectTimeout: 15000,
    acquireTimeout: 20000,
    allowPublicKeyRetrieval: true,
    ...(isLocal
      ? {}
      : { ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true } }),
  });
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ adapter: createDbAdapter() });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}