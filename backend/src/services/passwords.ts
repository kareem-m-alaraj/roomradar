import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const SALT_BYTES = 16;
const HASH_BYTES = 64;

// The promise version runs in the background, so other requests don't wait for the slow hash
const scryptAsync = promisify<string, Buffer, number, Buffer>(scrypt);

// Stored as "salt:hash". The salt isn't secret: it makes equal passwords get different hashes.
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const hash = await scryptAsync(password, salt, HASH_BYTES);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [salt, hash] = storedHash.split(":").map((part) => Buffer.from(part, "hex"));
  const candidateHash = await scryptAsync(password, salt, HASH_BYTES);
  // A normal comparison stops at the first different byte, and that time difference is a hint
  return timingSafeEqual(candidateHash, hash);
}
