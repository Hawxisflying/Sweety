import redis from "../redis";

export async function getCache<T>(
  key: string
): Promise<T | null> {
  try {
    const data = await redis.get(key);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

export async function setCache(
  key: string,
  data: unknown,
  ttl = 300
): Promise<void> {
  try {
    await redis.set(key, JSON.stringify(data), "EX", ttl);
  } catch (error) {
    console.error("Cache write failed:", error);
  }
}

export async function deleteCache(
  key: string
): Promise<void> {
  try {
    await redis.del(key);
  } catch (error) {
    console.error("Cache deletion failed:", error);
  }
}

export async function invalidateReports(
  userId: number | undefined
): Promise<void> {
  if (!userId) return;

  try {
    let cursor = "0";

    do {
      const [nextCursor, keys] = await redis.scan(
        cursor,
        "MATCH",
        `report:*:${userId}:*`,
        "COUNT",
        100
      );

      cursor = nextCursor;

      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } while (cursor !== "0");

    console.log(`Report cache invalidated for user ${userId}`);
  } catch (error) {
    console.error("Cache invalidation failed:", error);
  }
}