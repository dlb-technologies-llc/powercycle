import { useState } from "react";
import { View } from "react-native";
import { startCycle } from "../engine/actions";
import { convert, estimateMax, increment, roundTo } from "../engine/maths";
import { lastCycle, suggestMaxes } from "../engine/query";
import { LIFTS, type Lift, type Maxes, type Unit } from "../engine/types";
import { prime } from "../programs/prime";
import { act, clearUndo, getData } from "../store";
import { Btn, C, Num, Tx } from "../ui/kit";
import { Page } from "../ui/Page";

const NAME: Record<Lift, string> = {
	squat: "Squat",
	bench: "Bench press",
	deadlift: "Deadlift",
	press: "Overhead press",
};
const START: Record<Unit, Maxes> = {
	lb: { squat: 225, bench: 155, deadlift: 275, press: 95 },
	kg: { squat: 100, bench: 70, deadlift: 125, press: 42.5 },
};
type Entry = { weight: number; reps: number };

export function Setup({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
	const [d] = useState(getData);
	const [prev] = useState(() => lastCycle(d));
	const [found] = useState(() => (prev ? suggestMaxes(d, prev) : null));
	const [unit, setUnit] = useState<Unit>(prev?.unit ?? d.settings.unit);
	const initial = (u: Unit): Record<Lift, Entry> => {
		const one = (l: Lift): Entry => ({
			weight: found && prev ? convert(found[l].suggested, prev.unit, u) : START[u][l],
			reps: 1,
		});
		return { squat: one("squat"), bench: one("bench"), deadlift: one("deadlift"), press: one("press") };
	};
	const [entry, setEntry] = useState(() => initial(unit));
	const max = (l: Lift) => roundTo(estimateMax(entry[l].weight, entry[l].reps), increment(unit));
	const change = (l: Lift, e: Partial<Entry>) => setEntry((x) => ({ ...x, [l]: { ...x[l], ...e } }));
	const pick = (u: Unit) => {
		if (u === unit) return;
		setUnit(u);
		setEntry(initial(u));
	};
	const why = (l: Lift) => {
		const f = found?.[l];
		if (!f || !prev) return null;
		if (!f.from) return `No rep-out sets last cycle, so this stays at ${f.current} ${prev.unit}.`;
		const set = `${f.from.weight} × ${f.from.reps}`;
		return f.suggested > f.current
			? `Up from ${f.current}, thanks to ${set}.`
			: f.suggested < f.current
				? `Down from ${f.current}. Your best was ${set}.`
				: `Holding at ${f.current}. Your best was ${set}.`;
	};
	const ready = LIFTS.every((l) => max(l) > 0);
	const start = () => {
		if (!ready) return;
		if (
			act((x, now) =>
				startCycle(
					x,
					prime,
					unit,
					{ squat: max("squat"), bench: max("bench"), deadlift: max("deadlift"), press: max("press") },
					now,
				),
			)
		) {
			clearUndo();
			onDone();
		}
	};
	return (
		<Page
			title={prev ? "New maxes" : "What can you lift?"}
			onBack={onBack}
			footer={<Btn go label={ready ? "Start cycle" : "Enter all four lifts"} onPress={start} />}
		>
			<Tx>
				{prev
					? "Based on last cycle. Change anything that looks wrong."
					: "Enter a recent hard set for each lift, and we'll work out your max. If you've had time off, go lighter. It adjusts after each cycle."}
			</Tx>
			<View style={{ flexDirection: "row", gap: 8 }}>
				<Btn style={{ flex: 1 }} label="Pounds" on={unit === "lb"} onPress={() => pick("lb")} />
				<Btn style={{ flex: 1 }} label="Kilos" on={unit === "kg"} onPress={() => pick("kg")} />
			</View>
			{LIFTS.map((l) => (
				<View key={l} style={{ gap: 6, borderTopWidth: 1, borderColor: C.line, paddingTop: 14 }}>
					<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
						<Tx bold size={20} heading>
							{NAME[l]}
						</Tx>
						<Tx bold>{`Max ${max(l)} ${unit}`}</Tx>
					</View>
					{why(l) ? <Tx soft>{why(l)}</Tx> : null}
					<Num
						label={`${NAME[l]} weight`}
						unit={unit}
						value={entry[l].weight}
						step={increment(unit)}
						min={0}
						onChange={(weight) => change(l, { weight })}
					/>
					<Num
						label={`${NAME[l]} reps`}
						unit={entry[l].reps === 1 ? "rep" : "reps"}
						whole
						value={entry[l].reps}
						step={1}
						min={1}
						onChange={(reps) => change(l, { reps })}
					/>
				</View>
			))}
		</Page>
	);
}
