import { ArrowLeft, Pause, Play, Square } from "lucide-react-native";
import { useEffect, useState } from "react";
import { finishWalk, pauseWalk, reopenWalk, resumeWalk } from "../engine/walk";
import { act, useData } from "../store";
import { Notice } from "../ui/messages";
import { Screen } from "../ui/Screen";
import { WalkLog } from "../ui/WalkLog";

/** A walk under way, then its result. Finish by accident and you can carry on. */
export function Walk({ id, onLeave }: { id: string; onLeave: () => void }) {
	const walk = useData().walks[id];
	const [now, setNow] = useState(Date.now);
	const going = !!walk && walk.endedAt === null && walk.pausedAt === null;
	useEffect(() => {
		if (!going) return;
		const t = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(t);
	}, [going]);
	const back = { icon: ArrowLeft, label: "Back", onPress: onLeave };
	if (!walk)
		return (
			<Screen title="Walk" back={back} main={{ label: "Done", onPress: onLeave }}>
				<Notice>You didn't go far enough to measure, so this walk wasn't saved.</Notice>
			</Screen>
		);
	const paused = walk.pausedAt !== null;
	const step = (action: typeof pauseWalk) => () => {
		setNow(Date.now());
		act(action);
	};
	return (
		<Screen
			title={walk.endedAt !== null ? "Walk done" : paused ? "Walk paused" : "Walk"}
			back={back}
			main={
				walk.endedAt !== null
					? { label: "Done", onPress: onLeave }
					: { label: "Finish walk", icon: Square, onPress: step(finishWalk) }
			}
			others={[
				walk.endedAt !== null
					? { label: "Keep walking", icon: Play, onPress: step((d, now) => reopenWalk(d, id, now)) }
					: paused
						? { label: "Resume", icon: Play, onPress: step(resumeWalk) }
						: { label: "Pause", icon: Pause, onPress: step(pauseWalk) },
			]}
		>
			{going && !walk.last ? (
				<Notice>Finding where you are. This can take a minute, and works best outside.</Notice>
			) : null}
			<WalkLog walk={walk} now={Math.max(now, walk.startedAt)} big />
		</Screen>
	);
}
