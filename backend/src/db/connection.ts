import { readFileSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const DEFAULT_DATABASE_FILE = path.join(import.meta.dirname, "../../roomradar.db");
// DB_FILE chooses another file. ":memory:" gives an empty database that is gone when the app stops.
const DATABASE_FILE = process.env.DB_FILE || DEFAULT_DATABASE_FILE;
const SCHEMA_FILE = path.join(import.meta.dirname, "schema.sql");

// A file is created on the first start and kept after that
export const db = new Database(DATABASE_FILE);

// SQLite ignores foreign keys unless every connection turns them on
db.pragma("foreign_keys = ON");
db.exec(readFileSync(SCHEMA_FILE, "utf8"));
