import { chassisShadow } from "./surfaceMaps";
import { roadLighting } from "./roadLighting";
import { lightVolume, skyDome } from "./atmosphere";
import { terrain } from "./terrain";
import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { box, flat, car } from "./car";
function texture(
	w: number,
	h: number,
	paint: (c: CanvasRenderingContext2D) => void,
) {
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	paint(canvas.getContext("2d")!);
	const t = new T.CanvasTexture(canvas);
	t.colorSpace = T.SRGBColorSpace;
	return t;
}
export function world() {
	const renderer = new T.WebGLRenderer({ antialias: true }),
		scene = new T.Scene(),
		camera = new T.PerspectiveCamera(46, 1, 0.06, 950);
	document.body.prepend(renderer.domElement);
	const sky = skyDome(scene),
		roads = roadLighting(),
		volume = lightVolume(renderer);
	camera.layers.enable(1);
	const sun = new T.DirectionalLight();
	sun.castShadow = true;
	sun.shadow.camera.left = sun.shadow.camera.bottom = -42;
	sun.shadow.camera.right = sun.shadow.camera.top = 42;
	sun.shadow.camera.near = 1;
	sun.shadow.camera.far = 280;
	sun.shadow.camera.updateProjectionMatrix();
	sun.shadow.mapSize.set(1024, 1024);
	sun.shadow.radius = 3;
	sun.shadow.normalBias = 0.055;
	sun.shadow.bias = -0.00025;
	scene.add(sun, sun.target);
	renderer.info.autoReset = false;
	renderer.shadowMap.type = T.PCFShadowMap;
	const supported = renderer.extensions.has("EXT_color_buffer_float");
	const city = new T.Group(),
		bay = new T.Group(),
		auto = car();
	scene.add(city, bay, auto.g, new T.HemisphereLight(0xffefff, 0x777799, 1.55));
	const env = texture(512, 256, (c) => {
		c.fillStyle = "#243154";
		c.fillRect(0, 0, 512, 256);
		for (let i = 0; i < 9; i++) {
			c.fillStyle = ["white", "#ff2970", "#64ffff"][i % 3];
			c.fillRect(i * 60, 53, 33, 82);
		}
		c.fillStyle = "white";
		c.fillRect(0, 26, 512, 20);
	});
	env.mapping = T.EquirectangularReflectionMapping;
	scene.environment = env;
	scene.background = new T.Color("#201839");
	scene.fog = new T.FogExp2("#412355", 0.005);
	const cyan = flat("#56ffff"),
		pink = flat("#ff2072"),
		steel = flat("#101024");

	let seed = 121;
	function rand() {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647;
	}
	const towers = ["#57eafa", "#b49cff", "#fe6396"].map(
		(color) =>
			new T.MeshBasicMaterial({
				map: texture(256, 512, (c) => {
					c.fillStyle = "#0b0c21";
					c.fillRect(0, 0, 256, 512);
					for (let i = 0; i < 256; i += 12)
						for (let j = 0; j < 512; j += 10) {
							c.fillStyle = rand() < 0.21 ? color : "#343554";
							c.globalAlpha = rand() * 0.8;
							c.fillRect(i, j, 9, 6);
						}
				}),
			}),
	);
	const shadow = new T.Mesh(new T.PlaneGeometry(3.6, 6.9), chassisShadow());
	shadow.rotation.x = -Math.PI / 2;
	shadow.position.y = 0.027;
	auto.g.add(shadow);
	const fleet = [auto, ...[1, 2, 3, 4, 5].map((id) => car(id))];
	let current = auto;
	function choose(id: number) {
		if (current !== fleet[id]) {
			scene.remove(current.g);
			current = fleet[id];
			current.g.add(shadow);
			scene.add(current.g);
		}
		return current;
	}
	const floor = new Reflector(new T.PlaneGeometry(44, 44), {
		textureWidth: 768,
		textureHeight: 512,
		color: 0x77718a,
	});
	floor.rotation.x = -Math.PI / 2;
	bay.add(floor);
	for (let i = -12; i <= 12; i++) {
		box(bay, steel, i * 1.6, 0.004, 0, 0.009, 0.004, 40);
		box(bay, steel, 0, 0.004, i * 1.6, 40, 0.004, 0.009);
	}
	for (const s of [-1, 1]) {
		box(bay, cyan, s * 1.72, 0.012, 0, 0.042, 0.008, 6.4);
		box(bay, cyan, 0, 0.012, s * 3.2, 3.46, 0.008, 0.04);
	}
	box(bay, steel, 0, 6, 0, 40, 0.5, 40);
	for (let i = -5; i <= 5; i++) {
		box(bay, steel, i * 4, 3, -8, 0.55, 6, 0.59);
		box(bay, pink, i * 4 + 0.31, 3, -7.66, 0.062, 6, 0.07);
		box(bay, cyan, i * 4, 5.71, 0, 0.21, 0.045, 16);
		box(bay, steel, 8, 3, i * 4, 0.7, 6, 0.56);
		box(bay, cyan, 7.63, 3, i * 4, 0.07, 6, 0.064);
	}
	for (const h of [0.32, 0.58, 4.8]) {
		box(bay, steel, 0, h, -8, 42, 0.2, 0.5);
		box(bay, pink, 0, h, -7.72, 42, 0.052, 0.05);
		box(bay, steel, 8, h, 0, 0.5, 0.2, 40);
		box(bay, cyan, 7.7, h, 0, 0.05, 0.05, 40);
	}
	for (let i = 0; i < 100; i++) {
		const h = rand() * 26,
			X = rand() * 80 - 40,
			Z = -15 - rand() * 26;
		box(bay, towers[i % 3], X, h / 2 - 6, Z, 3, h, 3);
		box(bay, towers[i % 3], -Z, h / 2 - 6, X, 3, h, 3);
	}
	for (const group of [bay, city]) {
		const batches = new Map<T.Material, T.BufferGeometry[]>();
		for (const child of [...group.children])
			if (child instanceof T.Mesh && child !== floor) {
				child.updateMatrix();
				if (!batches.has(child.material)) batches.set(child.material, []);
				batches
					.get(child.material)
					?.push(child.geometry.applyMatrix4(child.matrix));
				group.remove(child);
			}
		for (const [m, list] of batches)
			group.add(new T.Mesh(mergeGeometries(list), m));
	}
	const key = new T.PointLight(0xff2373, 65, 14);
	key.position.set(-3, 3, -2);
	bay.add(key);
	const fill = new T.PointLight(0x00eeff, 55, 12);
	fill.position.set(4, 3, 1);
	bay.add(fill);
	return {
		choose,
		stream: terrain(city, towers, roads),
		render(quality: number, day: boolean, wet: boolean, dt: number) {
			renderer.info.reset();
			const outdoor = !bay.visible;
			const detailed = outdoor && quality > 0 && supported;
			sky.update(camera, outdoor, day);
			scene.environment = outdoor ? sky.sky : env;
			scene.environmentIntensity = outdoor ? 1.25 : 1;
			sun.visible = outdoor;
			sun.color.set(day ? 0xffeed7 : 0xa2baff);
			sun.intensity = day ? 2.1 : 0.96;
			const anchor = current.g.position;
			sun.position.set(anchor.x + 73, anchor.y + 94, anchor.z - 87);
			sun.target.position.copy(anchor);
			renderer.shadowMap.enabled = detailed;
			if (city.visible)
				roads.reflect(
					renderer,
					scene,
					camera,
					current.g,
					detailed ? quality : 0,
					wet,
					dt,
				);
			if (detailed) volume(scene, camera, current.light, quality, wet);
			else renderer.render(scene, camera);
		},
		renderer,
		scene,
		camera,
		city,
		bay,
		auto,
	};
}
