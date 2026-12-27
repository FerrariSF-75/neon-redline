import { useLayoutEffect, useRef } from "react";
import { fitAtlas, panAtlas, selectMap, zoomAtlas } from "./map";
import type { Race } from "./race";

export function AtlasChart({
	race,
	onSelect,
}: {
	race: Race | null;
	onSelect: () => void;
}) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const drag = useRef<{
		id: number;
		startX: number;
		startY: number;
		x: number;
		y: number;
		moved: boolean;
	} | null>(null);
	useLayoutEffect(() => {
		const canvas = canvasRef.current!;
		const observer = new ResizeObserver(() =>
			fitAtlas(canvas, race?.hunt ? race.line : undefined),
		);
		observer.observe(canvas);
		const wheel = (e: WheelEvent) => {
			e.preventDefault();
			zoomAtlas(
				canvas,
				Math.exp(-Math.max(-200, Math.min(200, e.deltaY)) * 0.0025),
				e.clientX,
				e.clientY,
			);
		};
		canvas.addEventListener("wheel", wheel, { passive: false });
		return () => {
			observer.disconnect();
			canvas.removeEventListener("wheel", wheel);
		};
	}, [race]);
	return (
		<div className="atlas-chart">
			<canvas
				id="map"
				className="map"
				ref={canvasRef}
				role="img"
				aria-label="Vanta City road map with selectable events and garages"
				onPointerDown={(e) => {
					if (!e.isPrimary || e.button !== 0) return;
					e.currentTarget.setPointerCapture(e.pointerId);
					drag.current = {
						id: e.pointerId,
						startX: e.clientX,
						startY: e.clientY,
						x: e.clientX,
						y: e.clientY,
						moved: false,
					};
				}}
				onPointerMove={(e) => {
					const info = drag.current;
					if (!info || info.id !== e.pointerId) return;
					if (Math.hypot(e.clientX - info.startX, e.clientY - info.startY) > 4)
						info.moved = true;
					if (info.moved) {
						panAtlas(e.currentTarget, e.clientX - info.x, e.clientY - info.y);
						info.x = e.clientX;
						info.y = e.clientY;
					}
				}}
				onPointerUp={(e) => {
					const info = drag.current;
					if (info?.id === e.pointerId && !info.moved && !race) {
						selectMap(e.currentTarget, e.clientX, e.clientY);
						onSelect();
					}
					drag.current = null;
				}}
				onLostPointerCapture={() => {
					drag.current = null;
				}}
			/>
			<div className="atlas-north" role="img" aria-label="North">
				N<i />
			</div>
			<div className="atlas-tools">
				<button
					type="button"
					title="Zoom out"
					aria-label="Zoom out"
					onClick={() => zoomAtlas(canvasRef.current!, 1 / 1.4)}
				>
					−
				</button>
				<button
					type="button"
					title="Zoom in"
					aria-label="Zoom in"
					onClick={() => zoomAtlas(canvasRef.current!, 1.4)}
				>
					+
				</button>
				<button
					type="button"
					className="atlas-fit"
					onClick={() =>
						fitAtlas(canvasRef.current!, race?.hunt ? race.line : undefined)
					}
				>
					{race?.hunt ? "Fit route" : "Fit city"}
				</button>
			</div>
		</div>
	);
}
