import type { ReactNode } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { T } from "./Text";

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
	// The web dialog shrinks to fit its content, so it needs a real width.
	const width = Math.min(useWindowDimensions().width - 32, 420);
	return (
		<Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
			<DialogContent className="gap-4 rounded-xl p-5" style={{ width }}>
				<DialogHeader>
					<DialogTitle className="text-left">{title}</DialogTitle>
				</DialogHeader>
				{children}
			</DialogContent>
		</Dialog>
	);
}
export const Notice = ({ children }: { children: ReactNode }) => (
	<View role="status">
		<Card className="bg-secondary p-4">
			<T>{children}</T>
		</Card>
	</View>
);
export const ErrorBanner = ({ children, onPress }: { children: ReactNode; onPress: () => void }) => (
	<Pressable role="alert" onPress={onPress} className="bg-destructive absolute top-12 right-4 left-4 rounded-lg p-4">
		<T as="strong" className="text-primary-foreground">
			{children}
		</T>
	</Pressable>
);
