# Ariz credits

Contract JavaScript and homepage for **arizcredits.near**, the token that pays for [Ariz Portfolio](https://arizportfolio.near.page/) services. The homepage is served by the contract itself, at https://arizcredits.near.page/.

The contract is the `fungibletoken` example from [quickjs-rust-near](https://github.com/petersalomonsen/quickjs-rust-near): a standard fungible token in Rust that also runs JavaScript posted to it. This repository has the JavaScript.

| File                                                   | Contract functions                                                                                  |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| [src/buy-tokens.js](src/buy-tokens.js)                 | `buy_tokens_for_near`                                                                               |
| [src/operator-deduction.js](src/operator-deduction.js) | `authorize_deduction`, `revoke_deduction`, `deduct`, `view_authorisation`, `view_spent_since_reset` |
| [src/refund.js](src/refund.js)                         | `refund_unspent`, `view_ai_conversation`, for chats started before the AI chat was retired          |
| [src/homepage.html](src/homepage.html)                 | `web4_get`                                                                                          |

`buy_tokens_for_near` and the deduction functions are called by [Ariz Portfolio](https://github.com/arizas/Ariz-Portfolio) and [ariz-gateway](https://github.com/arizas/ariz-gateway).

## Tests

The tests run in a local NEAR sandbox. They fetch the contract code that is live on mainnet, create balances, authorisations and a chat with the old JavaScript, and then check that everything still works with the JavaScript in this repository.

```bash
npm ci
npm run test:live
```

`test:upgrade` does the same after also upgrading the contract code. It needs a build of the `fungibletoken` example:

```bash
FUNGIBLE_TOKEN_WASM=/path/to/quickjs-rust-near/examples/fungibletoken/out/fungible_token.wasm npm run test:upgrade
```

CI runs both, also once a week, to catch changes in quickjs-rust-near and on mainnet.

## Deploying

Posting JavaScript replaces everything that was posted before. It does not need a new contract build.

`REFUND_PUBLIC_KEY_BASE64` is the public key belonging to the `refund_signing_key` of the AI proxy. With a different key, refunds for old chats stop working.

```bash
REFUND_PUBLIC_KEY_BASE64=... npm run build

near contract call-function as-transaction arizcredits.near post_javascript \
  file-args dist/args.json prepaid-gas '300.0 Tgas' attached-deposit '0 NEAR' \
  sign-as arizcredits.near network-config mainnet sign-with-keychain send
```
