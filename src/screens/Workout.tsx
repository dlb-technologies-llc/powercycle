import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as a from "../engine/actions";
import { increment } from "../engine/maths";
import { currentSet, type Exercise, exercisesOf, preferredExercise, prefill } from "../engine/query";
import type { Rest, Session, SetLog } from "../engine/types";
import { act, actUndoable, clearUndo, undo, useCanUndo, useData } from "../store";
import { EditSet } from "../ui/EditSet";
import { Bar, Big, Btn, C, F, Num, Pips, plateText, Sheet, Tx } from "../ui/kit";
import { SessionSets } from "../ui/SessionSets";

const buzz = (kind: "tap" | "over") => {
	if (Platform.OS === "web") return;
	const run =
		kind === "tap"
			? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
			: Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
	run.catch(() => {});
};

/** Seconds left, counted from the saved end time so it's right after a lock or restart. */
function useRest(rest: Rest | null) {
	const [now, setNow] = useState(Date.now);
	const endsAt = rest?.endsAt ?? 0;
	useEffect(() => {
		if (endsAt <= Date.now()) return;
		setNow(Date.now());
		const t = setInterval(() => {
			setNow(Date.now());
			if (Date.now() >= endsAt) {
				clearInterval(t);
				buzz("over");
			}
		}, 250);
		return () => clearInterval(t);
	}, [endsAt]);
	return Math.max(0, (endsAt - now) / 1000);
}
const clock = (sec: number) => `${Math.floor(Math.ceil(sec) / 60)}:${String(Math.ceil(sec) % 60).padStart(2, "0")}`;

export function Workout({ session, onLeave }: { session: Session; onLeave: () => void }) {
	useEffect(() => {
		// Best effort: some browsers refuse, and that shouldn't interrupt a workout.
		const awake = activateKeepAwakeAsync("workout").catch(() => {});
		return () => void awake.then(() => deactivateKeepAwake("workout")).catch(() => {});
	}, []);
	const d = useData();
	const set = currentSet(d, session);
	const exercises = exercisesOf(d, session.id);
	return set ? (
		<Lift session={session} set={set} exercises={exercises} onLeave={onLeave} />
	) : (
		<Summary session={session} exercises={exercises} onLeave={onLeave} />
	);
}

