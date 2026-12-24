// Sells ARIZ from the treasury (the contract account) at a fixed price.

export function buy_tokens_for_near() {
  if (env.attached_deposit() === 500_000_000_000_000_000_000_000n.toString()) {
    env.ft_transfer_internal(
      env.current_account_id(),
      env.predecessor_account_id(),
      3_000_000n.toString(),
    );
  } else {
    env.panic("Must attach 0.5 NEAR to get 3 tokens");
  }
}
