import { ArrowLeft, Play } from "lucide-react-native";
import { preferredExercise } from "../engine/suggestions";
import type { Plan } from "../plan";
import { useData } from "../store";
import { ChoiceRow } from "../ui/choices";
import { List } from "../ui/layout";
import { Panel } from "../ui/Panel";
import { Screen } from "../ui/Screen";

/** Change today's second lift and accessories. Your picks are kept if you go back. */
export function Exercises({ plan, onStart, onBack }: { plan: Plan; onStart: () => void; onBack: () => void }) {
	const d = useData();
	const { day, isLight, second, extras, startingLoad } = plan;
	const options = day.secondary.options.map((x) => x.name);
	const names = options.includes(second) ? options : [...options, second];
	return (
		<Screen
			title={`${day.name} day`}
			back={{ icon: ArrowLeft, label: "Back", onPress: onBack }}
			main={{ label: "Start workout", icon: Play, onPress: onStart }}
		>
			<Panel
				title="Second lift"
				note={`Pick one. ${isLight ? "Two easy sets" : "Four sets"}, with the weight worked out for you.`}
			>
				<List>
					{names.map((name) => (
						<ChoiceRow
							key={name}
							label={name}
							detail={startingLoad(day.secondary, name)}
							selected={name === second}
							onPress={() => plan.setSecond(name)}
						/>
					))}
				</List>
			</Panel>
			<Panel title="Accessories" note={`Optional. ${isLight ? "Two easy" : "Three"} sets each.`}>
				<List>
					{day.extras.map((x) => {
						const on = extras.includes(x.key);
						const name = preferredExercise(d, x);
						return (
							<ChoiceRow
								key={x.key}
								multiple
								label={name}
								detail={startingLoad(x, name)}
								selected={on}
								onPress={() => plan.setExtras(on ? extras.filter((k) => k !== x.key) : [...extras, x.key])}
							/>
						);
					})}
				</List>
			</Panel>
		</Screen>
	);
}
