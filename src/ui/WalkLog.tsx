import { useMemo } from "react";
import type { Walk } from "../engine/types";
import { clock, distance, routeLines, splitTimes, walkMs, walkPace } from "../engine/walk";
import { Fill, List, Row, Stack } from "./layout";
import { Panel, Stats } from "./Panel";
import { RouteMap } from "./RouteMap";
import { T } from "./Text";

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
					<T as="hero">{distance(walk)}</T>
					<T soft>{walk.unit === "mi" ? "miles" : "kilometers"}</T>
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
									<T>{`${name} ${i + 1}`}</T>
								</Fill>
								<T as="strong">{clock(ms)}</T>
							</Row>
						))}
					</List>
				</Panel>
			) : null}
		</Stack>
	);
}
