import { describe } from "node:test";
import { testContract } from "./behaviour.js";

// fungible_token.wasm built from quickjs-rust-near
const wasm = process.env.FUNGIBLE_TOKEN_WASM;

describe("new JavaScript after upgrading to the latest quickjs-rust-near", () => {
  if (!wasm) throw new Error("Set FUNGIBLE_TOKEN_WASM to the built wasm file");
  // Deployed without an init or migration call, as it would be on mainnet
  testContract((contract) => contract.deploy(wasm));
});
