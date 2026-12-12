import bcrypt from "bcrypt";
import pool from "./db";

async function seed() {
  try {
    const email = "demo@sweety.com";
    const password = "Demo12345";
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      ["Demo User", email, passwordHash]
    );

    let userId = user.rows[0]?.id;

    if (!userId) {
      const existing = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [email]
      );

      userId = existing.rows[0].id;
    }

    const slots = [
      "morning",
      "after_breakfast",
      "after_lunch",
      "after_dinner",
    ];

    const values = [95, 130, 145, 120];

    // Generate readings for the last 7 days
    for (let day = 0; day < 7; day++) {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() - day);

      const readingDate = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(date);

      for (let i = 0; i < slots.length; i++) {
        await pool.query(
          `INSERT INTO readings
           (user_id, reading_date, time_slot, value)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT
           (user_id, reading_date, time_slot)
           DO NOTHING`,
          [
            userId,
            readingDate,
            slots[i],
            values[i] + day * 2,
          ]
        );
      }
    }

    console.log("Database seeded successfully");
    console.log("Email:", email);
    console.log("Password:", password);
    console.log("Sample readings: 7 days, 4 per day");
  } catch (error) {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

seed();