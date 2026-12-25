import { useState } from "react";
import { Pressable, View } from "react-native";
import { deleteSession } from "../engine/actions";
import { setsOf } from "../engine/query";
import type { Data, Session } from "../engine/types";
import { act, clearUndo, useData } from "../store";
import { C, Confirm, Tx } from "../ui/kit";
import { Page } from "../ui/Page";
import { SessionSets } from "../ui/SessionSets";

const describe = (d: Data, s: Session) => {
	const program = d.cycles[s.cycleId]?.program;
	const done = setsOf(d, s.id).filter((x) => x.status === "done");
	const best = done
		.filter((x) => x.kind === "main")
		.reduce<(typeof done)[number] | null>((m, x) => (!m || x.weight >= m.weight ? x : m), null);
	return {
		title: program?.days[s.day]?.name ?? "Workout",
		detail: `${program?.rounds[s.round]?.name ?? ""}, ${best ? `best ${best.weight} ${best.unit} × ${best.reps}, ` : ""}${done.length} ${done.length === 1 ? "set" : "sets"}`,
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
		<Page title="History" onBack={onBack}>
			{past.length ? null : <Tx>Finished workouts show up here. Tap any set to fix it.</Tx>}
			{past.slice(0, limit).map((s) => {
				const { title, detail, date } = describe(d, s);
				return (
					<View key={s.id} style={{ borderTopWidth: 1, borderColor: C.line, paddingTop: 10, gap: 12 }}>
						<Pressable
							role="button"
							aria-expanded={open === s.id}
							onPress={() => setOpen(open === s.id ? null : s.id)}
							style={{ minHeight: 48 }}
						>
							<View style={{ flexDirection: "row", justifyContent: "space-between" }}>
								<Tx bold size={18}>
									{title}
								</Tx>
								<Tx>{date}</Tx>
							</View>
							<Tx soft>{detail}</Tx>
						</Pressable>
						{open === s.id ? (
							<>
								<SessionSets sessionId={s.id} />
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
					</View>
				);
			})}
			{past.length > limit ? (
				<Pressable
					role="button"
					onPress={() => setLimit(limit + 30)}
					style={{ minHeight: 48, justifyContent: "center" }}
				>
					<Tx bold>Show older workouts</Tx>
				</Pressable>
			) : null}
		</Page>
	);
}
