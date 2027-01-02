import { loadEnv } from "vite";
import { database, databaseReason } from "./database.js";

const env = loadEnv("development", process.cwd(), ["DATABASE_URL", "POSTGRES_URL"]);
for (const key of ["DATABASE_URL", "POSTGRES_URL"]) {
  if (env[key]) process.env[key] ??= env[key];
}
try {
  if (await database().checkDiary()) {
    console.log("Connected. Diary table is readable with insert and update permissions.");
  } else {
    console.error("Connected. Missing insert or update permissions on private_diary.");
    process.exitCode = 1;
  }
} catch (error) {
  const reason = error.sourceError?.cause?.code === "EACCES"
    ? "network access denied" : databaseReason(error);
  console.error("Diary database check failed (" + reason + ").");
  process.exitCode = 1;
}
