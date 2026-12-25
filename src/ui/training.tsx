import { Pressable, ScrollView, View } from "react-native";
import { type Exercise, roundGoal, type SlotState } from "../engine/query";
import type { Cycle, SetLog } from "../engine/types";
import { T, useTone } from "./core";
import { SlideIn } from "./motion";
import { PlateFace } from "./plates";
import { height, lifts, radius, space } from "./theme";

/** The session's intensity curve: each main set, as a share of your max. */
export function LoadProfile({
	sets,
}: {
	sets: { id: string; pct: number; weight: number; reps: number; amrap: boolean; status: SetLog["status"] }[];
}) {
	const tone = useTone();
	return (
		<View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.s }}>
			{sets.map((s) => (
				<View
					key={s.id}
					role="img"
					aria-label={`${s.weight} for ${s.reps}${s.amrap ? " or more" : ""}, ${Math.round(s.pct * 100)}% of max`}
					style={{ flex: 1, minWidth: 0, gap: space.xs }}
				>
					<T as="small" center soft>
						{`${Math.round(s.pct * 100)}%`}
					</T>
					{/* Scaled from 30% so the difference between sets is easy to see. */}
					<View
						style={{
							height: Math.max(8, (s.pct - 0.3) * 150),
							borderRadius: 6,
							backgroundColor: s.amrap || s.status === "done" ? tone.accent : tone.track,
						}}
					/>
					<View>
						<T as="strong" center lines={1}>
							{s.weight}
						</T>
						<T as="small" center soft>
							{`× ${s.reps}${s.amrap ? "+" : ""}`}
						</T>
					</View>
				</View>
			))}
		</View>
	);
}

/** Which lift you're on, and how far through. Bar heights follow the planned weight. */
export function LiftTabs({
	exercises,
	current,
	onPick,
}: {
	exercises: Exercise[];
	current: SetLog;
	onPick: (ex: number) => void;
}) {
	const tone = useTone();
	return (
		<ScrollView
			horizontal
			showsHorizontalScrollIndicator={false}
			keyboardShouldPersistTaps="handled"
			style={{ flexGrow: 0 }}
			contentContainerStyle={{ gap: space.l, minWidth: "100%" }}
		>
			{exercises.map((e) => {
				const on = e.ex === current.ex;
				const top = Math.max(1, ...e.sets.map((s) => s.planWeight));
				return (
					<Pressable
						key={e.ex}
						role="tab"
						aria-selected={on}
						aria-label={e.name}
						onPress={() => onPick(e.ex)}
						style={{ flexGrow: 1, flexBasis: 130, minHeight: height.control, justifyContent: "flex-end", gap: 6 }}
					>
						<T as={on ? "strong" : "body"} soft={!on} lines={1}>
							{e.name}
						</T>
						<View style={{ flexDirection: "row", alignItems: "flex-end", gap: 3, height: 16 }}>
							{e.sets.map((s) => {
								const now = s.id === current.id;
								return (
									<View
										key={s.id}
										style={{
											flex: 1,
											height: s.status === "skipped" ? 3 : 4 + 12 * Math.max(0, (s.planWeight / top - 0.4) / 0.6),
											borderRadius: 2,
											backgroundColor: s.status === "done" ? tone.ink : now ? tone.accent : tone.track,
											borderWidth: now && tone.accent === tone.ink ? 1 : 0,
											borderColor: tone.ink,
										}}
									/>
								);
							})}
						</View>
					</Pressable>
				);
			})}
		</ScrollView>
	);
}

/** The screen fills with the lift's color as you recover. */
export const RestFill = ({ recovered, color }: { recovered: number; color: string }) => (
	<View
		testID="rest-fill"
		style={{
			position: "absolute",
			left: 0,
			right: 0,
			bottom: 0,
			height: `${Math.min(100, Math.max(0, recovered * 100))}%`,
			backgroundColor: color,
		}}
	/>
);