function Lift({
	session,
	set,
	exercises,
	onLeave,
}: {
	session: Session;
	set: SetLog;
	exercises: Exercise[];
	onLeave: () => void;
}) {
	const d = useData();
	const inset = useSafeAreaInsets();
	const canUndo = useCanUndo();
	const left = useRest(d.rest);
	const [editing, setEditing] = useState<string | null>(null);
	const [swapping, setSwapping] = useState(false);
	const lastTap = useRef(0);

	const cycle = d.cycles[session.cycleId];
	const day = cycle?.program.days[session.day];
	const slot = day && [day.secondary, ...day.extras].find((x) => x.key === set.slot);
	const barbell = set.kind === "main" || !!slot?.options.find((x) => x.name === set.exercise)?.barbell;
	const last = d.rest ? d.sets[d.rest.setId] : undefined;
	const resting = left > 0;
	const after = exercises.find((e) => e.ex !== set.ex && e.sets.some((x) => x.status === "pending"));
	const firstTime = cycle && slot && day && set.idx === 0 ? prefill(d, cycle, day.lift, slot, set.exercise).why : null;
	const settings = { ...d.settings, unit: set.unit };

	const done = () => {
		// Ignore a bounce: nobody does a set in under a second.
		if (Date.now() - lastTap.current < 900) return;
		lastTap.current = Date.now();
		buzz("tap");
		actUndoable((x, now) => a.completeSet(x, set.id, now));
	};
	const target = slot
		? `Aim for ${set.planReps} to ${set.planRepsMax}, with ${slot.reserve[0]} to ${slot.reserve[1]} left in you`
		: set.amrap
			? `${set.planReps} or more. Stop before form goes`
			: `Plan: ${set.planWeight} × ${set.planReps}`;
	const note =
		firstTime === "guess"
			? "First time, so this weight is a guess. Change it and we'll remember."
			: firstTime === "up"
				? "Up from last time. You hit every rep."
				: firstTime === "last"
					? "Same as you did last time."
					: null;

	return (
		<View style={{ flex: 1, backgroundColor: C.paper }}>
			{resting && d.rest ? (
				<View
					testID="rest-fill"
					style={{
						position: "absolute",
						left: 0,
						right: 0,
						bottom: 0,
						height: `${Math.min(100, (left / d.rest.total) * 100)}%`,
						backgroundColor: C.yellow,
					}}
				/>
			) : null}
			<View style={{ flex: 1, paddingTop: inset.top + 8, paddingBottom: inset.bottom + 10, paddingHorizontal: 16 }}>
				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					keyboardShouldPersistTaps="handled"
					style={{ flexGrow: 0 }}
					contentContainerStyle={{ gap: 14, minWidth: "100%" }}
				>
					{exercises.map((e) => (
						<Pressable
							key={e.ex}
							role="tab"
							aria-selected={e.ex === set.ex}
							aria-label={e.name}
							onPress={() => act((x, now) => a.focusExercise(x, session.id, e.ex, now))}
							style={{ flexGrow: 1, flexBasis: 130, minHeight: 48, justifyContent: "center", gap: 7 }}
						>
							<Tx bold={e.ex === set.ex} soft={e.ex !== set.ex} lines={1}>
								{e.name}
							</Tx>
							<Pips sets={e.sets} currentId={set.id} />
						</Pressable>
					))}
				</ScrollView>

				<ScrollView
					keyboardShouldPersistTaps="handled"
					style={{ flex: 1 }}
					contentContainerStyle={{ flexGrow: 1, justifyContent: "space-evenly", paddingVertical: 6 }}
				>
					<View style={{ minHeight: 84, justifyContent: "center" }}>
						{d.rest ? (
							<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
								<View role="timer">
									<Big size={58}>{resting ? clock(left) : "Go"}</Big>
								</View>
								{resting ? (
									<Btn
										label="+30 s"
										hint="Add 30 seconds of rest"
										onPress={() => act((x, now) => a.extendRest(x, 30, now))}
										style={{ backgroundColor: "#ffffffd0" }}
									/>
								) : null}
							</View>
						) : (
							<Tx bold size={20}>{`Set ${set.idx + 1} of ${exercises.find((e) => e.ex === set.ex)?.sets.length}`}</Tx>
						)}
						{last ? (
							<Pressable
								role="button"
								onPress={() => setEditing(last.id)}
								style={{ minHeight: 40, justifyContent: "center" }}
							>
								<Tx>
									{`Last set: ${last.weight || "bodyweight"} × ${last.reps}.  `}
									<Tx bold style={{ textDecorationLine: "underline" }}>
										Fix
									</Tx>
								</Tx>
							</Pressable>
						) : null}
					</View>

					<View key={set.id} style={{ gap: 4 }}>
						<Num
							label="weight"
							unit={set.unit}
							big={72}
							value={set.weight}
							step={increment(set.unit)}
							tint={resting ? "#ffffffd0" : C.key}
							onChange={(weight) => act((x, now) => a.editSet(x, set.id, { weight }, now))}
						/>
						<Num
							label="reps"
							unit={set.amrap ? "reps or more" : "reps"}
							whole
							big={38}
							value={set.reps}
							step={1}
							tint={resting ? "#ffffffd0" : C.key}
							onChange={(reps) => act((x, now) => a.editSet(x, set.id, { reps }, now))}
						/>
						<Tx style={{ textAlign: "center" }}>{target}</Tx>
					</View>

					{barbell ? (
						<View style={{ gap: 4, marginHorizontal: -16 }}>
							<Bar weight={set.weight} settings={settings} />
							<Tx bold style={{ paddingHorizontal: 16 }}>
								{plateText(set.weight, settings, last && last.ex === set.ex ? last.weight : null)}
							</Tx>
						</View>
					) : null}
					{slot ? (
						<View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
							<Tx style={{ flex: 1 }}>{note ?? ""}</Tx>
							<Btn
								label="Swap lift"
								onPress={() => setSwapping(true)}
								style={{ backgroundColor: resting ? "#ffffffd0" : C.key }}
							/>
						</View>
					) : null}
				</ScrollView>

				<Btn go label={`Done: ${set.weight ? `${set.weight} × ` : ""}${set.reps}`} hint="Done" onPress={done} />
				<View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
					{canUndo ? (
						<Btn label="Undo" onPress={undo} style={[tile, resting && onYellow]} />
					) : (
						<Btn label="Home" onPress={onLeave} style={[tile, resting && onYellow]} />
					)}
					<Btn
						label="Skip set"
						onPress={() => actUndoable((x, now) => a.skipSet(x, set.id, now))}
						style={[tile, resting && onYellow]}
					/>
					<Btn
						label={after ? "Next lift" : "Finish"}
						hint={after ? `Skip the rest and go to ${after.name}` : "Skip the rest and finish"}
						onPress={() =>
							actUndoable((x, now) =>
								after
									? a.focusExercise(a.skipExercise(x, session.id, set.ex, now), session.id, after.ex, now)
									: a.skipRemaining(x, session.id, now),
							)
						}
						style={[tile, resting && onYellow]}
					/>
				</View>
			</View>
			{editing ? <EditSet id={editing} onClose={() => setEditing(null)} /> : null}
			{swapping && slot ? (
				<Swap
					options={slot.options.map((x) => x.name)}
					current={set.exercise}
					onClose={() => setSwapping(false)}
					onPick={(name) => {
						actUndoable((x, now) => a.swapExercise(x, session.id, set.ex, name, now));
						setSwapping(false);
					}}
				/>
			) : null}
		</View>
	);
}
const tile = { flex: 1, paddingHorizontal: 4 };
const onYellow = { backgroundColor: "#ffffffd0" };

