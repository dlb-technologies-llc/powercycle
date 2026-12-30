import { ScrollView, View } from "react-native";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Text as BaseText } from "@/components/ui/text";
import type { Exercise } from "../engine/session";

/** Switch between today's exercises without losing your place. */
export const LiftTabs = ({
	exercises,
	current,
	onPick,
}: {
	exercises: Exercise[];
	current: number;
	onPick: (ex: number) => void;
}) => (
	<View className="mb-2 h-11">
		<ScrollView
			horizontal
			showsHorizontalScrollIndicator={false}
			className="flex-none"
			contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16 }}
		>
			<Tabs value={String(current)} onValueChange={(v) => onPick(Number(v))} className="grow">
				<TabsList className="mr-0 h-11 w-full">
					{exercises.map((e) => (
						<TabsTrigger key={e.ex} value={String(e.ex)} aria-label={e.name} className="h-full grow px-3">
							<BaseText>{e.name}</BaseText>
							<BaseText className="text-muted-foreground text-xs tabular-nums">
								{`${e.sets.filter((s) => s.status !== "pending").length}${e.isRamp ? "" : `/${e.sets.length}`}`}
							</BaseText>
						</TabsTrigger>
					))}
				</TabsList>
			</Tabs>
		</ScrollView>
	</View>
);
