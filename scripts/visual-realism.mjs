import { lighting, lightStage } from './studio.mjs';
export { brushedNormal, roundedBlock } from './studio.mjs';

export const realismPresets = Object.freeze({
  Efficient: Object.freeze({ name:'Efficient', textureSize:128, shadowSize:512, causticWaves:2, transmission:false }),
  Balanced: Object.freeze({ name:'Balanced', textureSize:256, shadowSize:1024, causticWaves:3, transmission:true }),
  Cinematic: Object.freeze({ name:'Cinematic', textureSize:512, shadowSize:2048, causticWaves:4, transmission:true }),
});
const presetOrder = Object.keys(realismPresets);

// Presets are resource budgets. They never add render passes or enable effects.
export function selectRealismQuality(requested='Balanced', { maxTextureSize=Infinity, software=false }={}) {
  if (!Object.hasOwn(realismPresets,requested)) throw new RangeError('Unknown realism preset: '+requested);
  const fits = name => realismPresets[name].shadowSize <= maxTextureSize;
  const allowed = presetOrder.slice(0,presetOrder.indexOf(requested)+1).filter(fits);
  if (!allowed.length) throw new RangeError('Texture limit is below the Efficient budget; use the original path');
  return realismPresets[software?allowed[0]:allowed.at(-1)];
}

export function createRealismStage(T, renderer, scene, {
  quality=realismPresets.Balanced, exposure=1.02, fogDensity=.028,
  backdrop=0x0d0d12, floor=0x19191f, key=0xf7f7f7, fill=0xecedff, environment=.9,
}={}) {
  const saved={background:scene.background, environment:scene.environment,
    environmentIntensity:scene.environmentIntensity, fog:scene.fog,
    toneMapping:renderer.toneMapping, exposure:renderer.toneMappingExposure,
    shadowEnabled:renderer.shadowMap.enabled, shadowType:renderer.shadowMap.type};
  const previous=new Set(scene.children);
  const releaseEnvironment=lightStage(T,renderer,scene,{
    ...lighting.bright,background:backdrop,floor,fog:backdrop,key,fill,environment,exposure,
  });
  const objects=scene.children.filter(object=>!previous.has(object));
  const keyLight=objects.find(object=>object.isDirectionalLight&&object.castShadow);
  keyLight.shadow.mapSize.set(quality.shadowSize,quality.shadowSize);
  scene.fog.density=fogDensity;
  const ground=objects.find(object=>object.isMesh);
  let disposed=false;
  return {
    keyLight,ground,
    dispose(){
      if (disposed) return;
      disposed=true;
      for (const object of objects) {
        scene.remove(object);
        object.geometry?.dispose();
        object.material?.dispose();
        object.shadow?.dispose();
      }
      releaseEnvironment();
      Object.assign(scene,{background:saved.background,environment:saved.environment,
        environmentIntensity:saved.environmentIntensity,fog:saved.fog});
      renderer.toneMapping=saved.toneMapping;
      renderer.toneMappingExposure=saved.exposure;
      renderer.shadowMap.enabled=saved.shadowEnabled;
      renderer.shadowMap.type=saved.shadowType;
    }
  };
}

const clamp01=value=>Math.min(1,Math.max(0,value));
const smooth=value=>value*value*(3-2*value);
function hashCell(x,y,seed){
  let n=Math.imul(x,1597334677)^Math.imul(y,3812015801)^seed;
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967295;
}
function tileNoise(u,v,columns,rows,seed){
  const x=u*columns,y=v*rows;
  const a=Math.floor(x),b=Math.floor(y);
  const h=(i,j)=>hashCell(i%columns,j%rows,seed);
  const fx=smooth(x-a),fy=smooth(y-b);
  const top=h(a,b)+(h(a+1,b)-h(a,b))*fx;
  const bottom=h(a,b+1)+(h(a+1,b+1)-h(a,b+1))*fx;
  return top+(bottom-top)*fy;
}

function dataTexture(T,pixels,size){
  const map=new T.DataTexture(pixels,size,size,T.RGBAFormat,T.UnsignedByteType);
  map.colorSpace=T.NoColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

// Green stores absolute linear roughness. Red stores an authored AO mask, or white.
export function createSurfaceMaps(T,{
  quality=realismPresets.Balanced,seed=2718,pattern='grain',
  roughness=.46,variation=.13,height=false,occlusionMask,
}={}){
  if (!['grain','brush'].includes(pattern)) throw new RangeError('Expected grain or brush');
  const size=quality.textureSize;
  if (occlusionMask!==undefined && (!(occlusionMask instanceof Uint8Array)||occlusionMask.length!==size*size))
    throw new RangeError('AO mask must be a Uint8Array with one value per texel');
  const rgba=new Uint8Array(size*size*4);
  const relief=height?new Uint8Array(rgba.length):null;
  const brush=pattern==='brush';
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size, texel=y*size+x, i=texel*4;
    const broad=tileNoise(u,v,8,8,seed);
    const fine=tileNoise(u,v,brush?7:Math.min(96,size),Math.min(96,size),seed^0x65c);
    const mixed=.61*fine+.39*broad;
    rgba[i]=occlusionMask?.[texel]??255;
    rgba[i+1]=Math.round(clamp01(roughness+variation*(mixed-.5)*2)*255);
    rgba[i+2]=0;
    rgba[i+3]=255;
    if(relief){
      const h=Math.round(255*mixed);
      relief[i]=relief[i+1]=relief[i+2]=h;
      relief[i+3]=255;
    }
  }
  const packed=dataTexture(T,rgba,size);
  const heightMap=relief?dataTexture(T,relief,size):null;
  return {
    roughnessMap:packed,aoMap:occlusionMask?packed:null,heightMap,
    dispose(){packed.dispose();heightMap?.dispose();},
  };
}

