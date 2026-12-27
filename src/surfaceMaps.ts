import * as T from "three";

// A periodic value field keeps the detail continuous at tile boundaries.
function noise(x: number, y: number, period: number) {
	const ix = Math.floor(x),
		iy = Math.floor(y);
	const sample = (u: number, v: number) => {
		let h = Math.imul(u % period, 374761393) + Math.imul(v % period, 668265263);
		h = Math.imul(h ^ (h >>> 13), 1274126177);
		return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
	};
	const smooth = (t: number) => t * t * (3 - 2 * t);
	const tx = smooth(x - ix),
		ty = smooth(y - iy);
	return T.MathUtils.lerp(
		T.MathUtils.lerp(sample(ix, iy), sample(ix + 1, iy), tx),
		T.MathUtils.lerp(sample(ix, iy + 1), sample(ix + 1, iy + 1), tx),
		ty,
	);
}

export function asphaltMaps() {
	const size = 256;
	const relief = new Float32Array(size * size);
	const normals = new Uint8Array(size * size * 4);
	const roughness = new Uint8Array(size * size * 4);
	for (let i = 0; i < relief.length; i++) {
		const u = (i % size) / size,
			v = Math.floor(i / size) / size;
		const grain = noise(u * 256, v * 256, 256);
		const patch =
			noise(u * 5, v * 5, 5) * 0.65 + noise(u * 15, v * 15, 15) * 0.35;
		relief[i] = grain * 0.68 + noise(u * 83, v * 83, 83) * 0.32;
		roughness.set(
			[0, Math.round(112 + patch * 100 + grain * 43), 0, 255],
			i * 4,
		);
	}
	const sample = (x: number, y: number) =>
		relief[((y + size) % size) * size + ((x + size) % size)];
	const n = new T.Vector3();
	for (let y = 0; y < size; y++)
		for (let x = 0; x < size; x++) {
			n.set(
				sample(x - 1, y) - sample(x + 1, y),
				sample(x, y - 1) - sample(x, y + 1),
				1,
			).normalize();
			normals.set(
				[128 + 126 * n.x, 128 + 126 * n.y, 128 + 126 * n.z, 255],
				4 * (y * size + x),
			);
		}
	function tile(bytes: Uint8Array, repeat: number) {
		const map = new T.DataTexture(bytes, size, size);
		map.wrapS = map.wrapT = T.RepeatWrapping;
		map.repeat.setScalar(repeat);
		map.magFilter = T.LinearFilter;
		map.minFilter = T.LinearMipmapLinearFilter;
		map.generateMipmaps = true;
		map.anisotropy = 4;
		map.needsUpdate = true;
		return map;
	}
	return { normalMap: tile(normals, 80), roughnessMap: tile(roughness, 9) };
}

// Linear HDR radiance, with a bright lunar disc and a warm band of city light.
// The same panorama lights reflective paint and supplies the visible sky.
export function nightSky() {
	const width = 1024,
		height = 512;
	const data = new Uint16Array(width * height * 4);
	const half = T.DataUtils.toHalfFloat;
	const moon = new T.Vector3(0.47, 0.31, -0.83).normalize();
	const dir = new T.Vector3();
	for (let y = 0; y < height; y++) {
		const lat = Math.PI * (y / height - 0.5),
			elevation = Math.sin(lat);
		const horizon = Math.exp(-Math.abs(elevation) * 5.6);
		for (let x = 0; x < width; x++) {
			const u = x / width,
				v = y / height,
				lon = (u - 0.5) * Math.PI * 2;
			dir.set(
				Math.cos(lat) * Math.cos(lon),
				elevation,
				Math.cos(lat) * Math.sin(lon),
			);
			const distance = dir.distanceTo(moon);
			const glow =
				0.16 * Math.exp(-distance * 10) +
				8 * Math.exp(-Math.pow(distance / 0.026, 8));
			const field =
				noise(u * 12, v * 13, 12) * 0.54 +
				noise(u * 32, v * 40, 32) * 0.29 +
				noise(u * 90, v * 110, 90) * 0.17;
			const cloud =
				T.MathUtils.smoothstep(field, 0.43, 0.8) *
				Math.max(0, 1 - Math.abs(elevation - 0.19) * 1.65);
			const star =
				elevation > 0.09 && noise(x, y, 1024) > 0.998 ? 0.24 * (1 - cloud) : 0;
			const light = glow + star;
			const blue = 0.025 + horizon * 0.11 + cloud * 0.089;
			const base = (y * width + x) * 4;
			data[base] = half(0.008 + 0.128 * horizon + 0.08 * cloud + 0.78 * light);
			data[base + 1] = half(
				0.01 + 0.038 * horizon + 0.037 * cloud + 0.92 * light,
			);
			data[base + 2] = half(blue + light);
			data[base + 3] = half(1);
		}
	}
	const sky = new T.DataTexture(
		data,
		width,
		height,
		T.RGBAFormat,
		T.HalfFloatType,
	);
	sky.mapping = T.EquirectangularReflectionMapping;
	sky.colorSpace = T.LinearSRGBColorSpace;
	sky.magFilter = sky.minFilter = T.LinearFilter;
	sky.needsUpdate = true;
	return sky;
}

// A small, shared contact shadow fills in the diffuse occlusion directly
// under a chassis, even when the directional light is hidden by a building.
let contactMap: T.DataTexture | undefined;
export function chassisShadow() {
	if (!contactMap) {
		const pixels = new Uint8Array(64 * 64 * 4);
		for (let y = 0; y < 64; y++)
			for (let x = 0; x < 64; x++) {
				const u = (x - 31.5) / 32,
					v = (y - 31.5) / 32;
				const edge = Math.pow(u ** 4 + v ** 4, 0.25);
				pixels[4 * (y * 64 + x) + 3] = Math.round(
					210 * (1 - T.MathUtils.smoothstep(edge, 0.34, 1)),
				);
			}
		contactMap = new T.DataTexture(pixels, 64, 64);
		contactMap.magFilter = contactMap.minFilter = T.LinearFilter;
		contactMap.needsUpdate = true;
	}
	return new T.MeshBasicMaterial({
		map: contactMap,
		transparent: true,
		depthWrite: false,
		polygonOffset: true,
		polygonOffsetFactor: -1,
	});
}
