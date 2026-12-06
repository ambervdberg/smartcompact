# Team rules

## Gate

Run the gate in `plugin/smartcompact` before each merge into `develop`. All three must pass:

- `claude plugin validate .`
- `npx -p typescript tsc -p .`
- `claude plugin test .`
