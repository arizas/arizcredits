// Writes dist/contract.js and dist/args.json (the post_javascript arguments).
import { mkdir, writeFile } from "node:fs/promises";
import { buildContractJs } from "../src/bundle.js";

const key = process.env.REFUND_PUBLIC_KEY_BASE64;
if (!key) {
  console.error(
    "Set REFUND_PUBLIC_KEY_BASE64 to the public key the AI proxy signs refunds with.",
  );
  process.exit(1);
}
const javascript = await buildContractJs({
  refundSignaturePublicKey: Buffer.from(key, "base64"),
});
const dist = new URL("../dist/", import.meta.url);
await mkdir(dist, { recursive: true });
await writeFile(new URL("contract.js", dist), javascript);
await writeFile(new URL("args.json", dist), JSON.stringify({ javascript }));
console.log(
  `Wrote dist/contract.js and dist/args.json (${javascript.length} bytes)`,
);
