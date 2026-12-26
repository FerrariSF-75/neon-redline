import { stages, chapters, drivers, boss, goal, type Stage } from "./career";
import { save, cars, backup, restore } from "./save";
import { events } from "./race";
import { districts } from "./roads";
export function CareerHub({
	phone,
	launch,
	open,
	garage,
	leave,
	refresh,
}: {
	phone: boolean;
	launch: (s: Stage) => void;
	open: (page: string) => void;
	garage: () => void;
	leave: () => void;
	refresh: () => void;
}) {
	const done = save.stage === stages.length,
		s = stages[Math.min(save.stage, stages.length - 1)],
		ch = chapters[s.chapter];
	function message(a: Stage) {
		const tier = save.duels[a.driver] || 0;
		return (
			<div className="dispatch" key={a.index}>
				<b>
					{a.driver < 0 ? "PIT CREW" : drivers[a.driver][0]}　/　
					{events[a.id].name}
				</b>
				<p>
					{tier
						? "I rebuilt my " +
							cars[1 + (a.driver % 5)] +
							". Ready for another run?"
						: a.message || drivers[a.driver][3]}
				</p>
				{a.driver >= 0 && (
					<small>
						{drivers[a.driver][2]} · {cars[1 + (a.driver % 5)]} · Tune{" "}
						{Math.min(4, tier)}
					</small>
				)}
				{phone && (
					<button type="button" onClick={() => launch(a)}>
						{a.index < save.stage ? "Rematch" : "Accept challenge"}
					</button>
				)}
			</div>
		);
	}
	return (
		<div className="careerHub">
			<small>Road to Redline　 /　{save.stage} of 18</small>
			<h2>{phone ? "Phone" : done ? "City champion" : ch.title}</h2>
			<div className="chapters">
				{chapters.map((c, i) => (
					<i
						key={c.title}
						className={
							done || i < s.chapter
								? "cleared"
								: i === s.chapter
									? "active"
									: ""
						}
					>
						{i + 1}
					</i>
				))}
			</div>
			{phone ? (
				<>
					<button type="button" onClick={() => open("career")}>
						Back to career
					</button>
					{!done && message(s)}
					{stages
						.slice(0, save.stage)
						.reverse()
						.filter((a) => a.driver >= 0)
						.map(message)}
				</>
			) : (
				<>
					<div className="details">
						<b>{districts[ch.district]}</b>　 /　{Math.floor(save.integrity)}{" "}
						HP　/　<em>Heat {save.wanted}/5</em>
					</div>
					{!done ? (
						<>
							<h3>
								{events[s.id].name}　
								<span>
									{s.night ? "Night" : "Day"} · {events[s.id].kind}
								</span>
							</h3>
							<p>{goal(s)}</p>
							{message(s)}
							<button type="button" onClick={() => launch(s)}>
								{boss(s) ? "Challenge " + drivers[s.driver][0] : "Start event"}
							</button>
						</>
					) : (
						<p>
							You own every district. Your ice livery is equipped. Check your
							phone for rematches.
						</p>
					)}
					<div className="hubActions">
						<button type="button" onClick={garage}>
							Garage
						</button>
						<button type="button" onClick={() => open("phone")}>
							Phone · {save.duels.filter(Boolean).length} rivals
						</button>
					</div>
					<p>
						{ch.reward < 0
							? "Championship prize · Ice livery"
							: "District prize · " + cars[ch.reward]}
					</p>
					<button type="button" onClick={leave}>
						Main menu
					</button>
					<div className="hubActions">
						<button type="button" onClick={backup}>
							Export
						</button>
						<button type="button" onClick={() => restore(refresh)}>
							Import
						</button>
					</div>
				</>
			)}
		</div>
	);
}
