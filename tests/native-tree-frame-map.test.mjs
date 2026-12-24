import test from 'node:test';
import assert from 'node:assert/strict';
import { validateNativeTreeFrameMap } from '../src/renderer/NativeTreeFrameMap.js';

const layer=(frame,x)=>({frame,x,y:0,w:32,h:32,destination:{x:-0.5,y:-1,w:1,h:1}});
const valid={format:'grow-world-native-tree-frame-map',version:1,items:{
  '123':{texture:'trees.png',seedBase:layer(1,0),seedOverlay:layer(2,32),treeBase:layer(3,64),treeOverlay:layer(4,96)}
}};

test('accepts a complete explicit map',()=>{
  assert.deepEqual(validateNativeTreeFrameMap(valid),{valid:true,reason:null,itemCount:1});
});
test('accepts the intentionally empty registry',()=>{
  assert.deepEqual(validateNativeTreeFrameMap({format:valid.format,version:1,items:{}}),{valid:true,reason:null,itemCount:0});
});
test('rejects unknown format and non-numeric item keys',()=>{
  assert.equal(validateNativeTreeFrameMap({...valid,format:'other'}).valid,false);
  assert.equal(validateNativeTreeFrameMap({...valid,items:{abc:valid.items['123']}}).valid,false);
});
test('rejects incomplete layer rectangles and destinations',()=>{
  const broken=structuredClone(valid);delete broken.items['123'].treeOverlay.destination;
  assert.equal(validateNativeTreeFrameMap(broken).valid,false);
});
test('rejects invalid frame dimensions',()=>{
  const broken=structuredClone(valid);broken.items['123'].treeBase.w=0;
  assert.equal(validateNativeTreeFrameMap(broken).valid,false);
});

test('rejects external and traversal texture paths',()=>{
  for (const texture of ['https://example.invalid/tree.rttex','/absolute/tree.rttex','../outside.rttex']) {
    const broken=structuredClone(valid);broken.items['123'].texture=texture;
    assert.equal(validateNativeTreeFrameMap(broken).valid,false);
  }
});
test('rejects fractional native frame identifiers',()=>{
  const broken=structuredClone(valid);broken.items['123'].treeBase.frame=1.5;
  assert.equal(validateNativeTreeFrameMap(broken).valid,false);
});
