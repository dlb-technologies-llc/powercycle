import { StatusBar } from "expo-status-bar";
import { createContext, type ReactNode, useContext } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text as BaseText } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { Button, type ButtonProps, IconButton, type IconButtonProps, WideButton } from "./Button";
import { ErrorBanner } from "./messages";
import { Text } from "./Text";

export type Action = Omit<ButtonProps, "variant" | "compact">;
/** A banner across the top of every screen, for something you must not miss. The whole banner is the button. */
export const ScreenBanner = createContext<{ text: string; label: string; onPress: () => void } | null>(null);
/** What went wrong, if anything. Every screen shows it under its header, so it never covers anything. */
export const ScreenError = createContext<{ text: string; onClose: () => void } | null>(null);
function ScreenBannerBar() {
	const banner = useContext(ScreenBanner);
	if (!banner) return null;
	return (
		<Pressable
			role="button"
			aria-label={banner.label}
			onPress={banner.onPress}
			className="bg-primary active:bg-primary/80 min-h-12 flex-row items-center justify-between px-4"
		>
			<BaseText className="text-primary-foreground text-[15px] font-semibold">{banner.text}</BaseText>
			<BaseText className="text-primary-foreground text-[15px] underline">{banner.label}</BaseText>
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
	back?: IconButtonProps;
	tools?: IconButtonProps[];
	/** Stays put between the header and the scrolling content. */
	top?: ReactNode;
	/** The one big button. */
	main?: Action;
	/** A row of smaller buttons under it. */
	others?: Action[];
	children?: ReactNode;
}) {
	const inset = useSafeAreaInsets();
	const error = useContext(ScreenError);
	return (
		<View className="bg-background flex-1" style={{ paddingTop: inset.top, paddingBottom: inset.bottom }}>
			<StatusBar style="light" />
			<ScreenBannerBar />
			<View className={cn("flex-row items-center gap-1 pt-3 pr-2 pb-3", back ? "pl-1" : "pl-4")}>
				{back ? <IconButton {...back} /> : null}
				<View className="min-w-0 flex-1">
					<Text variant={back ? "heading" : "title"} lines={2}>
						{title}
					</Text>
					{note ? (
						<Text variant={back ? "small" : "body"} soft>
							{note}
						</Text>
					) : null}
				</View>
				{tools.map((tool) => (
					<IconButton key={tool.label} {...tool} />
				))}
			</View>
			{error ? <ErrorBanner onPress={error.onClose}>{error.text}</ErrorBanner> : null}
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
					{main ? <WideButton variant="action" {...main} /> : null}
					{others.length ? (
						<View className="flex-row gap-2">
							{others.map((action) => (
								<Button key={action.label} {...action} />
							))}
						</View>
					) : null}
				</View>
			) : null}
		</View>
	);
}
