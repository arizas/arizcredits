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

/**
 * Build the JavaScript that is posted to arizcredits.near with
 * `post_javascript`. It replaces everything posted before, so it has to
 * contain every function that is still in use.
 */
export async function buildContractJs() {
  const parts = await Promise.all([
    read("buy-tokens.js"),
    read("operator-deduction.js"),
    buildWeb4Get(),
  ]);
  return parts.join("\n");
}
