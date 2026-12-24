import { readFile } from "node:fs/promises";

const read = (name) => readFile(new URL(name, import.meta.url), "utf8");

/** The contract's web4_get function, serving src/homepage.html. */
export async function buildWeb4Get() {
  const response = {
    contentType: "text/html; charset=UTF-8",
    body: Buffer.from(await read("homepage.html")).toString("base64"),
  };
  return `export function web4_get() {
  env.value_return(${JSON.stringify(JSON.stringify(response))});
}
`;
}

export function insertRefundKey(source, refundSignaturePublicKey) {
  const bytes = Array.from(refundSignaturePublicKey ?? []);
  if (bytes.length !== 32) {
    throw new Error(
      `refundSignaturePublicKey must be 32 bytes, got ${bytes.length}`,
    );
  }
  return source.replace(
    "REPLACE_REFUND_SIGNATURE_PUBLIC_KEY",
    `[${bytes.join(",")}]`,
  );
}

/**
 * Build the JavaScript that is posted to arizcredits.near with
 * `post_javascript`. It replaces everything posted before, so it has to
 * contain every function that is still in use.
 *
 * @param {object} options
 * @param {Uint8Array | number[]} options.refundSignaturePublicKey
 *   Ed25519 public key whose signatures `refund_unspent` accepts.
 */
export async function buildContractJs({ refundSignaturePublicKey }) {
  const [buy, refund, deduction, web4] = await Promise.all([
    read("buy-tokens.js"),
    read("refund.js"),
    read("operator-deduction.js"),
    buildWeb4Get(),
  ]);
  return [
    buy,
    insertRefundKey(refund, refundSignaturePublicKey),
    deduction,
    web4,
  ].join("\n");
}
