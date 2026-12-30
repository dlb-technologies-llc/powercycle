#!/usr/bin/env bash
# Sends the current code to installed apps, without a new APK. Usage: bun run ship "What changed"
# Each update gets its own version: the last number goes up once the current one has reached phones.
# CHANNEL=preview sends it only to the test APK (CHANNEL=preview ./scripts/build-apk.sh).
set -euo pipefail
cd "$(dirname "$0")/.."
fail() {
	printf '%s\n' "$@" >&2
	exit 1
}

MESSAGE="${1:?Say what changed, for example: bun run ship \"Fix the rest timer\"}"
CHANNEL="${CHANNEL:-production}"

CHANGES=$(git status --porcelain)
[ -z "$CHANGES" ] || fail "Commit your changes first, so every update matches a commit."

FINGERPRINT=$(./scripts/native-fingerprint.sh)
[ "$FINGERPRINT" = "$(cat native-fingerprint.txt)" ] || fail \
	"Something compiled into the APK has changed, so this can't go out as an update." \
	"In app.json, set version and runtimeVersion to the same new number and raise versionCode." \
	"Then run ./scripts/build-apk.sh and install that instead."

VERSION=$(bun -p 'require("./app.json").expo.version')
if git rev-parse -q --verify "refs/tags/v$VERSION" >/dev/null; then
	OLD=$VERSION
	VERSION="${OLD%.*}.$((${OLD##*.} + 1))"
	sed -i "s/\"version\": \"$OLD\"/\"version\": \"$VERSION\"/" app.json
	git commit -qm "chore: version $VERSION" app.json
fi

# One per line: joined with &&, a failed check wouldn't stop the script.
bun run lint
bun run typecheck
bun run test

bunx eas-cli update --channel "$CHANNEL" --environment production --platform android --message "$MESSAGE" --non-interactive
echo "Sent version $VERSION"
if [ "$CHANNEL" = production ]; then
	git tag "v$VERSION"
	git push -q origin HEAD "v$VERSION"
fi
