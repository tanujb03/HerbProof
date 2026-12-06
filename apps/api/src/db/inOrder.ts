// Await lazy Prisma queries one after another. Inside an interactive transaction all queries share
// one connection, so Promise.all would send them concurrently (pg deprecates that); Prisma's
// promises only start when awaited, so awaiting them in order runs them in order.
export async function inOrder<T extends readonly unknown[]>(
  promises: T,
): Promise<{ -readonly [K in keyof T]: Awaited<T[K]> }> {
  const out: unknown[] = [];
  for (const p of promises) out.push(await p);
  return out as { -readonly [K in keyof T]: Awaited<T[K]> };
}