/** The cycle as 16 plates: solid when done, an outline when still to do. */
export function CyclePlates({
	cycle,
	state,
	at,
	disabled,
	onPick,
}: {
	cycle: Cycle;
	state: (round: number, day: number) => SlotState;
	at: { round: number; day: number } | null;
	disabled: boolean;
	onPick: (at: { round: number; day: number }) => void;
}) {
	const tone = useTone();
	const label = { width: 74 };
	return (
		<View style={{ gap: space.xs }}>
			<View style={{ flexDirection: "row" }}>
				<View style={label} />
				{cycle.program.days.map((x) => (
					<View key={x.lift} style={{ flex: 1, minWidth: 0 }}>
						<T as="small" center soft lines={1}>
							{lifts[x.lift].name}
						</T>
					</View>
				))}
			</View>
			{cycle.program.rounds.map((r, round) => (
				<View key={r.name} style={{ flexDirection: "row", alignItems: "center" }}>
					<View style={label}>
						<T as="strong">{`Round ${round + 1}`}</T>
						<T as="small" soft>
							{roundGoal(r.sets).short}
						</T>
					</View>
					{cycle.program.days.map((x, day) => {
						const s = state(round, day);
						const here = at?.round === round && at.day === day;
						const c = lifts[x.lift];
						return (
							<Pressable
								key={x.lift}
								role="button"
								aria-label={`Round ${round + 1}, ${x.name}, ${s === "done" ? "done" : s === "passed" ? "skipped" : "to do"}`}
								disabled={disabled}
								onPress={() => onPick({ round, day })}
								style={{ flex: 1, height: 48, alignItems: "center", justifyContent: "center" }}
							>
								<View
									style={{
										width: 44,
										height: 44,
										borderRadius: 22,
										borderWidth: 2.5,
										borderColor: here ? tone.ink : "transparent",
										alignItems: "center",
										justifyContent: "center",
									}}
								>
									<View
										style={{
											width: 33,
											height: 33,
											borderRadius: 17,
											alignItems: "center",
											justifyContent: "center",
											backgroundColor: s === "done" ? c.bright : s === "passed" ? "transparent" : c.pale,
											borderWidth: s === "passed" ? 1.5 : 0,
											borderColor: tone.track,
											borderStyle: "dashed",
										}}
									>
										<View
											style={{
												width: 9,
												height: 9,
												borderRadius: 5,
												backgroundColor: s === "passed" ? tone.track : tone.page,
											}}
										/>
									</View>
								</View>
							</Pressable>
						);
					})}
				</View>
			))}
		</View>
	);
}

/** Lift name, and today's top weight on a plate that rolls in. */
export const LiftHero = ({
	name,
	detail,
	weight,
	unit,
	color,
}: {
	name: string;
	detail: string;
	weight: number;
	unit: Cycle["unit"];
	color: string;
}) => (
	<View style={{ minHeight: 150, justifyContent: "center" }}>
		<View style={{ position: "absolute", right: -48, top: -14 }}>
			<SlideIn key={name} from={150} turn={110} duration={620}>
				<PlateFace weight={weight} unit={unit} color={color} size={188} />
			</SlideIn>
		</View>
		<View style={{ width: "60%", gap: space.xs }}>
			<T as="display">{name}</T>
			<T soft>{detail}</T>
		</View>
	</View>
);

/** Three white lights: in competition, the judges' signal for a good lift. */
export const GoodLift = ({ color }: { color: string }) => (
	<View
		role="img"
		aria-label="Three white lights"
		style={{
			flexDirection: "row",
			justifyContent: "center",
			gap: space.l,
			paddingVertical: space.l,
			borderRadius: radius.sheet,
			backgroundColor: color,
		}}
	>
		{[0, 1, 2].map((i) => (
			<SlideIn key={i} from={0} duration={300 + i * 260}>
				<View
					style={{
						width: 52,
						height: 52,
						borderRadius: 26,
						backgroundColor: "#fff",
						borderWidth: 5,
						borderColor: "#ffffff80",
					}}
				/>
			</SlideIn>
		))}
	</View>
);

/** One recorded set. */
export function SetChip({
	text,
	label,
	done,
	onPress,
}: {
	text: string;
	label: string;
	done: boolean;
	onPress: () => void;
}) {
	const tone = useTone();
	return (
		<Pressable
			role="button"
			aria-label={label}
			onPress={onPress}
			style={{
				minHeight: 44,
				justifyContent: "center",
				paddingHorizontal: 12,
				borderRadius: radius.control,
				backgroundColor: done ? tone.control : "transparent",
				borderWidth: done ? 0 : 1.5,
				borderColor: tone.track,
				borderStyle: "dashed",
			}}
		>
			<T as={done ? "strong" : "body"} soft={!done}>
				{text}
			</T>
		</Pressable>
	);
}
export const ChipRow = ({ children }: { children: React.ReactNode }) => (
	<View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s }}>{children}</View>
);
export const LiftDot = ({ color }: { color: string }) => (
	<View
		style={{
			width: 26,
			height: 26,
			borderRadius: 13,
			backgroundColor: color,
			alignItems: "center",
			justifyContent: "center",
		}}
	>
		<View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#fff" }} />
	</View>
);
/** An exercise name mid-sentence, keeping proper names capitalized. */
export const midSentence = (name: string) => (name.startsWith("Romanian") ? name : name.toLowerCase());
