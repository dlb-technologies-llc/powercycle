import { StatusBar } from "expo-status-bar";
import type { LucideIcon } from "lucide-react-native";
import { createContext, type ReactNode, useContext } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { Button, type ButtonProps, IconButton, WideButton } from "./Button";
import { T } from "./Text";

export type Action = Omit<ButtonProps, "kind" | "hug">;
export interface Tool {
	icon: LucideIcon;
	label: string;
	onPress: () => void;
}
/** A strip across the top of every screen, for something you must not miss. The whole strip is the button. */
export const Strip = createContext<{ text: string; label: string; onPress: () => void } | null>(null);
function StripBar() {
	const strip = useContext(Strip);
	if (!strip) return null;
	return (
		<Pressable
			role="button"
			aria-label={strip.label}
			onPress={strip.onPress}
			className="bg-primary active:bg-primary/80 min-h-12 flex-row items-center justify-between px-4"
		>
			<Text className="text-primary-foreground text-[15px] font-semibold">{strip.text}</Text>
			<Text className="text-primary-foreground text-[15px] underline">{strip.label}</Text>
		</Pressable>
	);
}
/** Every screen: a header, content that scrolls, then one main action with any others below it. */
export function Screen({
	title,
	note,
	back,
	tools = [],
	top,
	main,
	others = [],
	children,
}: {
	title: string;
	note?: string;
	back?: Tool;
	tools?: Tool[];
	top?: ReactNode;
	main?: Action;
	others?: Action[];
	children?: ReactNode;
}) {
	const inset = useSafeAreaInsets();
	return (
		<View className="bg-background flex-1" style={{ paddingTop: inset.top, paddingBottom: inset.bottom }}>
			<StatusBar style="light" />
			<StripBar />
			<View className={cn("flex-row items-center gap-1 pt-3 pr-2 pb-3", back ? "pl-1" : "pl-4")}>
				{back ? <IconButton {...back} /> : null}
				<View className="min-w-0 flex-1">
					<T as={back ? "heading" : "title"} lines={2}>
						{title}
					</T>
					{note ? (
						<T as={back ? "small" : "body"} soft>
							{note}
						</T>
					) : null}
				</View>
				{tools.map((x) => (
					<IconButton key={x.label} {...x} />
				))}
			</View>
			{top}
			<ScrollView
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={false}
				className="flex-1"
				contentContainerStyle={{ flexGrow: 1, gap: 12, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 }}
			>
				{children}
			</ScrollView>
			{main || others.length ? (
				<View className="border-border bg-background gap-2 border-t px-4 pt-3 pb-4">
					{main ? <WideButton kind="action" {...main} /> : null}
					{others.length ? (
						<View className="flex-row gap-2">
							{others.map((x) => (
								<Button key={x.label} {...x} />
							))}
						</View>
					) : null}
				</View>
			) : null}
		</View>
	);
}