function Swap({
	options,
	current,
	onPick,
	onClose,
}: {
	options: string[];
	current: string;
	onPick: (name: string) => void;
	onClose: () => void;
}) {
	const [own, setOwn] = useState("");
	return (
		<Sheet title="Swap for" onClose={onClose}>
			{options
				.filter((x) => x !== current)
				.map((x) => (
					<Btn key={x} label={x} onPress={() => onPick(x)} />
				))}
			<View style={{ flexDirection: "row", gap: 8 }}>
				<TextInput
					aria-label="Another exercise"
					placeholder="Something else"
					placeholderTextColor={C.soft}
					value={own}
					onChangeText={setOwn}
					maxLength={40}
					style={{
						flex: 1,
						minWidth: 0,
						minHeight: 52,
						borderRadius: 14,
						borderWidth: 1.5,
						borderColor: C.soft,
						paddingHorizontal: 14,
						fontFamily: F.body,
						fontSize: 16,
					}}
				/>
				<Btn label="Use" onPress={() => own.trim() && onPick(own.trim())} />
			</View>
		</Sheet>
	);
}

function Summary({ session, exercises, onLeave }: { session: Session; exercises: Exercise[]; onLeave: () => void }) {
	const d = useData();
	const inset = useSafeAreaInsets();
	const canUndo = useCanUndo();
	const day = d.cycles[session.cycleId]?.program.days[session.day];
	const all = exercises.flatMap((e) => e.sets);
	const count = all.filter((s) => s.status === "done").length;
	const mainDone = all.some((s) => s.kind === "main" && s.status === "done");
	const extras = day?.extras.filter((x) => !exercises.some((e) => e.slot === x.key)) ?? [];
	const finish = () => {
		act((x, now) => a.finishSession(x, session.id, now));
		clearUndo();
		onLeave();
	};
	return (
		<View
			style={{
				flex: 1,
				backgroundColor: C.paper,
				paddingTop: inset.top + 16,
				paddingBottom: inset.bottom + 10,
				paddingHorizontal: 16,
			}}
		>
			<ScrollView contentContainerStyle={{ gap: 20, paddingBottom: 20 }}>
				<View style={{ gap: 4 }}>
					<Big size={44}>{count ? `${count} ${count === 1 ? "set" : "sets"} done` : "Nothing logged"}</Big>
					<Tx>
						{!count
							? "Finishing now won't save this workout."
							: mainDone
								? "That's the work that counts. You can stop here."
								: `No ${day?.name.toLowerCase()} sets done, so this workout stays next.`}
					</Tx>
				</View>
				<SessionSets sessionId={session.id} />
				{count && extras.length ? (
					<View style={{ gap: 8 }}>
						<Tx bold size={20} heading>
							Got more in you?
						</Tx>
						{extras.map((x) => (
							<Btn
								key={x.key}
								label={`Add ${preferredExercise(d, x).toLowerCase()}`}
								onPress={() => actUndoable((y, now) => a.addExtra(y, session.id, x.key, now))}
							/>
						))}
					</View>
				) : null}
			</ScrollView>
			<Btn go label="Finish workout" onPress={finish} />
			{canUndo ? <Btn plain label="Undo" onPress={undo} style={{ marginTop: 6 }} /> : null}
		</View>
	);
}
