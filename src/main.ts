import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function main(): string {
  const message = "insaeng-service-template started";
  console.log(message);
  return message;
}

function isEntryPoint(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) {
    return false;
  }
  return import.meta.url === pathToFileURL(realpathSync(entry)).href;
}

if (isEntryPoint()) {
  main();
}
