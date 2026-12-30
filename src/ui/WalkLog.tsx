import { useMemo } from "react";
import { routeLines } from "../engine/route";
import type { Walk } from "../engine/types";
import { formatDistance, formatDuration, splitTimes, walkMs, walkPace } from "../engine/walk-stats";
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
		{ label: "Time", value: formatDuration(time) },
		{
			label: big ? `Pace per ${name.toLowerCase()}` : `Per ${name === "Mile" ? "mile" : "km"}`,
			value: pace ? formatDuration(pace) : "–",
		},
	];
	return (
		<Stack gap="m">
			{big ? (
				<Stack gap="xs">
					<Text variant="hero">{formatDistance(walk)}</Text>
					<Text soft>{walk.unit === "mi" ? "miles" : "kilometers"}</Text>
				</Stack>
			) : null}
			<Stats
				unboxed={!big}
				items={
					big ? items : [{ label: name === "Mile" ? "Miles" : "Kilometers", value: formatDistance(walk) }, ...items]
				}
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
								<Text variant="strong">{formatDuration(ms)}</Text>
							</Row>
						))}
					</List>
				</Panel>
			) : null}
		</Stack>
	);
}
