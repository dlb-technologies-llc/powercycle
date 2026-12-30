import { Children, type ReactNode } from "react";
import { View } from "react-native";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const GAP = { xs: "gap-1", s: "gap-2", m: "gap-4", l: "gap-6" };
type Gap = keyof typeof GAP;
export const Stack = ({ children, gap = "s" }: { children: ReactNode; gap?: Gap }) => (
	<View className={GAP[gap]}>{children}</View>
);
export const Row = ({ children, gap = "s" }: { children: ReactNode; gap?: Gap }) => (
	<View className={cn("flex-row items-center justify-between", GAP[gap])}>{children}</View>
);
/** Takes the space left over in a row, so long text shrinks instead of pushing things out. */
export const Fill = ({ children }: { children?: ReactNode }) => <View className="min-w-0 flex-1">{children}</View>;

/** Rows with a line between them. */
export const List = ({ children }: { children: ReactNode }) => (
	<View>
		{Children.toArray(children).map((row, i) => (
			<View key={i}>
				{i ? <Separator /> : null}
				{row}
			</View>
		))}
	</View>
);
