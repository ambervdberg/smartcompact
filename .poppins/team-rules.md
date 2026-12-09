# Team rules

## Gate

Run the gate in `plugin/smartcompact` before each merge into `develop`. All three must pass:

- `claude plugin validate .`
- `npx -p typescript tsc -p .`
- `claude plugin test .`

## Lessons

- Developer: never commit code that logs raw prompt or reply text, also in a debug commit you plan to drop. This repo is public and an early commit stays in its history. Log sizes and ids instead.
- Lead: a spike brief that tests `$.command.run` with rename, /clear or a similar session command tells the worker to run the test in a separate Claude session. A rename spike once renamed the worker itself, so `poppins stop` by name could not find it.
