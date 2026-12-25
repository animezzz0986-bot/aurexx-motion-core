import { realismPresets } from './visual-realism.mjs';

// Additive UV projection for a receiver mesh just above a scene surface.
// Call seek() with the deterministic scene clock. This is art-directed, not a light solver.
export function createCausticProjection(T,{
  quality=realismPresets.Balanced,color=0xaadbff,strength=.14,frequency=19,speed=1,
}={}){
  const uniforms={
    time:{value:0},tint:{value:new T.Color(color)},
    strength:{value:strength},frequency:{value:frequency},
  };
  const material=new T.ShaderMaterial({
    defines:{AUREXX_WAVES:quality.causticWaves},
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
varying vec2 receiverUv;
void main(){
  receiverUv=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`,
    fragmentShader:`
varying vec2 receiverUv;
uniform float time;
uniform vec3 tint;
uniform float strength;
uniform float frequency;
void main(){
  vec2 p=(receiverUv-.5)*frequency;
  float wave=0.0;
  for(int i=0;i<AUREXX_WAVES;i++){
    float k=float(i);
    vec2 d=vec2(cos(k*2.17),sin(k*2.17));
    wave+=sin(dot(p,d)*(1.0+k*.16)+time*(.81+k*.21)+.48*sin(dot(p,d.yx)*.86-time*.69));
  }
  float focus=pow(max(0.0,1.0-abs(wave)/1.05),7.0);
  vec2 edge=smoothstep(vec2(0.0),vec2(.11),receiverUv)*(1.0-smoothstep(vec2(.89),vec2(1.0),receiverUv));
  gl_FragColor=vec4(tint,focus*strength*edge.x*edge.y);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  return {
    material,
    seek(seconds){uniforms.time.value=seconds*speed;},
    dispose(){material.dispose();},
  };
}
