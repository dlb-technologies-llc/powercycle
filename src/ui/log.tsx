import { LinearGradient } from "expo-linear-gradient";
import { ChevronDown, Pencil } from "lucide-react-native";
import { type ReactNode, useEffect, useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { Icon } from "@/components/ui/icon";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { type Exercise, exercisesOf, roundGoal, type SlotState } from "../engine/query";
import type { Cycle, SetLog } from "../engine/types";
import { useData } from "../store";
import { Button, List, Panel, Row, T, Tag } from "./core";
import { EditSet } from "./EditSet";
import { heat, onHeat } from "./theme";

export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec) % 60).padStart(2, "0")}`;
export const load = (weight: number, reps: string | number) => `${weight || "BW"} × ${reps}`;
export const repsPlan = (s: SetLog) =>
	s.planRepsMax > s.planReps ? `${s.planReps}–${s.planRepsMax}` : `${s.planReps}${s.amrap ? "+" : ""}`;

/** An exercise name mid-sentence, keeping proper names capitalized. */
export const midSentence = (name: string) => (name.startsWith("Romanian") ? name : name.toLowerCase());

/** The plan, but only when it says something the result doesn't. */
const offPlan = (s: SetLog) => {
	const weight = s.kind === "main" && s.weight !== s.planWeight;
	const reps = s.reps < s.planReps || (!s.amrap && s.reps > s.planRepsMax);
	return weight || reps ? `Plan was ${load(s.kind === "main" ? s.planWeight : s.weight, repsPlan(s))}` : null;
};
const SetRow = ({ s, onPick }: { s: SetLog; onPick: (id: string) => void }) => (
	<Pressable
		role="button"
		aria-label={`Set ${s.idx + 1}, ${s.status === "done" ? load(s.weight, s.reps) : s.status === "skipped" ? "skipped" : "to do"}. Edit`}
		disabled={s.status === "pending"}
		onPress={() => onPick(s.id)}
		className="min-h-12 flex-row items-center gap-3 py-1.5 active:opacity-60"
	>
		<T soft className="w-5">
			{s.idx + 1}
		</T>
		<View className="min-w-0 flex-1">
			<T as="strong" soft={s.status !== "done"}>
				{s.status === "done" ? load(s.weight, s.reps) : s.status === "skipped" ? "Skipped" : "To do"}
			</T>
			{s.status === "done" && offPlan(s) ? (
				<T as="small" soft>
					{offPlan(s)}
				</T>
			) : null}
		</View>
		{s.rpe === null ? null : (
			<T as="small" soft>
				{`RPE ${s.rpe}`}
			</T>
		)}
		{s.restedSec === null ? null : (
			<T as="small" soft>
				{`${clock(s.restedSec)} rest`}
			</T>
		)}
		{s.status === "pending" ? null : <Icon as={Pencil} className="text-muted-foreground size-4" />}
	</Pressable>
);
/** One exercise's results. Skipped sets fold into one line, since there's nothing to read in them. */
export function ExerciseLog({ exercise, onPick }: { exercise: Exercise; onPick: (id: string) => void }) {
	const [all, setAll] = useState(false);
	const done = exercise.sets.filter((s) => s.status === "done");
	const skipped = exercise.sets.filter((s) => s.status === "skipped").length;
	const rows = all ? exercise.sets : exercise.sets.filter((s) => s.status !== "skipped");
	return (
		<Panel
			title={exercise.name}
			side={
				<Tag>
					{done.length
						? exercise.open
							? `${done.length} sets`
							: `${done.length} of ${exercise.sets.length} sets`
						: "Skipped"}
				</Tag>
			}
		>
			{rows.length ? (
				<List>
					{rows.map((s) => (
						<SetRow key={s.id} s={s} onPick={onPick} />
					))}
				</List>
			) : null}
			{skipped && !all ? (
				<Row>
					<Button hug kind="quiet" icon={ChevronDown} label={`Show ${skipped} skipped`} onPress={() => setAll(true)} />
				</Row>
			) : null}
		</Panel>
	);
}
/** Every exercise of a workout. Tap a set to fix it. */
export function SessionLog({ sessionId }: { sessionId: string }) {
	const d = useData();
	const [editing, setEditing] = useState<string | null>(null);
	return (
		<>
			{exercisesOf(d, sessionId).map((e) => (
				<ExerciseLog key={e.ex} exercise={e} onPick={setEditing} />
			))}
			{editing ? <EditSet id={editing} onClose={() => setEditing(null)} /> : null}
		</>
	);
}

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
							<Text>{e.name}</Text>
							<Text className="text-muted-foreground text-xs tabular-nums">
								{`${e.sets.filter((s) => s.status !== "pending").length}${e.open ? "" : `/${e.sets.length}`}`}
							</Text>
						</TabsTrigger>
					))}
				</TabsList>
			</Tabs>
		</ScrollView>
	</View>
);

/** One number, as big as the screen allows, with what it means beside it. */
export function Hero({ value, unit, label }: { value: string; unit: string; label?: string }) {
	const short = useWindowDimensions().height < 700;
	const size =
		value.length > 5
			? "title"
			: short
				? "heroShort"
				: value.length > 4 || (value.length > 3 && !value.includes(":"))
					? "heroLong"
					: "hero";
	return (
		<View role={label ? "heading" : "timer"} aria-label={label} className="flex-row items-baseline gap-1">
			<T as={size} lines={1} plain>
				{value}
			</T>
			<T as="heading" soft plain>
				{unit}
			</T>
		</View>
	);
}
/** Counts down, then keeps counting up until you start the next set. */
export const RestTimer = ({ left, over, total }: { left: number; over: number; total: number }) => (
	<View className="gap-2">
		<Hero value={left > 0 ? clock(Math.ceil(left)) : `+${clock(over)}`} unit={left > 0 ? "rest" : "over"} />
		<Progress
			value={Math.min(100, (left / total) * 100)}
			className="bg-secondary h-1.5"
			indicatorClassName="bg-primary"
		/>
	</View>
);

export interface Bar {
	id: string;
	/** Share of max. Second lifts and accessories have none, so they get no heat. */
	pct?: number;
	weight: number;
	reps: string | number;
	state?: "done" | "skipped" | "now" | "todo";
	label: string;
	onPress?: () => void;
}
const FLOOR = 0.35;
const RAMP = Array.from({ length: 12 }, (_, i) => heat(1 - (i / 11) * (1 - FLOOR))) as [string, string, ...string[]];
const EASE = { duration: 420, easing: Easing.out(Easing.cubic) };

/** Grows to its height, and lights up once the set is done. */
function Column({ h, lit, delay, children }: { h: number; lit: number; delay: number; children: ReactNode }) {
	const height = useSharedValue(0);
	const opacity = useSharedValue(lit);
	useEffect(() => {
		height.set(withDelay(delay, withTiming(h, EASE)));
		opacity.set(withTiming(lit, EASE));
	}, [h, lit, delay, height, opacity]);
	const style = useAnimatedStyle(() => ({ height: height.get(), opacity: opacity.get() }));
	return (
		<Animated.View
			style={[{ borderRadius: 6, overflow: "hidden", justifyContent: "flex-end", backgroundColor: "#4a3f60" }, style]}
		>
			{children}
		</Animated.View>
	);
}
/** The session as heat: a bar's height and color both show how close the set is to your max. */
export const HeatBars = ({ bars, tall }: { bars: Bar[]; tall: number }) => (
	<View className="flex-row gap-1.5">
		{bars.map((b, i) => {
			const h = b.pct === undefined ? tall : Math.max(8, ((b.pct - FLOOR) / (1 - FLOOR)) * tall);
			const quiet = b.state === "todo" || b.state === "skipped";
			return (
				<Pressable
					key={b.id}
					role={b.onPress ? "button" : "img"}
					aria-label={b.label}
					disabled={!b.onPress}
					onPress={b.onPress}
					className="min-w-0 flex-1 active:opacity-60"
				>
					<View style={{ height: tall, justifyContent: "flex-end" }}>
						<Column h={h} lit={quiet ? 0.32 : 1} delay={i * 35}>
							{/* Every bar is a window onto the same scale, so equal heights always match in color. */}
							{b.pct === undefined || b.state === "skipped" ? null : (
								<LinearGradient colors={RAMP} style={{ height: tall }} />
							)}
						</Column>
					</View>
					<View className={cn("my-1.5 h-[3px] rounded-full", b.state === "now" && "bg-primary")} />
					<T as="strong" center lines={1} soft={quiet} className="font-semibold">
						{b.weight || "BW"}
					</T>
					<T as="small" center soft lines={1}>
						{b.state === "skipped" ? "Skip" : `× ${b.reps}`}
					</T>
				</Pressable>
			);
		})}
	</View>
);
/** A workout's main sets at a glance, for lists. Sets that weren't done leave a gap. */
export const HeatStrip = ({ pcts }: { pcts: (number | null)[] }) => (
	<View aria-hidden className="h-9 flex-row items-end gap-[3px]">
		{pcts.map((p, i) => (
			<View
				key={i}
				className="bg-secondary w-[7px] rounded-[2px]"
				style={
					p === null
						? { height: 3 }
						: { height: Math.max(5, ((p - FLOOR) / (1 - FLOOR)) * 36), backgroundColor: heat(p) }
				}
			/>
		))}
	</View>
);

type Spot = { round: number; day: number };
const SHORT = { squat: "Squat", bench: "Bench", deadlift: "Deadlift", press: "Press" };
/** The whole cycle, already worked out: the top weight of every workout. */
export const CycleTable = ({
	cycle,
	top,
	state,
	at,
	disabled,
	onPick,
}: {
	cycle: Cycle;
	top: (round: number, day: number) => { weight: number; pct: number };
	state: (round: number, day: number) => SlotState;
	at: Spot | null;
	disabled: boolean;
	onPick: (at: Spot) => void;
}) => (
	<View className="gap-1.5">
		<View className="flex-row gap-1.5">
			<View className="w-[58px]" />
			{cycle.program.days.map((x) => (
				<View key={x.lift} className="min-w-0 flex-1">
					<T as="small" center soft lines={1}>
						{SHORT[x.lift]}
					</T>
				</View>
			))}
		</View>
		{cycle.program.rounds.map((r, round) => (
			<View key={r.name} className="flex-row items-center gap-1.5">
				<View className="w-[58px]">
					<T as="small">{`Round ${round + 1}`}</T>
					<T as="small" soft>
						{roundGoal(r.sets).short}
					</T>
				</View>
				{cycle.program.days.map((x, day) => {
					const s = state(round, day);
					const { weight, pct } = top(round, day);
					const here = at?.round === round && at.day === day;
					return (
						<Pressable
							key={x.lift}
							role="button"
							aria-label={`Round ${round + 1}, ${x.name}, ${s === "done" ? "done" : s === "passed" ? "skipped" : "to do"}`}
							disabled={disabled}
							onPress={() => onPick({ round, day })}
							className={cn(
								"bg-muted h-11 min-w-0 flex-1 items-center justify-center rounded-md border-2 border-transparent active:opacity-60",
								here && "border-primary",
							)}
							style={s === "done" ? { backgroundColor: heat(pct) } : undefined}
						>
							<Text
								className={cn("text-[15px] font-semibold tabular-nums", s === "passed" && "text-muted-foreground")}
								style={s === "done" ? { color: onHeat(pct) } : undefined}
							>
								{s === "passed" ? "–" : weight}
							</Text>
						</Pressable>
					);
				})}
			</View>
		))}
	</View>
);
