import { type ReactNode, useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Easing, Platform } from "react-native";

let reduced = false;
AccessibilityInfo.isReduceMotionEnabled().then((x) => {
	reduced = x;
});

/** Slides in once when it appears. `turn` rolls it in like a plate. */
export function SlideIn({
	from,
	turn = 0,
	duration = 260,
	children,
}: {
	from: number;
	turn?: number;
	duration?: number;
	children: ReactNode;
}) {
	const t = useRef(new Animated.Value(reduced ? 1 : 0)).current;
	useEffect(() => {
		Animated.timing(t, {
			toValue: 1,
			duration: reduced ? 0 : duration,
			easing: Easing.out(Easing.cubic),
			useNativeDriver: Platform.OS !== "web",
		}).start();
	}, [t, duration]);
	return (
		<Animated.View
			style={{
				opacity: t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
				transform: [
					{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) },
					{ rotate: t.interpolate({ inputRange: [0, 1], outputRange: [`${turn}deg`, "0deg"] }) },
				],
			}}
		>
			{children}
		</Animated.View>
	);
}
