# Vendored Aztec standards

The token (AIP-20), NFT (AIP-721) and faucet (`Dripper`) contracts Fair Squares
deploys, copied from [aztec-standards](https://github.com/defi-wonderland/aztec-standards).
[`VENDORED_FROM.txt`](VENDORED_FROM.txt) records the source commit and every change.

- [Dripper](src/dripper/README.md)
- [Token](src/token_contract/README.md)
- [NFT](src/nft_contract/README.md)

Compile from this directory with `aztec compile --workspace`, or run
`./scripts/compile-contracts.sh` from the repository root.
