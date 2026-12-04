import { spawnSync } from "node:child_process";

// Only production builds may migrate the production database. Run after the
// application build succeeds, before Vercel promotes the new deployment.
if (process.env.VERCEL_ENV === "production") {
  const result = spawnSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    { stdio: "inherit" },
  );
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
} else {
  console.log(
    "Automatic database migrations skipped outside Vercel production.",
  );
}
