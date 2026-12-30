This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo SDK, Expo Services, or React Native API:

1. Run `npx @expo/agent-cli docs:search <query>`.
2. If the CLI can't find docs for this SDK, use the major version of `expo` in `package.json` to fetch `https://docs.expo.dev/versions/v<major>.0.0/`.
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Git

- Work on `staging`. Commit as you go, in small commits that each do one thing. Lots of commits is fine.
- Before each commit: `bun run lint && bun run typecheck && bun run test`. Run `bun run test:e2e` too if screens changed.
- Release by merging `staging` into `main` with a merge commit: `git switch main && git merge --no-ff staging`, then switch back. Never squash or rebase.
- Release only when the owner says so. Never commit directly to `main`.

## Getting changes onto phones

- Most changes: `bun run ship "What changed"`. Installed apps download it and offer a restart. It raises the last number of `version` by itself, commits that, and tags what reached phones.
- If anything native changed (a library with native code, `app.json`, icons), `ship` refuses. Set `version` and `runtimeVersion` to the same new number (0.9.x → 0.10.0), raise `versionCode`, run `./scripts/build-apk.sh`, commit `native-fingerprint.txt`, and install the APK over the old one. Never uninstall: that erases the training data.
- Try it on Android first: `CHANNEL=preview bun run ship "..."` reaches only the preview APK on the emulator. Then ship for real; phones get it with no further check.
- The test profile (Settings) has its own database. Never let code reach across profiles.
- An update that adds a database migration can't be rolled back, because older code won't open the newer database.

## This project

Read `README.md` first for the layout and checks. The rules that matter:

- One tap per set. Don't add screens, prompts or taps to the workout flow.
- Record honestly: keep planned and actual numbers, and mark skipped sets as skipped.
- Training rules belong in `src/engine` as pure functions with tests. Lint blocks React and Expo imports there.
- Screens never style anything: no colors, sizes, fonts or raw inputs. Build from `src/ui`, and change the look in `src/ui/theme.ts`. A test enforces this.
- The browser hides Android layout problems. Look at changed screens on Android before releasing.
- Buttons have one shape and two heights. Every screen's actions go in the bar at the bottom.
- Color means one thing: how close a weight is to your max (`heat` in `theme.ts`). Everything else uses the tokens in `src/global.css`.
- Components are shadcn for React Native (React Native Reusables on Uniwind). Add more with `bunx @react-native-reusables/cli@latest add --styling-library uniwind <name>`, then wrap them in `src/ui`.
- Lifters know RPE and their own weights. Record what they say; don't adjust their weights from it.
- Freedom is the point: start, stop and come back whenever, with nothing to press. Leaving must never cost anything or need a button. The workout waits all day, and time away is never recorded as rest or training.
- Never ignore a tap silently. Rest ends only when the next set starts.
- One thing on screen is about one set. Never put controls for a finished set beside numbers for the next one.
- Look like a training log for experienced lifters: no illustrations, no jargon, no settings for things the app can work out.
- Navigation is a small switch in `App.tsx`, on purpose. There's no Expo Router.
- Finding maxes is its own one-round cycle (`findMaxes` in `prime.ts`, `test: true`). The main lift is an open ramp: each finished set offers one more until you name your top set. This is the one place RPE feeds a number, because it's how the max is estimated.
- Walks (`src/engine/walk.ts`) are separate from the cycle and never change weights. `src/device/walk-tracking.ts` feeds them GPS points through an Android foreground service, so "only while using the app" is enough; don't ask for background location.
- Forgetting to finish a walk is normal, so it ends itself: after 30 minutes at under 10 meters a minute, or on driving off. Both ends are trimmed to real walking, 30 meters in a minute (`moveMark` in `walk-ending.ts`). Never trim the middle: people stop to chat.
- Routes stay on the phone. The map loads street tiles from OpenFreeMap, which is the only thing a walk sends for.
- Peloton workouts come from Health Connect (`src/device/health-connect.ts`), read only, Peloton's records only. Show what it shares and leave the rest blank; never estimate a missing distance. A walk also tracked here counts once.
- `react-native-health-connect` stays on 5.x until this app is on React Native 0.89 or later.
- There is one rule for which sets say something about your max (`hardSets` in `src/engine/estimated-max.ts`). The summary and the charts both use it, so they can't disagree.
- Time estimates come from the lifter's own pace and always say "about". They're information, never a countdown or a control.
- No streaks, badges or pep talk. Say what happened, and only when there's a fair comparison.
- Never edit a shipped migration in `src/storage/sql.ts`. Add a new one.
- Code that talks to the phone goes in `src/device`. `walk-tracking.ts` must load with the app, because Android can start it with no screen.
- A `.web.ts` twin exports the same things as its phone version. List a new pair in `test/web-twins.test.ts`.
- The `scripts` in `package.json` count toward the native fingerprint, so `ship` refuses if one changes. Edit the files in `scripts/` instead.

