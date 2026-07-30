import path from "node:path";
import process from "node:process";

import { patchTelegramX } from "./patch.js";

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  if (command !== "patch") {
    throw new Error("Usage: yarn patch:source --source <Telegram X checkout>");
  }
  const sourceIndex = args.indexOf("--source");
  if (sourceIndex < 0 || !args[sourceIndex + 1]) {
    throw new Error("--source <Telegram X checkout> is required");
  }
  const result = await patchTelegramX(path.resolve(args[sourceIndex + 1]));
  for (const file of result.changedFiles) process.stdout.write(`patched ${file}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});

