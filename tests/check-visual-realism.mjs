import assert from 'node:assert/strict';
import {
  selectRealismQuality, createRealismStage, createSurfaceMaps, createRealismMaterial,
  addBackscatterApproximation, roundedBlock, brushedNormal,
} from '../scripts/visual-realism.mjs';
import { createCausticProjection } from '../scripts/visual-realism-caustics.mjs';

const T=await import(process.env.THREE_MODULE || 'three');
assert.equal(T.REVISION,'180');

const balanced=selectRealismQuality();
const efficient=selectRealismQuality('Cinematic',{maxTextureSize:768});
assert.equal(balanced.name,'Balanced');
assert.equal(efficient.name,'Efficient');
assert.equal(selectRealismQuality('Cinematic',{software:true}).name,'Efficient');
assert.equal(selectRealismQuality('Cinematic',{maxTextureSize:1280}).name,'Balanced');
assert.throws(()=>selectRealismQuality('Cinematic',{maxTextureSize:256}),RangeError);
assert.throws(()=>selectRealismQuality('Unknown'),RangeError);

const mask=new Uint8Array(efficient.textureSize**2).fill(151);
const opts={quality:efficient,seed:42,pattern:'brush',height:true,occlusionMask:mask};
const maps=createSurfaceMaps(T,opts), repeat=createSurfaceMaps(T,opts);
const other=createSurfaceMaps(T,{...opts,seed:43,occlusionMask:undefined});
assert.equal(maps.aoMap,maps.roughnessMap);
assert.equal(maps.roughnessMap.image.width,128);
assert.equal(maps.roughnessMap.image.data[0],151);
assert.equal(other.roughnessMap.image.data[0],255);
assert.equal(other.aoMap,null);
assert.deepEqual(maps.roughnessMap.image.data,repeat.roughnessMap.image.data);
assert.notDeepEqual(maps.heightMap.image.data,other.heightMap.image.data);
assert.equal(maps.roughnessMap.colorSpace,T.NoColorSpace);
assert.equal(maps.roughnessMap.wrapS,T.RepeatWrapping);
assert.throws(()=>createSurfaceMaps(T,{quality:efficient,occlusionMask:new Uint8Array(1)}),RangeError);
assert.throws(()=>createSurfaceMaps(T,{quality:efficient,pattern:'unrecognized'}),RangeError);

const normal=brushedNormal(T,.6);
const metal=createRealismMaterial(T,'brushedMetal',{maps,normalMap:normal});
assert.equal(metal.roughness,1);
assert.equal(metal.roughnessMap,maps.roughnessMap);
assert.equal(metal.aoMap,maps.aoMap);
assert.equal(metal.normalMap,normal);
assert.equal(metal.bumpMap,null);
assert.ok(metal.anisotropy>0);
const block=roundedBlock(T,2,1,.2,metal);
assert.ok(block.geometry.attributes.position.count>0);
const plastic=createRealismMaterial(T,'realisticPlastic',{maps});
assert.equal(plastic.bumpMap,maps.heightMap);
assert.equal(plastic.metalness,0);
const glass=createRealismMaterial(T,'frostedGlass',{quality:balanced,opticalGlass:true});
const fallback=createRealismMaterial(T,'frostedGlass',{quality:efficient,opticalGlass:true});
assert.ok(glass.transmission>0);
assert.equal(fallback.transmission,0);
assert.equal(createRealismMaterial(T,'frostedGlass').transmission,0);
assert.throws(()=>createRealismMaterial(T,'Unknown'),RangeError);

const oldCompile=plastic.onBeforeCompile;
const patch=addBackscatterApproximation(T,plastic,{direction:[0,2,1],strength:9});
const shader={fragmentShader:T.ShaderLib.physical.fragmentShader,uniforms:{}};
plastic.onBeforeCompile(shader);
assert.ok(shader.fragmentShader.includes('outgoingLight+=aurexxScatterColor'));
assert.equal(shader.uniforms.aurexxScatterStrength.value,.25);
assert.ok(Math.abs(shader.uniforms.aurexxScatterDirection.value.length()-1)<.00001);
assert.ok(plastic.customProgramCacheKey().includes('aurexx-backscatter-v1'));
patch.dispose();
assert.equal(plastic.onBeforeCompile,oldCompile);
const projection=createCausticProjection(T,{quality:balanced,speed:1.25});
projection.seek(3.2);
assert.equal(projection.material.uniforms.time.value,4);
projection.seek(.4);
assert.equal(projection.material.uniforms.time.value,.5);
assert.equal(projection.material.defines.AUREXX_WAVES,3);
assert.equal(projection.material.blending,T.AdditiveBlending);
assert.equal(projection.material.depthWrite,false);
assert.ok(T.ShaderChunk.tonemapping_fragment&&T.ShaderChunk.colorspace_fragment);

// Real scene objects and a deliberately inert PMREM test double exercise ownership only.
let released=0,generatorDisposed=0;
class TestPMREM {
  fromScene(cards) {
    assert.equal(cards.children.length,3);
    return {texture:new T.Texture(),dispose(){released++}};
  }
  dispose(){generatorDisposed++;}
}
const scene=new T.Scene(), sentinel=new T.Object3D();
scene.add(sentinel);
const oldBackground=new T.Color(0x111111);
scene.background=oldBackground;
const renderer={toneMapping:T.NoToneMapping,toneMappingExposure:2,shadowMap:{enabled:false,type:T.PCFShadowMap}};
const stage=createRealismStage({...T,PMREMGenerator:TestPMREM},renderer,scene,{quality:efficient,exposure:.97});
assert.equal(stage.keyLight.shadow.mapSize.x,512);
assert.equal(renderer.toneMapping,T.ACESFilmicToneMapping);
assert.equal(renderer.toneMappingExposure,.97);
assert.ok(scene.fog.isFogExp2);
stage.dispose();
stage.dispose();
assert.equal(scene.children[0],sentinel);
assert.equal(scene.children.length,1);
assert.equal(scene.background,oldBackground);
assert.equal(renderer.toneMapping,T.NoToneMapping);
assert.equal(renderer.shadowMap.enabled,false);
assert.equal(released,1);
assert.equal(generatorDisposed,1);

projection.dispose();
for(const entry of [block.geometry,metal,plastic,glass,fallback,normal,maps,repeat,other])entry.dispose();
console.log('Three.js r180 CPU compatibility passed: presets, maps, material fallbacks, shader-source hooks and stage ownership. No WebGL context created.');

