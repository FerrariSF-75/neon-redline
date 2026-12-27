import { useState } from "react";
import type { Driver } from "./drive";
import {
	activities,
	clearColor,
	coursePath,
	gates,
	sweepLine,
	type Arena,
} from "./arena";

function Diagram({
	arena,
	p,
	select,
	choice,
}: {
	arena: Arena;
	p?: Driver;
	select?: (i: number) => void;
	choice?: number;
}) {
	const full = !!select;
	const color = (i: number) =>
		arena.done.has(i) ? clearColor : activities[i].color;
	return (
		<svg
			className="arena-diagram"
			viewBox="-240 -240 480 480"
			role={full ? "group" : "img"}
			aria-label="Drift arena, north up"
		>
			<defs>
				<pattern
					id="arena-grid"
					width="44"
					height="44"
					patternUnits="userSpaceOnUse"
				>
					<path d="M44 0H0V44" stroke="#254357" fill="none" strokeWidth="1.2" />
				</pattern>
			</defs>
			<rect
				x="-217"
				y="-217"
				width="434"
				height="434"
				fill="url(#arena-grid)"
				stroke="#698ba5"
				strokeWidth="2"
				rx="12"
			/>
			<path
				d={coursePath}
				fill="none"
				stroke="#516c83"
				strokeWidth="22"
				strokeLinejoin="round"
			/>
			<path
				d={coursePath}
				fill="none"
				stroke="#abc7d8"
				strokeWidth="1.8"
				strokeDasharray="6 5"
			/>
			<polyline
				points={sweepLine.map((v) => v.join(",")).join(" ")}
				fill="none"
				stroke={color(4)}
				strokeWidth="32"
				opacity=".46"
			/>
			<polyline
				points={gates.map((v) => v.join(",")).join(" ")}
				fill="none"
				stroke={color(2)}
				strokeWidth="4"
				strokeDasharray="8 5"
			/>
			{gates.map(([x, z], i) => (
				<g key={z}>
					<circle
						cx={x}
						cy={z}
						r={12}
						fill="#0b1828"
						stroke={i < arena.gate ? clearColor : color(2)}
						strokeWidth="4"
					/>
					{full && (
						<text x={x} y={z + 5} fill="white" fontSize="14">
							{i + 1}
						</text>
					)}
				</g>
			))}
			{activities.map((a, i) => (
				<g key={a.letter}>
					{i < 2 ? (
						<>
							<circle
								cx={a.x}
								cy={a.z}
								r={a.r}
								fill="none"
								stroke={color(i)}
								strokeWidth="22"
								opacity=".37"
							/>
							{[a.r - 11, a.r + 11].map((r) => (
								<circle
									key={r}
									cx={a.x}
									cy={a.z}
									r={r}
									fill="none"
									stroke={color(i)}
									strokeWidth="2.8"
								/>
							))}
						</>
					) : (
						i !== 2 &&
						i !== 4 && (
							<circle
								cx={a.x}
								cy={a.z}
								r={a.r}
								fill={color(i)}
								fillOpacity=".19"
								stroke={color(i)}
								strokeWidth="4"
							/>
						)
					)}
				</g>
			))}
			<path
				id="arena-guide"
				stroke="#fff"
				strokeWidth="3.5"
				strokeDasharray="7 7"
				fill="none"
			/>
			{activities.map((a, i) => (
				<g
					key={a.letter}
					transform={`translate(${a.x} ${i === 2 ? 124 : a.z})`}
					style={{ cursor: full ? "pointer" : "default" }}
				>
					<circle
						r={full ? 16 : 21}
						fill={color(i)}
						stroke="#061019"
						strokeWidth="4"
					/>
					<circle
						id={"focus-" + i}
						r={full ? 19 : 25}
						stroke="white"
						strokeWidth="3"
						fill="none"
						opacity={choice === i ? 1 : 0}
					/>
					<text fill="#081322" y={full ? 6 : 10} fontSize={full ? 19 : 30}>
						{arena.done.has(i) ? "✓" : a.letter}
					</text>
					{full && (
						<text
							fill="white"
							y={34}
							fontSize="12"
							stroke="#091624"
							strokeWidth="4"
							paintOrder="stroke"
						>
							{a.name}
						</text>
					)}
					{select && (
						<foreignObject x="-29" y="-21" width="58" height="60">
							<button
								className="lab-hit"
								type="button"
								aria-label={"Select " + a.name}
								onClick={() => select(i)}
							/>
						</foreignObject>
					)}
				</g>
			))}
			<g
				id="arena-driver"
				pointerEvents="none"
				transform={
					p
						? `translate(${p.x} ${p.z}) rotate(${(p.a * 180) / Math.PI})`
						: undefined
				}
			>
				<path
					d="M0 -19L-13 13L0 8L13 13Z"
					fill="white"
					stroke="#05101e"
					strokeWidth="4"
				/>
			</g>
		</svg>
	);
}

export function ArenaHud({ arena, open }: { arena: Arena; open: () => void }) {
	return (
		<>
			<button type="button" id="lab-radar" onClick={open}>
				<Diagram arena={arena} />
				<span>M　 Arena map</span>
			</button>
			<div id="lab-status" />
			<div className="beacons">
				{activities.map((a, i) => (
					<div
						key={a.letter}
						id={"beacon-" + i}
						style={{ color: arena.done.has(i) ? clearColor : a.color }}
						hidden
					>
						<i>{arena.done.has(i) ? "✓" : a.letter}</i>
						<div>
							{a.name}
							<small />
						</div>
					</div>
				))}
			</div>
		</>
	);
}

export function ArenaMap({
	arena,
	p,
	close,
	stage,
	attack,
	best,
}: {
	arena: Arena;
	p: Driver;
	close: () => void;
	stage: (i: number) => void;
	attack: () => void;
	best: number;
}) {
	const [selected, set] = useState(
		arena.pinned >= 0 ? arena.pinned : Math.max(0, arena.target(p)),
	);
	return (
		<div className="lab-map">
			<div className="atlas-top">
				<div className="atlas-title">
					<i>{"//"}</i>
					<h1>Drift lab</h1>
					<span>Arena map</span>
				</div>
				<button type="button" onClick={close}>
					Close map　 M
				</button>
			</div>
			<div className="lab-list">
				<div className="lab-count">{arena.done.size} / 6 areas clear</div>
				{activities.map((a, i) => (
					<button
						type="button"
						key={a.letter}
						aria-pressed={selected === i}
						onClick={() => set(i)}
					>
						<i style={{ color: arena.done.has(i) ? clearColor : a.color }}>
							{a.letter}
						</i>
						<div>
							{a.name}
							<small>{a.goal}</small>
						</div>
						<b>{arena.done.has(i) ? "Clear" : "+" + a.bonus}</b>
					</button>
				))}
				<div className="lab-actions">
					<button
						type="button"
						onClick={() => {
							arena.pin(selected);
							close();
						}}
					>
						Track area
					</button>
					<button
						type="button"
						onClick={() => stage(selected)}
						disabled={!!arena.remaining}
					>
						Start here
					</button>
				</div>
				{arena.remaining ? (
					<p>Score attack paused · {arena.remaining.toFixed(1)} s left</p>
				) : (
					<>
						<button type="button" className="attack" onClick={attack}>
							60 s score attack　 T
						</button>
						<small>Personal best　{best.toLocaleString()} pts</small>
					</>
				)}
			</div>
			<div className="lab-chart">
				<Diagram arena={arena} p={p} select={set} choice={selected} />
				<span>↑ N</span>
			</div>
		</div>
	);
}
