# Fastest Log Secret Redactor: Mask PII & Keys

[![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![rank](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/Hagai17/log-redactor-dec17/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![reward](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/Hagai17/log-redactor-dec17/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)

Reads the single input file, replaces API keys, then emails, then 16-digit
card numbers (the brief's three patterns, in that order), and writes the
result byte-for-byte otherwise.

## Approach

- **latin1 decoding**: every byte maps 1:1 to a character, so non-ASCII
  UTF-8 bytes pass through untouched while all pattern characters are
  ASCII. Decoding 1.8 MB takes ~0.3 ms instead of ~3.3 ms for UTF-8.
- **Keys anchored at `_`**: a key match is decided by the `sk`/`pk`/`mfk`
  prefix before an underscore and the maximal body run after it, so
  `indexOf('_')` jumps between the only candidate positions.
- **Emails anchored at `@`**: the email regex backtracks over every word
  in the log (~72 ms on the practice file). For a given `@`, the regex
  semantics reduce to: maximal local-part run before it (clipped at the
  previous match), and in the domain run after it, the rightmost dot
  followed by at least two letters, ending after that letter run. The
  first `@` that can match is the leftmost match, since a local part
  cannot cross another `@`.
- **Cards via regex**: the native engine scans for
  `\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b` faster than a JS char loop.
- Each pass builds its result with slices + one `join`, producing flat
  strings and avoiding repeated rope flattening.

## Local timing (practice file, 1.8 MB)

In-process, repeated runs: **~9 ms** for this program vs **~77 ms** for
the naive utf8 decode + three regex replaces (the email regex alone is
~72 ms of that). Output is byte-identical to the reference on all four
examples, and matches the naive implementation on randomized token-soup
fuzz inputs covering keys inside words/emails, email/card adjacency,
card gaps and boundaries, and non-ASCII text.
