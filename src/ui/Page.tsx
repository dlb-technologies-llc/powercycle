import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Big, Btn, C } from "./kit";

export function Page({
	title,
	onBack,
	footer,
	children,
}: {
	title: string;
	onBack?: () => void;
	footer?: ReactNode;
	children: ReactNode;
}) {
	const inset = useSafeAreaInsets();
	return (
		<View style={{ flex: 1, backgroundColor: C.paper, paddingTop: inset.top, paddingBottom: inset.bottom + 10 }}>
			<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 20, gap: 18 }}>
				<Big size={36}>{title}</Big>
				{children}
			</ScrollView>
			<View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 6 }}>
				{footer}
				{onBack ? <Btn label="Back" onPress={onBack} plain={!!footer} /> : null}
			</View>
		</View>
	);
}
