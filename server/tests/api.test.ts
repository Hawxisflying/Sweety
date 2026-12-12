import { test } from "node:test";
import assert from "node:assert/strict";

const BASE_URL = "http://localhost:5000/api";

test("Sweety API integration tests", async (t) => {
  let token = "";
  let readingId: number;

  const email = `test-${Date.now()}@example.com`;
  const password = "Test12345";

  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const request = async (
    path: string,
    method = "GET",
    body?: unknown,
    authenticated = true
  ) => {
    const response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(authenticated && token
          ? { Authorization: `Bearer ${token}` }
          : {}),
      },
      ...(body !== undefined
        ? { body: JSON.stringify(body) }
        : {}),
    });

    return {
      status: response.status,
      data: await response.json(),
    };
  };

  await t.test("Database health check", async () => {
    const result = await request("/health");
    assert.equal(result.status, 200);
  });

  await t.test("Register user", async () => {
    const result = await request(
      "/auth/register",
      "POST",
      {
        name: "Automated Test User",
        email,
        password,
      }
    );

    assert.equal(result.status, 201);
  });

  await t.test("Login user", async () => {
    const result = await request(
      "/auth/login",
      "POST",
      { email, password }
    );

    assert.equal(result.status, 200);
    assert.ok(result.data.token);

    token = result.data.token;
  });

  await t.test("Reject unauthorized request", async () => {
    const result = await request(
      "/readings",
      "GET",
      undefined,
      false
    );

    assert.equal(result.status, 401);
  });

  await t.test("Create glucose reading", async () => {
    const result = await request("/readings", "POST", {
      reading_date: date,
      time_slot: "morning",
      value: 100,
    });

    assert.equal(result.status, 201);

    readingId = result.data.reading.id;
    assert.ok(readingId);
  });

  await t.test("Reject duplicate reading", async () => {
    const result = await request("/readings", "POST", {
      reading_date: date,
      time_slot: "morning",
      value: 110,
    });

    assert.equal(result.status, 409);
  });

  await t.test("Reject invalid glucose value", async () => {
    const result = await request("/readings", "POST", {
      reading_date: date,
      time_slot: "after_lunch",
      value: 700,
    });

    assert.equal(result.status, 400);
  });

  await t.test("Get all readings", async () => {
    const result = await request("/readings");

    assert.equal(result.status, 200);
    assert.equal(result.data.readings.length, 1);
  });

  await t.test("Get single reading", async () => {
    const result = await request(`/readings/${readingId}`);

    assert.equal(result.status, 200);
    assert.equal(result.data.reading.value, 100);
  });

  await t.test("Generate daily report", async () => {
    const result = await request(
      `/reports/daily?date=${date}`
    );

    assert.equal(result.status, 200);
    assert.equal(result.data.summary.average, 100);
  });

  await t.test("Update glucose reading", async () => {
    const result = await request(
      `/readings/${readingId}`,
      "PUT",
      {
        reading_date: date,
        time_slot: "morning",
        value: 120,
      }
    );

    assert.equal(result.status, 200);
    assert.equal(result.data.reading.value, 120);
  });

  await t.test("Verify cache invalidation", async () => {
    const result = await request(
      `/reports/daily?date=${date}`
    );

    assert.equal(result.status, 200);
    assert.equal(result.data.summary.average, 120);
  });

  await t.test("Generate monthly report", async () => {
    const result = await request(
      `/reports/monthly?date=${date}`
    );

    assert.equal(result.status, 200);
    assert.equal(result.data.summary.total_readings, 0);
    assert.ok(Array.isArray(result.data.daily_breakdown));
  });

  await t.test("Generate month-to-date report", async () => {
    const result = await request(
      `/reports/month-to-date?date=${date}`
    );

    assert.equal(result.status, 200);
    assert.equal(result.data.end_date, date);
    assert.equal(
      result.data.start_date,
      `${date.slice(0, 7)}-01`
    );
    assert.equal(result.data.summary.total_readings, 1);
    assert.equal(result.data.summary.average, 120);
  });

  await t.test("Delete glucose reading", async () => {
    const result = await request(
      `/readings/${readingId}`,
      "DELETE"
    );

    assert.equal(result.status, 200);
  });

  await t.test("Verify reading deletion", async () => {
    const result = await request("/readings");

    assert.equal(result.status, 200);
    assert.equal(result.data.readings.length, 0);
  });
});