import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildContractJs } from "../src/bundle.js";
import { startLegacyContract } from "./setup.js";

/**
 * Creates state with the old JavaScript, posts the new, and checks that both
 * the old state and everything Ariz Portfolio and the gateway call still work.
 *
 * @param {(contract) => Promise<void>} [upgrade] runs before the new JavaScript
 *   is posted
 */
export function testContract(upgrade) {
  let env, alice, bob;

  before(async () => {
    env = await startLegacyContract();
    alice = await env.createUser("alice");
    bob = await env.createUser("bob");

    // alice bought 3 ARIZ, spent 1 on a chat and authorised deductions
    await env.buy(alice);
    await env.callJs(alice, "start_ai_conversation", {
      conversation_id: "old-chat",
    });
    await env.authorise(alice, "1000");
    assert.equal(await env.balance(alice), 2_000_000n);

    if (upgrade) await upgrade(env.contract);
    await env.post(await buildContractJs());
  });

  after(() => env?.worker.tearDown());

  test("balances and authorisations made before the update are kept", async () => {
    assert.equal(await env.balance(alice), 2_000_000n);
    assert.equal((await env.authorisation(alice)).max_per_day, "1000");
  });

  test("serves the homepage", async () => {
    const { contentType, body } = await env.contract.view("web4_get", {
      request: { path: "/" },
    });
    assert.equal(contentType, "text/html; charset=UTF-8");
    assert.equal(
      Buffer.from(body, "base64").toString(),
      await readFile(new URL("../src/homepage.html", import.meta.url), "utf8"),
    );
  });

  test("sells 3 ARIZ for exactly 0.5 NEAR", async () => {
    await env.buy(bob);
    assert.equal(await env.balance(bob), 3_000_000n);
    await assert.rejects(env.buy(bob, "1"), /Must attach 0.5 NEAR/);
    assert.equal(await env.balance(bob), 3_000_000n);
  });

  test("deducts a batch, skipping entries it can not charge", async () => {
    await env.authorise(bob, "1000");
    const deduct = (deductions) =>
      env.callJs(env.contract, "deduct", { deductions });

    const results = await deduct([
      { user: alice.accountId, amount: "250", description: "sync" },
      { user: bob.accountId, amount: "1001" },
      { user: "stranger.near", amount: "1" },
    ]);
    assert.deepEqual(results, [
      { user: alice.accountId, status: "deducted", amount: "250" },
      { user: bob.accountId, status: "skipped", reason: "daily cap exceeded" },
      { user: "stranger.near", status: "skipped", reason: "no authorisation" },
    ]);
    assert.equal(await env.balance(alice), 1_999_750n);
    assert.equal(await env.balance(bob), 3_000_000n);
    assert.equal(
      await env.viewJs("view_spent_since_reset", {
        user: alice.accountId,
        operator_account: env.contract.accountId,
      }),
      "250",
    );

    const [again] = await deduct([{ user: alice.accountId, amount: "250" }]);
    assert.equal(again.reason, "already deducted today");
    assert.equal(await env.balance(alice), 1_999_750n);
  });

  test("only the contract account can deduct", async () => {
    await assert.rejects(
      env.callJs(bob, "deduct", {
        deductions: [{ user: alice.accountId, amount: "1" }],
      }),
      /only the contract account may deduct/,
    );
  });

  test("stops deducting when the authorisation is revoked", async () => {
    await env.callJs(bob, "revoke_deduction", {
      operator_account: env.contract.accountId,
    });
    assert.equal(await env.authorisation(bob), null);
    const [result] = await env.callJs(env.contract, "deduct", {
      deductions: [{ user: bob.accountId, amount: "1" }],
    });
    assert.equal(result.reason, "no authorisation");
  });

  test("the AI chat functions are gone", async () => {
    const before = await env.balance(alice);
    // The contract logs JavaScript errors without failing the transaction, so
    // check the balance rather than expecting a rejection
    await env
      .callJs(alice, "start_ai_conversation", { conversation_id: "new-chat" })
      .catch(() => {});
    assert.equal(await env.balance(alice), before);
  });
}
