# Mass balance

Every operation must balance: what goes in equals what comes out plus recorded losses. HerbProof counts in whole grams, so 120 kg is 120,000 g and nothing is lost to rounding.

When you merge, split or process lots, the mass balance bar shows inputs, outputs and losses. If they differ, the form will not submit until you either fix a quantity or record the difference as a loss.

The balance is checked again on the server inside the same database transaction, so the rule holds even if two people work at once.
