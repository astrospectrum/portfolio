import { list, moderate } from "./guest-store.js";
process.env.PORTFOLIO_LOCAL = "1";
const [action = "pending", id] = process.argv.slice(2);
console.log(
  process.env.DATABASE_URL || process.env.POSTGRES_URL
    ? "Remote guestbook"
    : "Local guestbook",
);
if (["pending", "public"].includes(action))
  console.log(JSON.stringify(await list(action), null, 2));
else {
  await moderate(action, id);
  console.log("Done");
}
