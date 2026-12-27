import * as T from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { nightSky } from "./surfaceMaps";

export function skyDome(scene: T.Scene) {
	const sky = nightSky();
	const uniforms = {
		sky: { value: sky },
		haze: { value: new T.Color() },
		day: { value: 0 },
	};
	const dome = new T.Mesh(
		new T.SphereGeometry(820, 40, 24),
		new T.ShaderMaterial({
			uniforms,
			side: T.BackSide,
			depthWrite: false,
			vertexShader: `
			varying vec3 direction;
			void main(){
				direction=position;
				gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
			}`,
			fragmentShader: `
			uniform vec3 haze;
			uniform float day;
			uniform sampler2D sky;
			varying vec3 direction;
			void main(){
				vec3 d=normalize(direction);
				vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,asin(d.y)*.31830989+.5);
				vec3 color=texture2D(sky,uv).rgb;
				color=mix(color,vec3(.15,.36,.74)+color*.6,day);
				gl_FragColor=vec4(mix(haze,color,smoothstep(-.04,.35,d.y)),1.);
				#include <colorspace_fragment>
			}`,
		}),
	);
	dome.renderOrder = -10;
	scene.add(dome);
	return {
		sky,
		update(camera: T.Camera, visible: boolean, day: boolean) {
			dome.visible = visible;
			dome.position.copy(camera.position);
			uniforms.haze.value.copy((scene.fog as T.FogExp2).color);
			uniforms.day.value = day ? 1 : 0;
		},
	};
}

// Integrate scattered light along the camera ray up to the first opaque
// surface. This prevents the headlight cones bleeding through vehicles.
export function lightVolume(renderer: T.WebGLRenderer) {
	const size = new T.Vector2();
	const frame = new T.WebGLRenderTarget(1, 1, {
		depthTexture: new T.DepthTexture(1, 1),
		type: T.HalfFloatType,
	});
	const uniforms = {
		image: { value: frame.texture },
		depth: { value: frame.depthTexture },
		unproject: { value: new T.Matrix4() },
		origins: { value: [new T.Vector3(), new T.Vector3()] },
		beams: { value: [new T.Vector3(), new T.Vector3()] },
		density: { value: 0 },
		steps: { value: 12 },
	};
	const pass = new FullScreenQuad(
		new T.ShaderMaterial({
			uniforms,
			depthTest: false,
			depthWrite: false,
			vertexShader: `varying vec2 coords;
			void main(){coords=uv;gl_Position=vec4(position.xy,0.,1.);}`,
			fragmentShader: `
			varying vec2 coords;
			uniform sampler2D image,depth;
			uniform mat4 unproject;
			uniform vec3 origins[2], beams[2];
			uniform float density;
			uniform int steps;
			float scatter(vec3 offset,vec3 axis){
				float along=dot(offset,axis);
				if(along<=0. || along>=43.)return 0.;
				float cone=smoothstep(.977,.999,along*inversesqrt(dot(offset,offset)+.001));
				return cone*exp(-.078*along)*smoothstep(0.,1.8,along);
			}
			void main(){
				float z=texture2D(depth,coords).r;
				vec4 p=unproject*vec4(coords*2.-1.,z*2.-1.,1.);
				vec3 ray=p.xyz/p.w;
				float distanceToSurface=min(52.,length(ray));
				vec3 direction=normalize(ray);
				float stride=distanceToSurface/float(steps);
				float light=0.;
				for(int i=0;i<steps;i++){
					vec3 samplePos=direction*(float(i)+.5)*stride;
					light+=scatter(samplePos-origins[0],beams[0])+scatter(samplePos-origins[1],beams[1]);
				}
				gl_FragColor=texture2D(image,coords)+vec4(.61,.82,1.,0.)*light*stride*density;
				#include <colorspace_fragment>
			}`,
		}),
	);
	return (
		scene: T.Scene,
		camera: T.PerspectiveCamera,
		lamps: T.Group,
		quality: number,
		rain: boolean,
	) => {
		renderer.getDrawingBufferSize(size);
		const samples = quality === 2 ? 2 : 0;
		if (frame.samples !== samples) {
			frame.dispose();
			frame.samples = samples;
		}
		frame.setSize(size.x, size.y);
		renderer.setRenderTarget(frame);
		renderer.render(scene, camera);
		renderer.setRenderTarget(null);
		for (let i = 0; i < 2; i++) {
			const lamp = lamps.children[2 * i] as T.SpotLight;
			const origin = uniforms.origins.value[i],
				axis = uniforms.beams.value[i];
			lamp.getWorldPosition(origin).applyMatrix4(camera.matrixWorldInverse);
			lamp.target
				.getWorldPosition(axis)
				.applyMatrix4(camera.matrixWorldInverse)
				.sub(origin)
				.normalize();
			if (!lamp.visible || lamp.intensity === 0) axis.setScalar(0);
		}
		uniforms.unproject.value.copy(camera.projectionMatrixInverse);
		uniforms.steps.value = quality === 2 ? 24 : 12;
		uniforms.density.value = rain ? 0.009 : 0.0035;
		pass.render(renderer);
	};
}