## Expo Services

- Use Expo Build (`eas build`, formerly EAS Build) to build and sign the app in the cloud without local Xcode or Android Studio.
- Use Expo Submit (`eas submit`, formerly EAS Submit) to submit builds to the app stores.
- Use Expo Update (`eas update`, formerly EAS Update) to ship over-the-air updates.

Run EAS CLI as `bunx eas-cli <command>` in Bun projects or `npx eas-cli@latest <command>` otherwise. Use that form wherever the docs show `eas <command>`.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library, run `npx @expo/agent-cli status` to learn whether the app is compatible with Expo Go or needs a development build.
- Install packages with `npx @expo/agent-cli install <package>`, never with npm, yarn, pnpm, or bun add. It resolves SDK-compatible versions.
- Before you declare a task done, run `npx @expo/agent-cli typecheck` and `npx @expo/agent-cli lint`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies.

<!-- BEGIN EXPO AGENT CLI MANAGED BLOCK -->
<!-- Generated by `npx @expo/agent-cli agents:setup`. Everything inside the markers is overwritten on the next run. -->

## Commands

For the operations listed below, use `@expo/agent-cli` in place of the equivalent commands elsewhere in this file or in loaded skills. Use `bunx` instead of `npx` when `bun.lock` is present.

- `npx @expo/agent-cli status` — the SDK version, the native directories, whether Expo Go can run the app, and suggested next steps
- `npx @expo/agent-cli install <pkg>` — install a package at the version this SDK wants, and report what it changes natively. `install --fix` repairs incompatible versions.
- `npx @expo/agent-cli dev --ios` (or `--android` or `--web`) — get the app onto a device: it prints the plan, then runs it, and builds only when the project needs a build. Add `--plan` to print the steps without running them.
- If Metro is running when you add a platform-specific file (such as `*.web.ts`) or add, edit, or remove Metro config, run `npx @expo/agent-cli dev:stop` and repeat the original dev or start command before checking the app.
- `npx @expo/agent-cli smoke --ios` (or `--android`) — the gate before you are done: the dev server bundles, the app is up, and nothing threw. It also saves a screenshot of the app and prints its path; open it to check what the screen shows.

For everything else, run `npx @expo/agent-cli help workflow`: the other commands in order, the exit codes, and the `--json` contract. `npx @expo/agent-cli help <command>` gives the options and examples of one command.

## Expo docs

- `npx @expo/agent-cli docs:search <query>` detects the project’s SDK, downloads missing docs, and returns ranked matches with local file paths and line numbers.
- `npx @expo/agent-cli docs:sync` downloads or refreshes the docs without a search.

Both commands print the docs root and the selected SDK’s API reference directory. Skip other SDKs under `versions/`. Prefer local files over web requests. For `https://docs.expo.dev/<path>.md`, open `<path>.md` under the docs root.

## Devices

Each worktree gets its own device: `dev` and `smoke` create or reuse a simulator or emulator bound to this worktree, and `navigate` and the `runtime:*` commands use that device. Agents in parallel worktrees do not share one.
Run `npx @expo/agent-cli dev --ios` (or `--android`) before `navigate`, `runtime:reload` or `runtime:stop`, or they refuse with `NO_BOUND_DEVICE` and name the command. Never boot, shut down or delete a simulator named `agent-cli …` yourself, and never kill an emulator instance started with `-read-only`; it may be bound to another worktree.

## Expo skills

For work on Expo apps or Expo Services, start with the `expo-overview` skill. If unavailable, ask the user whether to run `npx @expo/agent-cli agents:setup` to install Expo skills for their user account. Then read any relevant package skills listed below.

<!-- BEGIN EXPO PACKAGE SKILLS -->

## Package skills

Before using or modifying a package listed below, read its relevant skill for package-specific guidance.

| Package     | Skill       | Read                                                                                                         |
| ----------- | ----------- | ------------------------------------------------------------------------------------------------------------ |
| expo-sqlite | expo-sqlite | [node_modules/expo-sqlite/skills/expo-sqlite/SKILL.md](node_modules/expo-sqlite/skills/expo-sqlite/SKILL.md) |

Run `npx @expo/agent-cli skills:sync` after changing dependencies to refresh this index. Run `npx @expo/agent-cli skills:list` to see available package skills.

<!-- END EXPO PACKAGE SKILLS -->

Commands end with a `Suggested next:` section — suggested follow-up commands, not required steps. Run one only when it serves your current goal.

## Feedback

If an Expo tool, skill, or doc leaves you guessing, forces a workaround, or gives incorrect guidance, offer to send feedback with `npx @expo/agent-cli feedback`.

Never include secrets or personal data. Show the user the message and get their consent before sending. If they decline, do not ask again this session.

<!-- END EXPO AGENT CLI MANAGED BLOCK -->
