import { ArrowLeft, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { deleteSession } from "../engine/actions";
import { isTest, maxFrom, setsOf, topSet } from "../engine/query";
import type { Data, Session, Walk } from "../engine/types";
import { clock, deleteWalk, distance, walkMs } from "../engine/walk";
import { act, clearUndo, useData } from "../store";
import { Confirm, Expander, Fill, Row, Screen, T, WideButton } from "../ui/core";
import { HeatStrip, SessionLog } from "../ui/log";
import { WalkLog } from "../ui/walk";

const describe = (d: Data, s: Session) => {
	const program = d.cycles[s.cycleId]?.program;
	const done = setsOf(d, s.id).filter((x) => x.status === "done");
	const best = done
		.filter((x) => x.kind === "main")
		.reduce<(typeof done)[number] | null>((m, x) => (!m || x.weight >= m.weight ? x : m), null);
	const main = setsOf(d, s.id).filter((x) => x.kind === "main");
	const cycle = d.cycles[s.cycleId];
	const lift = program?.days[s.day]?.lift;
	const top = isTest(cycle, s.round) && cycle && lift ? topSet(d, cycle, lift) : null;
	const max = top && maxFrom(top);
	const plan = program?.rounds[s.round]?.sets;
	return {
		pcts: main.map((x) =>
			x.status !== "done" ? null : max ? Math.min(1, x.weight / max) : (plan?.[x.idx]?.pct ?? null),
		),
		title: program?.days[s.day]?.name ?? "Workout",
		detail: `${isTest(cycle, s.round) ? "Finding your max" : `Round ${s.round + 1}`}, ${best ? `best ${best.weight} ${best.unit} × ${best.reps}, ` : ""}${done.length} ${done.length === 1 ? "set" : "sets"}`,
		date: day(s.endedAt ?? s.startedAt),
	};
};
const day = (at: number) =>
	new Date(at).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

function WalkEntry({ walk, open, onPress }: { walk: Walk; open: boolean; onPress: () => void }) {
	return (
		<Expander
			open={open}
			onPress={onPress}
			head={
				<Fill>
					<Row>
						<T as="strong">Walk</T>
						<T as="small" soft>
							{day(walk.startedAt)}
						</T>
					</Row>
					<T as="small" soft lines={1}>
						{`${distance(walk)} ${walk.unit} in ${clock(walkMs(walk, 0))}`}
					</T>
				</Fill>
			}
		>
			<WalkLog walk={walk} />
			<Confirm
				icon={Trash2}
				label="Delete walk"
				sure="Tap again to delete it for good"
				onPress={() => act((x) => deleteWalk(x, walk.id))}
			/>
		</Expander>
	);
}

export function History({ onBack }: { onBack: () => void }) {
	const d = useData();
	const [open, setOpen] = useState<string | null>(null);
	const [limit, setLimit] = useState(30);
	const past = [
		...Object.values(d.sessions).filter((s) => s.endedAt !== null && !s.passed),
		...Object.values(d.walks).filter((w) => w.endedAt !== null),
	].sort((x, y) => y.startedAt - x.startedAt);
	return (
		<Screen title="History" back={{ icon: ArrowLeft, label: "Back", onPress: onBack }}>
			{past.length ? null : <T>Finished workouts and walks show up here. Tap any set to fix it.</T>}
			{past.slice(0, limit).map((s) => {
				if ("route" in s)
					return (
						<WalkEntry key={s.id} walk={s} open={open === s.id} onPress={() => setOpen(open === s.id ? null : s.id)} />
					);
				const { title, detail, date, pcts } = describe(d, s);
				const isOpen = open === s.id;
				return (
					<Expander
						key={s.id}
						open={isOpen}
						onPress={() => setOpen(isOpen ? null : s.id)}
						head={
							<Row gap="m">
								<HeatStrip pcts={pcts} />
								<Fill>
									<Row>
										<T as="strong">{title}</T>
										<T as="small" soft>
											{date}
										</T>
									</Row>
									<T as="small" soft lines={1}>
										{detail}
									</T>
								</Fill>
							</Row>
						}
					>
						<SessionLog sessionId={s.id} />
						<Confirm
							icon={Trash2}
							label="Delete workout"
							sure="Tap again to delete it for good"
							onPress={() => {
								act((x) => deleteSession(x, s.id));
								clearUndo();
							}}
						/>
					</Expander>
				);
			})}
			{past.length > limit ? <WideButton label="Show older workouts" onPress={() => setLimit(limit + 30)} /> : null}
		</Screen>
	);
}
