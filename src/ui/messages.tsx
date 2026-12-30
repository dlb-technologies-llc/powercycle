import { X } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "./Text";

/** Something worth knowing, in with the rest of the screen. */
export const Notice = ({ children }: { children: ReactNode }) => (
	<View role="status" aria-live="polite">
		<Card className="bg-secondary p-4">
			<Text>{children}</Text>
		</Card>
	</View>
);
/** Something went wrong. It stays until you tap it away. */
export const ErrorBanner = ({ children, onPress }: { children: ReactNode; onPress: () => void }) => (
	<Pressable
		role="alert"
		aria-live="assertive"
		onPress={onPress}
		className="bg-destructive mx-4 mb-3 flex-row items-center gap-3 rounded-lg p-4 active:opacity-80"
	>
		<Text variant="strong" className="text-primary-foreground min-w-0 flex-1">
			{children}
		</Text>
		<Icon as={X} aria-label="Close" className="text-primary-foreground size-5" />
	</Pressable>
);
