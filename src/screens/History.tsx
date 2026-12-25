import { useState } from "react";
import { deleteSession } from "../engine/actions";
import { setsOf } from "../engine/query";
import type { Data, Session } from "../engine/types";
import { act, clearUndo, useData } from "../store";
import { Confirm, Fill, Row, Screen, Stack, T, TextLink } from "../ui/core";
import { HeatStrip, SessionLog } from "../ui/log";

const describe = (d: Data, s: Session) => {
	const program = d.cycles[s.cycleId]?.program;
	const done = setsOf(d, s.id).filter((x) => x.status === "done");
	const best = done
		.filter((x) => x.kind === "main")
		.reduce<(typeof done)[number] | null>((m, x) => (!m || x.weight >= m.weight ? x : m), null);
	const main = setsOf(d, s.id).filter((x) => x.kind === "main");
	const plan = program?.rounds[s.round]?.sets;
	return {
		pcts: main.map((x) => (x.status === "done" ? (plan?.[x.idx]?.pct ?? null) : null)),
		title: program?.days[s.day]?.name ?? "Workout",
		detail: `Round ${s.round + 1}, ${best ? `best ${best.weight} ${best.unit} × ${best.reps}, ` : ""}${done.length} ${done.length === 1 ? "set" : "sets"}`,
		date: new Date(s.endedAt ?? s.startedAt).toLocaleDateString(undefined, {
			weekday: "short",
			month: "short",
			day: "numeric",
		}),
	};
};

export function History({ onBack }: { onBack: () => void }) {
	const d = useData();
	const [open, setOpen] = useState<string | null>(null);
	const [limit, setLimit] = useState(30);
	const past = Object.values(d.sessions)
		.filter((s) => s.endedAt !== null && !s.passed)
		.sort((x, y) => y.startedAt - x.startedAt);
	return (
		<Screen title="History" others={[{ label: "Back", onPress: onBack }]}>
			{past.length ? null : <T>Finished workouts show up here. Tap any set to fix it.</T>}
			{past.slice(0, limit).map((s) => {
				const { title, detail, date, pcts } = describe(d, s);
				const isOpen = open === s.id;
				return (
					<Stack key={s.id} gap="m">
						<TextLink expanded={isOpen} onPress={() => setOpen(isOpen ? null : s.id)}>
							<Row gap="m">
								<HeatStrip pcts={pcts} />
								<Fill>
									<Row>
										<T as="heading">{title}</T>
										<T as="small" soft>
											{date}
										</T>
									</Row>
									<T as="small" soft>
										{detail}
									</T>
								</Fill>
							</Row>
						</TextLink>
						{isOpen ? (
							<>
								<SessionLog sessionId={s.id} />
								<Confirm
									label="Delete workout"
									sure="Tap again to delete it for good"
									onPress={() => {
										act((x) => deleteSession(x, s.id));
										clearUndo();
									}}
								/>
							</>
						) : null}
					</Stack>
				);
			})}
			{past.length > limit ? (
				<TextLink onPress={() => setLimit(limit + 30)}>
					<T as="strong">Show older workouts</T>
				</TextLink>
			) : null}
		</Screen>
	);
}
