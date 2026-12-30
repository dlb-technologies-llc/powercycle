#!/usr/bin/env bash
# Builds a signed release APK using Docker, so you don't need Java or the Android SDK.
# Updates only install over an app signed with the same key: back up $KEYS.
# CHANNEL=preview makes an APK for testing updates before they reach real phones.
set -euo pipefail
cd "$(dirname "$0")/.."
KEYS="${POWERCYCLE_KEYS:-$HOME/.powercycle-signing}"
IMAGE=reactnativecommunity/react-native-android:latest
ABIS="${ABIS:-arm64-v8a}"
CHANNEL="${CHANNEL:-production}"
WORK="$PWD/.build"
in_docker() {
	docker run --rm -u "$(id -u):$(id -g)" -e HOME=/work/home -e GRADLE_USER_HOME=/work/gradle \
		-v "$WORK:/work" -v "$KEYS:/keys" "$@"
}

# Updates only reach an APK with the same runtimeVersion, so each new APK starts its own.
VERSION=$(bun -p 'require("./app.json").expo.version')
RUNTIME=$(bun -p 'require("./app.json").expo.runtimeVersion')
if [ "$VERSION" != "$RUNTIME" ]; then
	echo "Set version and runtimeVersion to the same new number in app.json (now $VERSION and $RUNTIME), and raise versionCode." >&2
	exit 1
fi

mkdir -p "$WORK/app" "$WORK/home" "$WORK/gradle" "$KEYS"
chmod 700 "$KEYS"
if [ ! -f "$KEYS/release.keystore" ]; then
	(umask 077; head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > "$KEYS/password")
	in_docker "$IMAGE" sh -c 'keytool -genkeypair -keystore /keys/release.keystore -alias powercycle -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=PowerCycle" -storepass:file /keys/password'
fi

tar --exclude=./.build --exclude=./.git --exclude=./dist --exclude=./android --exclude=./test-results -cf - . | tar -xf - -C "$WORK/app"
sed -i "s/\"expo-channel-name\": \"production\"/\"expo-channel-name\": \"$CHANNEL\"/" "$WORK/app/app.json"
if ! grep -qF "\"expo-channel-name\": \"$CHANNEL\"" "$WORK/app/app.json"; then
	echo "Couldn't set the update channel to $CHANNEL. Check expo-channel-name in app.json." >&2
	exit 1
fi
(cd "$WORK/app" && CI=1 bunx expo prebuild --platform android --clean --no-install)
in_docker -e ABIS="$ABIS" -w /work/app/android "$IMAGE" sh -c '
	PASSWORD=$(cat /keys/password)
	./gradlew :app:assembleRelease --no-daemon --console=plain "-PreactNativeArchitectures=$ABIS" \
		-Pandroid.injected.signing.store.file=/keys/release.keystore "-Pandroid.injected.signing.store.password=$PASSWORD" \
		-Pandroid.injected.signing.key.alias=powercycle "-Pandroid.injected.signing.key.password=$PASSWORD"'

APK="powercycle-$VERSION.apk"
[ "$CHANNEL" = production ] || APK="powercycle-$VERSION-$CHANNEL.apk"
cp "$WORK/app/android/app/build/outputs/apk/release/app-release.apk" "$APK"
# Updates are checked against the APK on real phones, so a preview build doesn't count.
if [ "$CHANNEL" = production ]; then ./scripts/native-fingerprint.sh > native-fingerprint.txt; fi
echo "Built $APK"
