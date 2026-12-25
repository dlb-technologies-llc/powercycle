import { LinearGradient } from "expo-linear-gradient";
import { type ReactNode, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { type Exercise, exercisesOf, roundGoal, type SlotState } from "../engine/query";
import type { Cycle, SetLog } from "../engine/types";
import { useData } from "../store";
import { Row, Stack, T } from "./core";
import { EditSet } from "./EditSet";
import { color, heat, height, onHeat, space } from "./theme";

export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec) % 60).padStart(2, "0")}`;
export const load = (weight: number, reps: string | number) => `${weight || "BW"} × ${reps}`;
export const planned = (s: SetLog) =>
	load(
		s.kind === "main" ? s.planWeight : s.weight,
		s.planRepsMax > s.planReps ? `${s.planReps}–${s.planRepsMax}` : `${s.planReps}${s.amrap ? "+" : ""}`,
	);

/** An exercise name mid-sentence, keeping proper names capitalized. */
export const midSentence = (name: string) => (name.startsWith("Romanian") ? name : name.toLowerCase());

const Cell = ({ flex, right, children }: { flex: number; right?: boolean; children: ReactNode }) => (
	<View style={{ flex, minWidth: 0, alignItems: right ? "flex-end" : "flex-start" }}>{children}</View>
);

/** What was planned and what you did, set by set. Tap one to fix it. */
export const SetTable = ({ sets, onPick }: { sets: SetLog[]; onPick: (id: string) => void }) => (
	<View>
		{sets.map((s) => (
			<Pressable
				key={s.id}
				role="button"
				aria-label={`Set ${s.idx + 1}, ${s.status === "done" ? load(s.weight, s.reps) : s.status === "skipped" ? "skipped" : "to do"}. Edit`}
				disabled={s.status === "pending"}
				onPress={() => onPick(s.id)}
				style={{ flexDirection: "row", alignItems: "center", minHeight: height.row }}
			>
				<Cell flex={5}>
					{s.status === "done" ? (
						<T as="figure">{load(s.weight, s.reps)}</T>
					) : (
						<T soft>{s.status === "skipped" ? "Skipped" : "To do"}</T>
					)}
				</Cell>
				<Cell flex={5}>
					<T as="small" soft>{`Plan ${planned(s)}`}</T>
				</Cell>
				<Cell flex={4} right>
					<T as="small" soft>
						{s.restedSec === null ? "" : `Rest ${clock(s.restedSec)}`}
					</T>
				</Cell>
			</Pressable>
		))}
	</View>
);
/** Every set of a workout, by exercise. Tap one to fix it. */
export function SessionLog({ sessionId }: { sessionId: string }) {
	const d = useData();
	const [editing, setEditing] = useState<string | null>(null);
	return (
		<Stack gap="l">
			{exercisesOf(d, sessionId).map((e) => (
				<Stack key={e.ex}>
					<T as="heading">{e.name}</T>
					<SetTable sets={e.sets} onPick={setEditing} />
				</Stack>
			))}
			{editing ? <EditSet id={editing} onClose={() => setEditing(null)} /> : null}
		</Stack>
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
	<View>
		<ScrollView
			horizontal
			showsHorizontalScrollIndicator={false}
			contentContainerStyle={{ gap: space.l, paddingHorizontal: space.m }}
		>
			{exercises.map((e) => {
				const on = e.ex === current;
				return (
					<Pressable
						key={e.ex}
						role="tab"
						aria-selected={on}
						aria-label={e.name}
						onPress={() => onPick(e.ex)}
						style={{
							minHeight: 52,
							flexDirection: "row",
							alignItems: "center",
							gap: 6,
							borderBottomWidth: 3,
							borderColor: on ? color.ink : "transparent",
						}}
					>
						<T as="strong" tint={on ? color.ink : color.soft}>
							{e.name}
						</T>
						<T as="small" soft>{`${e.sets.filter((s) => s.status !== "pending").length}/${e.sets.length}`}</T>
					</Pressable>
				);
			})}
		</ScrollView>
	</View>
);

/** One number, as big as the screen allows, with what it means beside it. */
export const Hero = ({
	value,
	unit,
	label,
	children,
}: {
	value: string;
	unit: string;
	label?: string;
	children?: ReactNode;
}) => (
	<View>
		<View
			role={label ? "heading" : "timer"}
			aria-label={label}
			style={{ flexDirection: "row", alignItems: "baseline", gap: space.s }}
		>
			<T
				as={value.length > 5 ? "title" : value.length > 3 && !value.includes(":") ? "heroLong" : "hero"}
				lines={1}
				plain
			>
				{value}
			</T>
			<T as="heading" soft plain>
				{unit}
			</T>
		</View>
		{children}
	</View>
);
export const RestTimer = ({ left, total, children }: { left: number; total: number; children: ReactNode }) => (
	<View style={{ gap: space.s }}>
		<Hero value={clock(Math.ceil(left))} unit="rest" />
		<Row gap="m">
			<View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: color.raised }}>
				<View
					style={{
						height: 6,
						borderRadius: 3,
						backgroundColor: color.ink,
						width: `${Math.min(100, (left / total) * 100)}%`,
					}}
				/>
			</View>
			{children}
		</Row>
	</View>
);

export interface Bar {
	id: string;
	/** Share of max. Second lifts and accessories have none, so they get no heat. */
	pct?: number;
	weight: number;
	reps: string | number;
	/** Rest taken, once there is some. */
	rest?: string;
	state?: "done" | "skipped" | "now" | "todo";
	label: string;
	onPress?: () => void;
}
const FLOOR = 0.35;
const RAMP = Array.from({ length: 12 }, (_, i) => heat(1 - (i / 11) * (1 - FLOOR))) as [string, string, ...string[]];
/** The session as heat: a bar's height and color both show how close the set is to your max. */
export const HeatBars = ({ bars, tall }: { bars: Bar[]; tall: number }) => (
	<View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6 }}>
		{bars.map((b) => {
			const h = b.pct === undefined ? tall * 0.5 : Math.max(10, ((b.pct - FLOOR) / (1 - FLOOR)) * tall);
			const quiet = b.state === "todo" || b.state === "skipped";
			return (
				<Pressable
					key={b.id}
					role={b.onPress ? "button" : "img"}
					aria-label={b.label}
					disabled={!b.onPress}
					onPress={b.onPress}
					style={{ flex: 1, minWidth: 0 }}
				>
					<View
						style={{
							height: h,
							borderRadius: 10,
							overflow: "hidden",
							justifyContent: "flex-end",
							opacity: quiet ? 0.38 : 1,
							backgroundColor: color.track,
						}}
					>
						{/* Every bar is a window onto the same scale, so equal heights always match in color. */}
						{b.pct === undefined || b.state === "skipped" ? null : (
							<LinearGradient colors={RAMP} style={{ height: tall }} />
						)}
					</View>
					<View
						style={{
							height: 4,
							marginVertical: 6,
							borderRadius: 2,
							backgroundColor: b.state === "now" ? color.ink : "transparent",
						}}
					/>
					<T as="figure" center lines={1} tint={quiet ? color.soft : color.ink}>
						{b.weight || "BW"}
					</T>
					<T as="small" center soft lines={1}>
						{b.state === "skipped" ? "Skip" : `× ${b.reps}`}
					</T>
					{bars.every((x) => !x.rest) ? null : (
						<T as="small" center soft lines={1}>
							{b.rest || "\u00a0"}
						</T>
					)}
				</Pressable>
			);
		})}
	</View>
);

/** A workout's main sets at a glance, for lists. Sets that weren't done leave a gap. */
export const HeatStrip = ({ pcts }: { pcts: (number | null)[] }) => (
	<View aria-hidden style={{ flexDirection: "row", alignItems: "flex-end", gap: 3, height: 40 }}>
		{pcts.map((p, i) => (
			<View
				key={i}
				style={{
					width: 9,
					borderRadius: 3,
					height: p === null ? 3 : Math.max(5, ((p - FLOOR) / (1 - FLOOR)) * 40),
					backgroundColor: p === null ? color.raised : heat(p),
				}}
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
	<View style={{ gap: 6 }}>
		<View style={{ flexDirection: "row", gap: 6 }}>
			<View style={{ width: 66 }} />
			{cycle.program.days.map((x) => (
				<View key={x.lift} style={{ flex: 1, minWidth: 0 }}>
					<T as="small" center soft lines={1}>
						{SHORT[x.lift]}
					</T>
				</View>
			))}
		</View>
		{cycle.program.rounds.map((r, round) => (
			<View key={r.name} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
				<View style={{ width: 66 }}>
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
							style={{
								flex: 1,
								minWidth: 0,
								height: height.control,
								borderRadius: 10,
								alignItems: "center",
								justifyContent: "center",
								borderWidth: here ? 3 : 2,
								borderColor: here ? color.ink : s === "passed" ? color.fill : heat(pct),
								backgroundColor: s === "done" ? heat(pct) : "transparent",
							}}
						>
							<T as="figure" lines={1} tint={s === "done" ? onHeat(pct) : s === "passed" ? color.soft : color.ink}>
								{s === "passed" ? "–" : weight}
							</T>
						</Pressable>
					);
				})}
			</View>
		))}
	</View>
);
