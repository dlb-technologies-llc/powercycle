import type { ReactNode } from "react";
import { useWindowDimensions } from "react-native";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** A small window over the screen, for something that needs a moment and then goes away. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
	// The web dialog shrinks to fit its content and keeps wider margins than Android, so the width is set here.
	const width = Math.min(useWindowDimensions().width - 32, 420);
	return (
		<Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
			<DialogContent className="web:max-w-none gap-4 rounded-xl p-5" style={{ width }}>
				<DialogHeader>
					<DialogTitle className="text-left">{title}</DialogTitle>
				</DialogHeader>
				{children}
			</DialogContent>
		</Dialog>
	);
}
