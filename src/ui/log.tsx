import { type ReactNode, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { type Exercise, exercisesOf, roundGoal, type SlotState } from "../engine/query";
import type { Cycle, SetLog } from "../engine/types";
import { useData } from "../store";
import { Stack, T } from "./core";
import { EditSet } from "./EditSet";
import { color, height, radius, space } from "./theme";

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

/**
 * The training log for one exercise: set, plan, what you did, rest.
 * One row can be open, and whatever is inside it is about that set alone.
 */
export function SetTable({
	sets,
	openId,
	open,
	nextId,
	onPick,
}: {
	sets: SetLog[];
	openId?: string;
	open?: ReactNode;
	nextId?: string;
	onPick: (id: string) => void;
}) {
	return (
		<View>
			<View style={{ flexDirection: "row", paddingHorizontal: 12, paddingBottom: space.xs }}>
				<Cell flex={2}>
					<T as="small" soft>
						Set
					</T>
				</Cell>
				<Cell flex={5}>
					<T as="small" soft>
						Plan
					</T>
				</Cell>
				<Cell flex={5}>
					<T as="small" soft>
						Did
					</T>
				</Cell>
				<Cell flex={3} right>
					<T as="small" soft>
						Rest
					</T>
				</Cell>
			</View>
			{sets.map((s) => {
				const isOpen = s.id === openId;
				const logged = s.status !== "pending";
				return (
					<View
						key={s.id}
						style={{
							borderTopWidth: 1,
							borderColor: isOpen ? "transparent" : color.line,
							backgroundColor: isOpen ? color.nowFill : "transparent",
							borderRadius: isOpen ? radius : 0,
						}}
					>
						<Pressable
							role={logged ? "button" : undefined}
							aria-label={
								logged
									? `Set ${s.idx + 1}, ${s.status === "done" ? load(s.weight, s.reps) : "skipped"}. Edit`
									: undefined
							}
							disabled={!logged}
							onPress={() => onPick(s.id)}
							style={{ flexDirection: "row", alignItems: "center", minHeight: height.row, paddingHorizontal: 12 }}
						>
							<Cell flex={2}>
								<T as="strong" tint={isOpen ? color.now : undefined}>
									{s.idx + 1}
								</T>
							</Cell>
							<Cell flex={5}>
								<T soft={logged}>{planned(s)}</T>
							</Cell>
							<Cell flex={5}>
								{s.status === "done" ? (
									<T as="strong">{load(s.weight, s.reps)}</T>
								) : (
									<T soft tint={s.id === nextId || isOpen ? color.now : undefined}>
										{s.status === "skipped" ? "Skipped" : isOpen ? "Now" : s.id === nextId ? "Next" : ""}
									</T>
								)}
							</Cell>
							<Cell flex={3} right>
								<T soft>{s.restedSec === null ? "" : clock(s.restedSec)}</T>
							</Cell>
						</Pressable>
						{isOpen ? <View style={{ paddingHorizontal: 12, paddingBottom: space.m, gap: 12 }}>{open}</View> : null}
					</View>
				);
			})}
		</View>
	);
}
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
	<View style={{ borderBottomWidth: 1, borderColor: color.line }}>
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
							borderBottomWidth: 2,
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

/** Rest, pinned above the button. */
export const RestTimer = ({ left, total, children }: { left: number; total: number; children: ReactNode }) => (
	<View style={{ gap: space.s }}>
		<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
			<View style={{ flexDirection: "row", alignItems: "baseline", gap: space.s }}>
				<View role="timer">
					<T as="load">{clock(Math.ceil(left))}</T>
				</View>
				<T soft>rest left</T>
			</View>
			{children}
		</View>
		<View style={{ height: 4, borderRadius: 2, backgroundColor: color.line }}>
			<View
				style={{
					height: 4,
					borderRadius: 2,
					backgroundColor: color.now,
					width: `${Math.min(100, (left / total) * 100)}%`,
				}}
			/>
		</View>
	</View>
);

/** The main lift as an intensity curve: each set as a share of your max. */
export const LoadProfile = ({
	sets,
}: {
	sets: { id: string; pct: number; weight: number; reps: number; amrap: boolean }[];
}) => (
	<View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6 }}>
		{sets.map((s) => (
			<View
				key={s.id}
				role="img"
				aria-label={`${s.weight} for ${s.reps}${s.amrap ? " or more" : ""}, ${Math.round(s.pct * 100)}% of max`}
				style={{ flex: 1, minWidth: 0 }}
			>
				<T as="small" center soft>{`${Math.round(s.pct * 100)}%`}</T>
				{/* Scaled from 30% so the difference between sets is easy to see. */}
				<View
					style={{
						height: Math.max(6, (s.pct - 0.3) * 110),
						marginVertical: space.xs,
						borderRadius: 3,
						backgroundColor: s.amrap ? color.ink : color.track,
					}}
				/>
				<T as="strong" center lines={1}>
					{s.weight}
				</T>
				<T as="small" center soft>{`× ${s.reps}${s.amrap ? "+" : ""}`}</T>
			</View>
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
	top: (round: number, day: number) => number;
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
								borderRadius: 8,
								alignItems: "center",
								justifyContent: "center",
								borderWidth: 2,
								borderColor: here ? color.now : "transparent",
								backgroundColor: s === "done" ? color.ink : color.fill,
							}}
						>
							<T as="strong" tint={s === "done" ? color.page : s === "passed" ? color.track : color.ink}>
								{s === "passed" ? "–" : top(round, day)}
							</T>
						</Pressable>
					);
				})}
			</View>
		))}
	</View>
);
