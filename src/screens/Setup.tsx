import { ArrowLeft } from "lucide-react-native";
import { useState } from "react";
import { lastCycle } from "../engine/cycle";
import { suggestMaxes } from "../engine/maxes";
import { sampleData } from "../engine/sample";
import { startCycle } from "../engine/start-finish";
import { LIFTS, type Lift, type Maxes, type Unit } from "../engine/types";
import { convertWeight, weightStep } from "../engine/weights";
import { findMaxes, prime } from "../programs/prime";
import { act, clearUndo, getData, switchProfile, useProfile } from "../store";
import { Button, WideButton } from "../ui/Button";
import { NumberRow } from "../ui/inputs";
import { List, Row } from "../ui/layout";
import { Panel } from "../ui/Panel";
import { Screen } from "../ui/Screen";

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

export function Setup({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
	const [d] = useState(getData);
	const profile = useProfile();
	const [prev] = useState(() => lastCycle(d));
	const [found] = useState(() => (prev ? suggestMaxes(d, prev) : null));
	const tested = !!prev?.program.rounds.some((r) => r.test);
	const [unit, setUnit] = useState<Unit>(prev?.unit ?? d.settings.unit);
	const initial = (u: Unit): Maxes => {
		const one = (l: Lift) => (found && prev ? convertWeight(found[l].suggested, prev.unit, u) : START[u][l]);
		return { squat: one("squat"), bench: one("bench"), deadlift: one("deadlift"), press: one("press") };
	};
	const [maxes, setMaxes] = useState(() => initial(unit));
	const pick = (u: Unit) => {
		if (u === unit) return;
		setUnit(u);
		setMaxes(initial(u));
	};
	const why = (l: Lift) => {
		const f = found?.[l];
		if (!f || !prev) return null;
		if (tested)
			return f.from
				? `From ${f.from.weight}\u00a0×\u00a0${f.from.reps}${f.from.rpe ? ` at RPE\u00a0${f.from.rpe}` : ""}.`
				: "Not tested, so this is still a guess.";
		if (!f.from) return `No all-out sets last cycle, so it stays at ${f.current} ${prev.unit}.`;
		const set = `${f.from.weight}\u00a0×\u00a0${f.from.reps}`;
		return f.suggested > f.current
			? `Up from ${f.current}, thanks to ${set}.`
			: f.suggested < f.current
				? `Down from ${f.current}. Your best was ${set}.`
				: `Holding at ${f.current}. Your best was ${set}.`;
	};
	const ready = LIFTS.every((l) => maxes[l] > 0);
	const start = () => {
		if (ready && act((x, now) => startCycle(x, prime, unit, maxes, now))) {
			clearUndo();
			onDone();
		}
	};
	const find = () => {
		if (ready && act((x, now) => startCycle(x, findMaxes, unit, maxes, now))) {
			clearUndo();
			onDone();
		}
	};
	const sample = () => {
		if (profile === "mine") switchProfile("test");
		else if (act((_, now) => sampleData(now))) onDone();
	};
	return (
		<Screen
			title={tested ? "Your maxes" : prev ? "Your new maxes" : "Your one-rep maxes"}
			note={
				tested
					? "Worked out from your top sets. Change any that look wrong."
					: prev
						? "Worked out from last cycle. Change any that look wrong."
						: "Four numbers, and your whole cycle is worked out from them."
			}
			main={{ label: ready ? "Build my cycle" : "Enter all four lifts", onPress: start }}
			back={{ icon: ArrowLeft, label: "Back", onPress: onBack }}
			others={prev ? [] : [{ label: "Look around with sample data", onPress: sample }]}
		>
			<Row>
				<Button label="Pounds" variant={unit === "lb" ? "selected" : "control"} onPress={() => pick("lb")} />
				<Button label="Kilos" variant={unit === "kg" ? "selected" : "control"} onPress={() => pick("kg")} />
			</Row>
			<Panel>
				<List>
					{LIFTS.map((l) => (
						<NumberRow
							key={l}
							title={NAME[l]}
							note={why(l) ?? undefined}
							label={`${NAME[l]} max`}
							value={maxes[l]}
							step={weightStep(unit)}
							onChange={(max) => setMaxes((x) => ({ ...x, [l]: max }))}
						/>
					))}
				</List>
			</Panel>
			{tested ? null : (
				<Panel
					title="Not sure of your maxes?"
					note="Spend the first week finding them. You work up to one hard set on each lift, and the cycle is built from those. The numbers above only set your first, light set."
				>
					<WideButton label="Find my maxes first" onPress={find} />
				</Panel>
			)}
		</Screen>
	);
}
