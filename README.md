# PowerCycle

A powerlifting app that tells you the next set and gets out of the way. It works offline, needs no account, and keeps your training on your phone.

- A workout is the main lift and a second lift. Extras are optional.
- One tap logs a set, starts the rest timer and fills in the next one.
- Skipped work is recorded as skipped and never piles up.
- Walks are measured with GPS, with a map, pace and splits.

## Run it

```bash
bun install
bun run web      # in a browser
                 # add ?sample to the address for sample data
bun run phone    # on your phone, through Expo Go
bun run apk      # a signed Android app, built in Docker
```

`bun run apk` creates a signing key in `~/.powercycle-signing` the first time. **Back that folder up.** Android only installs updates signed with the same key.

## Check it

```bash
bun run lint && bun run typecheck && bun run test
bun run test:e2e   # whole workouts, in a browser
```

## How it fits together

| Folder                  | What's there                                                                             |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| `src/engine`            | All training rules, as plain functions: data in, new data out. No React, Expo or storage |
| `src/programs`          | Programs, as data                                                                        |
| `src/storage`           | SQLite on phones, browser storage on web. Add migrations, never edit shipped ones        |
| `src/store.ts`          | Saves each change first, then shows it. Handles undo                                     |
| `src/screens`, `src/ui` | What you see                                                                             |

The thinking behind it is in `docs/rfc`. Check that you have permission to share the PRIME program in `src/programs/prime.ts` before making this repo public.
