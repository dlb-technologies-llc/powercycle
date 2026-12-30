import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Card } from "@/components/ui/card";
import { Text } from "./Text";

/** Something worth knowing, in with the rest of the screen. */
export const Notice = ({ children }: { children: ReactNode }) => (
	<View role="status" aria-live="polite">
		<Card className="bg-secondary p-4">
			<Text>{children}</Text>
		</Card>
	</View>
);
/** Something went wrong. It floats over the screen until you tap it away. */
export const ErrorBanner = ({ children, onPress }: { children: ReactNode; onPress: () => void }) => (
	<Pressable
		role="alert"
		aria-live="assertive"
		onPress={onPress}
		className="bg-destructive absolute top-12 right-4 left-4 rounded-lg p-4"
	>
		<Text variant="strong" className="text-primary-foreground">
			{children}
		</Text>
	</Pressable>
);