const materialFinishes={
  brushedMetal:{ color:0xbec0ca, metalness:.92, roughness:.34, clearcoat:.18, clearcoatRoughness:.31, anisotropy:.46 },
  frostedGlass:{ color:0xe6eaf1, metalness:0, roughness:.39, clearcoat:.22, clearcoatRoughness:.18, ior:1.46 },
  realisticPlastic:{ color:0x30313a, metalness:0, roughness:.51, clearcoat:.24, clearcoatRoughness:.36, ior:1.48 },
};
export function createRealismMaterial(T,finish,{
  quality=realismPresets.Balanced,color,maps,normalMap,bumpScale=.012,aoIntensity=.7,
  opticalGlass=false,thickness=.12,environmentIntensity=1,anisotropyRotation=0,
}={}){
  if (!Object.hasOwn(materialFinishes,finish)) throw new RangeError('Unknown material finish: '+finish);
  const options={...materialFinishes[finish],envMapIntensity:environmentIntensity};
  if(color!==undefined) options.color=color;
  if(maps?.roughnessMap) Object.assign(options,{roughness:1,roughnessMap:maps.roughnessMap});
  if(maps?.aoMap) Object.assign(options,{aoMap:maps.aoMap,aoMapIntensity:aoIntensity});
  if(normalMap) options.normalMap=normalMap;
  else if(maps?.heightMap) Object.assign(options,{bumpMap:maps.heightMap,bumpScale});
  if(finish==='brushedMetal') options.anisotropyRotation=anisotropyRotation;
  if(finish==='frostedGlass'&&opticalGlass&&quality.transmission)
    Object.assign(options,{transmission:.92,thickness,attenuationDistance:3,attenuationColor:0xf4f6ff});
  return new T.MeshPhysicalMaterial(options);
}

// A small backlit edge contribution for a matched wax/paper/plastic shot.
// Direction is a world-space vector pointing towards the backlight.
export function addBackscatterApproximation(T,material,{
  direction=[0,0,1],color=0xffdbba,strength=.12,
}={}){
  if(!material.isMeshStandardMaterial) throw new TypeError('Use a standard or physical material');
  if(!T.ShaderChunk?.opaque_fragment) throw new Error('Backscatter unavailable in this Three.js build');
  const light=new T.Vector3(...direction);
  if(light.lengthSq()===0) throw new RangeError('Specify a nonzero backlight direction');
  light.normalize();
  const uniforms={
    aurexxScatterDirection:{value:light},
    aurexxScatterColor:{value:new T.Color(color)},
    aurexxScatterStrength:{value:Math.min(.25,Math.max(0,strength))},
  };
  const previousCompile=material.onBeforeCompile;
  const previousKey=material.customProgramCacheKey;
  const key=previousKey.call(material);
  function compile(shader,renderer){
    previousCompile.call(this,shader,renderer);
    const marker='#include <opaque_fragment>';
    if(!shader.fragmentShader.includes(marker)||!shader.fragmentShader.includes('#include <common>')||shader.uniforms.aurexxScatterStrength) return;
    Object.assign(shader.uniforms,uniforms);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform vec3 aurexxScatterDirection;
uniform vec3 aurexxScatterColor;
uniform float aurexxScatterStrength;`).replace(marker,`
vec3 aurexxBackDirection=normalize(mat3(viewMatrix)*aurexxScatterDirection);
vec3 aurexxView=isOrthographic?vec3(0.0,0.0,1.0):normalize(vViewPosition);
float aurexxBack=max(dot(-normal,aurexxBackDirection),0.0);
float aurexxEdge=pow(1.0-abs(dot(normal,aurexxView)),2.0);
outgoingLight+=aurexxScatterColor*aurexxScatterStrength*aurexxBack*aurexxEdge;
`+marker);
  }
  const cacheKey=()=>key+'|aurexx-backscatter-v1';
  material.onBeforeCompile=compile;
  material.customProgramCacheKey=cacheKey;
  material.needsUpdate=true;
  return {
    dispose(){
      if(material.onBeforeCompile!==compile||material.customProgramCacheKey!==cacheKey) return;
      material.onBeforeCompile=previousCompile;
      material.customProgramCacheKey=previousKey;
      material.needsUpdate=true;
    }
  };
}

