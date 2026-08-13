// scripts/create-admin.ts — Bootstrap a SUPER_ADMIN user.
// Usage: DATABASE_URL=... node scripts/create-admin.ts --email=admin@haizhu.io
// Prompts for password interactively (or read CREATE_ADMIN_PASSWORD env).
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { hashPassword } from "@haizhu/auth";
import { createUser, findUserByEmail, updateUser } from "@haizhu/database";
import { closePool } from "@haizhu/database";
import { generateId, generateSecret } from "@haizhu/shared";
import { UserRole } from "@haizhu/contracts";

async function prompt(question: string, silent = false): Promise<string> {
  const rl = createInterface({ input: stdin, output: silent ? undefined : stdout, terminal: !silent });
  try {
    if (silent) {
      // Read a single line from stdin without echo (for password)
      return await new Promise<string>((resolve) => {
        let buf = "";
        stdin.setEncoding("utf8");
        stdin.resume();
        stdin.on("data", (chunk) => {
          buf += chunk;
          if (buf.includes("\n")) {
            stdin.pause();
            resolve(buf.replace(/\r?\n$/, ""));
          }
        });
      });
    }
    return await rl.question(question);
  } finally {
    rl.close();
  }
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }

  const args = process.argv.slice(2);
  let email = "";
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--email" && args[i + 1]) email = args[i + 1];
  }
  if (!email) {
    email = await prompt("Admin email: ");
  }
  if (!email.includes("@")) {
    console.error("Invalid email");
    process.exit(1);
  }

  let password = process.env.CREATE_ADMIN_PASSWORD || "";
  if (!password) {
    password = await prompt("Admin password (>=8 chars, mixed case + digit): ", true);
  }
  if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    console.error("Password must be >= 8 chars with upper/lower/digit");
    process.exit(1);
  }

  const existing = await findUserByEmail(email);
  if (existing) {
    if (existing.role !== UserRole.SuperAdmin) {
      await updateUser(existing.id, { role: UserRole.SuperAdmin, status: "active" } as any);
      console.log(`✓ upgraded existing user ${email} to SUPER_ADMIN`);
    } else {
      console.log(`✓ user ${email} is already SUPER_ADMIN — no change`);
    }
    await closePool();
    return;
  }

  const userId = generateId("usr");
  const referralCode = `HAIZHU-${generateSecret(4).toUpperCase()}`;
  const passwordHash = await hashPassword(password);
  const user = await createUser({
    id: userId,
    email,
    passwordHash,
    displayName: email.split("@")[0].slice(0, 80),
    role: UserRole.SuperAdmin,
    referralCode,
  });
  console.log(`✓ created SUPER_ADMIN: ${user.email} (${user.id})`);
  await closePool();
}

void main().catch((err) => {
  console.error("Failed:", err);
  closePool().finally(() => process.exit(1));
});
