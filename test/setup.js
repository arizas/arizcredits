import { Worker } from "near-workspaces";
import { readFile } from "node:fs/promises";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { insertRefundKey } from "../src/bundle.js";

const RPC = process.env.NEAR_RPC_URL || "https://rpc.mainnet.fastnear.com";
const GAS = "300000000000000";
const HALF_NEAR = "500000000000000000000000";
const STORAGE_DEPOSIT = "1250000000000000000000";

/** The wasm deployed at arizcredits.near right now. Never cached. */
async function fetchLiveWasm() {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "query",
      params: {
        request_type: "view_code",
        finality: "final",
        account_id: "arizcredits.near",
      },
    }),
  });
  const { result, error } = await res.json();
  if (!result) throw new Error(`view_code failed: ${JSON.stringify(error)}`);
  return Buffer.from(result.code_base64, "base64");
}

const fixture = (path) => readFile(new URL(path, import.meta.url), "utf8");

/**
 * A sandbox contract running the live wasm with the JavaScript that was posted
 * before this repository took over: AI chat and deductions.
 */
export async function startLegacyContract() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const refundPublicKey = Buffer.from(
    publicKey.export({ format: "jwk" }).x,
    "base64url",
  );
  const [wasm, chat, deduction] = await Promise.all([
    fetchLiveWasm(),
    fixture("./fixtures/legacy-aiconversation.js"),
    fixture("../src/operator-deduction.js"),
  ]);

  const worker = await Worker.init();
  try {
    const contract = await worker.rootAccount.createSubAccount("ariz");
    await contract.deploy(wasm);
    await contract.call(contract, "new_default_meta", {
      owner_id: contract.accountId,
      total_supply: "1000000000000",
    });

    const env = {
      worker,
      contract,
      refundPublicKey,
      post: (javascript) =>
        contract.call(
          contract,
          "post_javascript",
          { javascript },
          { gas: GAS },
        ),
      callJs: (account, function_name, args = {}, options = {}) =>
        account.call(
          contract,
          "call_js_func",
          { function_name, ...args },
          { gas: GAS, ...options },
        ),
      viewJs: (function_name, args = {}) =>
        contract.view("view_js_func", { function_name, ...args }),
      balance: async (account) =>
        BigInt(
          await contract.view("ft_balance_of", {
            account_id: account.accountId,
          }),
        ),
      buy: (account, attachedDeposit = HALF_NEAR) =>
        env.callJs(account, "buy_tokens_for_near", {}, { attachedDeposit }),
      authorise: (account, max_amount_per_day) =>
        env.callJs(account, "authorize_deduction", {
          operator_account: contract.accountId,
          max_amount_per_day,
        }),
      authorisation: (account) =>
        env.viewJs("view_authorisation", {
          user: account.accountId,
          operator_account: contract.accountId,
        }),
      createUser: async (name) => {
        const account = await worker.rootAccount.createSubAccount(name);
        await account.call(
          contract,
          "storage_deposit",
          { account_id: account.accountId, registration_only: true },
          { attachedDeposit: STORAGE_DEPOSIT },
        );
        return account;
      },
      signRefund: (message) => {
        const refund_message = JSON.stringify(message);
        const hash = createHash("sha256").update(refund_message).digest();
        return {
          refund_message,
          signature: Array.from(sign(null, hash, privateKey)),
        };
      },
    };
    await env.post(
      [insertRefundKey(chat, refundPublicKey), deduction].join("\n"),
    );
    return env;
  } catch (e) {
    await worker.tearDown();
    throw e;
  }
}
