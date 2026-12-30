import { useMemo } from "react";
import type { Walk } from "../engine/types";
import { clock, distance, routeLines, splitTimes, walkMs, walkPace } from "../engine/walk";
import { Fill, List, Row, Stack } from "./layout";
import { Panel, Stats } from "./Panel";
import { RouteMap } from "./RouteMap";
import { Text } from "./Text";

/** One walk: the map, the numbers, and each full mile or kilometer. `now` is only needed while it's going. */
export function WalkLog({ walk, now = 0, big }: { walk: Walk; now?: number; big?: boolean }) {
	const lines = useMemo(() => routeLines(walk.route), [walk.route]);
	const pace = walkPace(walk);
	const time = walkMs(walk, now);
	const splits = splitTimes(walk);
	const name = walk.unit === "mi" ? "Mile" : "Kilometer";
	const items = [
		{ label: "Time", value: clock(time) },
		{
			label: big ? `Pace per ${name.toLowerCase()}` : `Per ${name === "Mile" ? "mile" : "km"}`,
			value: pace ? clock(pace) : "–",
		},
	];
	return (
		<Stack gap="m">
			{big ? (
				<Stack gap="xs">
					<Text variant="hero">{distance(walk)}</Text>
					<Text soft>{walk.unit === "mi" ? "miles" : "kilometers"}</Text>
				</Stack>
			) : null}
			<Stats
				items={big ? items : [{ label: name === "Mile" ? "Miles" : "Kilometers", value: distance(walk) }, ...items]}
			/>
			<RouteMap lines={lines} live={walk.endedAt === null} />
			{splits.length ? (
				<Panel title="Splits">
					<List>
						{splits.map((ms, i) => (
							<Row key={i}>
								<Fill>
									<Text>{`${name} ${i + 1}`}</Text>
								</Fill>
								<Text variant="strong">{clock(ms)}</Text>
							</Row>
						))}
					</List>
				</Panel>
			) : null}
		</Stack>
	);
}
