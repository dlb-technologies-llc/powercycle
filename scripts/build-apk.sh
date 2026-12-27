#!/usr/bin/env bash
# Builds a signed release APK using Docker, so you don't need Java or the Android SDK.
# Updates only install over an app signed with the same key: back up $KEYS.
set -euo pipefail
cd "$(dirname "$0")/.."
KEYS="${POWERCYCLE_KEYS:-$HOME/.powercycle-signing}"
IMAGE=reactnativecommunity/react-native-android:latest
ABIS="${ABIS:-arm64-v8a}"
WORK="$PWD/.build"
in_docker() { docker run --rm -u "$(id -u):$(id -g)" -e HOME=/work/home -e GRADLE_USER_HOME=/work/gradle -v "$WORK:/work" -v "$KEYS:/keys" "$@"; }

# Updates only reach an APK with the same runtimeVersion, so each new APK starts its own.
bun -e 'const { version, runtimeVersion } = require("./app.json").expo; if (version !== runtimeVersion) { console.error(`Set version and runtimeVersion to the same new number in app.json (now ${version} and ${runtimeVersion}).`); process.exit(1); }'

mkdir -p "$WORK/app" "$WORK/home" "$WORK/gradle" "$KEYS"
chmod 700 "$KEYS"
if [ ! -f "$KEYS/release.keystore" ]; then
	(umask 077; head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > "$KEYS/password")
	in_docker "$IMAGE" sh -c 'keytool -genkeypair -keystore /keys/release.keystore -alias powercycle -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=PowerCycle" -storepass:file /keys/password'
fi

tar --exclude=./.build --exclude=./.git --exclude=./dist --exclude=./android --exclude=./test-results -cf - . | tar -xf - -C "$WORK/app"
# CHANNEL=preview makes an APK for testing updates before they reach real phones.
CHANNEL="${CHANNEL:-production}"
sed -i "s/\"expo-channel-name\": \"production\"/\"expo-channel-name\": \"$CHANNEL\"/" "$WORK/app/app.json"
(cd "$WORK/app" && CI=1 bunx expo prebuild --platform android --clean --no-install)
in_docker -w /work/app/android "$IMAGE" sh -c "
	PW=\$(cat /keys/password)
	./gradlew :app:assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=$ABIS \
		-Pandroid.injected.signing.store.file=/keys/release.keystore -Pandroid.injected.signing.store.password=\$PW \
		-Pandroid.injected.signing.key.alias=powercycle -Pandroid.injected.signing.key.password=\$PW"
VERSION=$(bun -p 'require("./app.json").expo.version')
if [ "$CHANNEL" != production ]; then
	cp "$WORK/app/android/app/build/outputs/apk/release/app-release.apk" "powercycle-$VERSION-$CHANNEL.apk"
	echo "Built powercycle-$VERSION-$CHANNEL.apk"
	exit 0
fi
cp "$WORK/app/android/app/build/outputs/apk/release/app-release.apk" "powercycle-$VERSION.apk"
./scripts/native-fingerprint.sh > native-fingerprint.txt
echo "Built powercycle-$VERSION.apk"
