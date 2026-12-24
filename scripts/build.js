// Writes dist/contract.js and dist/args.json (the post_javascript arguments).
import { mkdir, writeFile } from "node:fs/promises";
import { buildContractJs } from "../src/bundle.js";

const javascript = await buildContractJs();
const dist = new URL("../dist/", import.meta.url);
await mkdir(dist, { recursive: true });
await writeFile(new URL("contract.js", dist), javascript);
await writeFile(new URL("args.json", dist), JSON.stringify({ javascript }));
console.log(
  `Wrote dist/contract.js and dist/args.json (${javascript.length} bytes)`,
);
