import { useState } from "react";
import { startCycle } from "../engine/actions";
import { convert, estimateMax, increment, roundTo } from "../engine/maths";
import { lastCycle, suggestMaxes } from "../engine/query";
import { LIFTS, type Lift, type Maxes, type Unit } from "../engine/types";
import { prime } from "../programs/prime";
import { act, clearUndo, getData } from "../store";
import { Button, NumberRow, Row, Screen, Section, T } from "../ui/core";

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
		if (!f.from) return `No all-out sets last cycle, so this stays at ${f.current} ${prev.unit}.`;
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
		<Screen
			title={prev ? "New maxes" : "What can you lift?"}
			main={{ label: ready ? "Start cycle" : "Enter all four lifts", onPress: start }}
			others={onBack ? [{ label: "Back", onPress: onBack }] : []}
		>
			<T>
				{prev
					? "Worked out from last cycle's hardest sets. Change anything that looks wrong."
					: "Enter a recent hard set for each lift and we'll estimate your max. If you've had time off, go lighter. It adjusts after each cycle."}
			</T>
			<Row>
				<Button label="Pounds" kind={unit === "lb" ? "selected" : "control"} onPress={() => pick("lb")} />
				<Button label="Kilos" kind={unit === "kg" ? "selected" : "control"} onPress={() => pick("kg")} />
			</Row>
			{LIFTS.map((l) => (
				<Section key={l} title={`${NAME[l]}, ${max(l)} ${unit} max`} note={why(l) ?? undefined}>
					<NumberRow
						title="Weight"
						label={`${NAME[l]} weight`}
						unit={unit}
						value={entry[l].weight}
						step={increment(unit)}
						onChange={(weight) => change(l, { weight })}
					/>
					<NumberRow
						title="Reps"
						label={`${NAME[l]} reps`}
						whole
						value={entry[l].reps}
						step={1}
						min={1}
						onChange={(reps) => change(l, { reps })}
					/>
				</Section>
			))}
		</Screen>
	);
}
