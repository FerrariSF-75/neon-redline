import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { height } from "./roads";
import { asphaltMaps } from "./surfaceMaps";

export function roadLighting() {
	const maps = asphaltMaps();
	const reflector = new Reflector(new T.PlaneGeometry(1, 1), {
		textureWidth: 384,
		textureHeight: 216,
		multisample: 0,
	});
	const up = new T.Vector3(0, 0, 1),
		normal = new T.Vector3();
	const uniforms = {
		roadMirror: { value: reflector.getRenderTarget().texture },
		mirrorMatrix: { value: new T.Matrix4() },
		mirrorStrength: { value: 0 },
		wetness: { value: 0 },
	};
	function surface(tex: T.Texture, aoMap: T.Texture) {
		const material = new T.MeshStandardMaterial({
			...maps,
			map: tex,
			aoMap,
			roughness: 1,
			normalScale: new T.Vector2(0.36, 0.36),
			envMapIntensity: 0.36,
		});
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, uniforms);
			shader.vertexShader =
				`uniform mat4 mirrorMatrix;
				varying vec4 mirrorUV;
			` +
				shader.vertexShader.replace(
					"#include <project_vertex>",
					`
				#include <project_vertex>
				mirrorUV=mirrorMatrix*modelMatrix*vec4(transformed,1.);
			`,
				);
			shader.fragmentShader =
				`
				uniform float wetness, mirrorStrength;
				uniform sampler2D roadMirror;
				varying vec4 mirrorUV;
			` +
				shader.fragmentShader
					.replace(
						"#include <roughnessmap_fragment>",
						`
				#include <roughnessmap_fragment>
				float pool = 1.-smoothstep(.57,.88,roughnessFactor);
				roughnessFactor = mix(roughnessFactor, .14+.2*roughnessFactor, wetness*(.52+.48*pool));
			`,
					)
					.replace(
						"#include <opaque_fragment>",
						`
				if (mirrorStrength > .0 && mirrorUV.w > .0) {
					vec2 q=mirrorUV.xy/mirrorUV.w*.5+.5;
					vec2 border=smoothstep(vec2(0.),vec2(.06),min(q,1.-q));
					float fade=border.x*border.y*(1.-smoothstep(14.,55.,length(vViewPosition)));
					vec2 warp = (texture2D(normalMap,vNormalMapUv).xy-.5)*vec2(.025,.094);
					vec3 reflection=texture2D(roadMirror, q+warp).rgb;
					float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
					float strength=mirrorStrength*fade*(.22+.78*pool)*(.22+.78*grazing);
					outgoingLight=mix(outgoingLight,min(reflection,vec3(2.)),strength);
				}
				#include <opaque_fragment>
			`,
					);
		};
		return material;
	}
	function reflect(
		renderer: T.WebGLRenderer,
		scene: T.Scene,
		camera: T.PerspectiveCamera,
		car: T.Group,
		quality: number,
		wet: boolean,
		dt: number,
	) {
		const u = uniforms;
		u.wetness.value = T.MathUtils.damp(u.wetness.value, Number(wet), 2.3, dt);
		u.mirrorStrength.value = quality === 0 ? 0 : 0.115 + 0.48 * u.wetness.value;
		if (!u.mirrorStrength.value) return;
		const { x, z } = car.position;
		normal
			.set(
				height(x - 1, z) - height(x + 1, z),
				2,
				height(x, z - 1) - height(x, z + 1),
			)
			.normalize();
		reflector.quaternion.setFromUnitVectors(up, normal);
		reflector.position.set(x, height(x, z), z);
		reflector.updateMatrixWorld();
		camera.updateMatrixWorld();
		const mirrorCamera = reflector.getReflectionCamera(camera);
		// Layer 1 contains the receiving terrain, which must never sample itself.
		mirrorCamera.layers.set(0);
		const width = quality === 2 ? 640 : 384;
		reflector.getRenderTarget().setSize(width, (width * 9) / 16);
		reflector.onBeforeRender(
			renderer,
			scene,
			camera,
			reflector.geometry,
			reflector.material as T.Material,
			car,
		);
		u.mirrorMatrix.value.multiplyMatrices(
			mirrorCamera.projectionMatrix,
			mirrorCamera.matrixWorldInverse,
		);
	}
	return { surface, reflect };
}

// Bake a ground occlusion field for each streamed block, based on the extent
// and height of the nearby buildings, walls and street furniture.
export function occlusion(x: number, z: number) {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 256;
	const c = canvas.getContext("2d")!;
	c.fillStyle = "white";
	c.fillRect(0, 0, 256, 256);
	c.scale(0.64, 0.64);
	c.translate(-x, -z);
	function cast(u: number, v: number, width: number, depth: number, h: number) {
		const radius = Math.max(2.5, Math.hypot(width, depth) * 0.42);
		const extent = radius + Math.min(24, h * 0.6);
		const shade = c.createRadialGradient(u, v, radius * 0.45, u, v, extent);
		shade.addColorStop(0, "rgba(0,0,0,.84)");
		shade.addColorStop(0.56, "rgba(0,0,0,.38)");
		shade.addColorStop(1, "rgba(0,0,0,0)");
		c.fillStyle = shade;
		c.fillRect(u - extent, v - extent, extent * 2, extent * 2);
	}
	return { map: new T.CanvasTexture(canvas), cast };
}
