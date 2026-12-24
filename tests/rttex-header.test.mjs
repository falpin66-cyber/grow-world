import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRTTEXHeader } from '../src/renderer/RTTEXLoader.js';
function makeRTTEX({width=2,height=2,dataSize=16,payloadBytes=16}={}) {
 const bytes=new Uint8Array(124+payloadBytes); bytes.set(new TextEncoder().encode('RTTXTR'),0);
 const v=new DataView(bytes.buffer); v.setInt32(8,height,true); v.setInt32(12,width,true);
 v.setUint32(16,0x1401,true); v.setInt32(20,height,true); v.setInt32(24,width,true);
 bytes[28]=1; v.setInt32(32,1,true); v.setInt32(100,height,true); v.setInt32(104,width,true);
 v.setUint32(108,dataSize,true); v.setInt32(112,0,true); return bytes;
}
test('parses RTTEX texture and first mip headers',()=>{
 const h=parseRTTEXHeader(makeRTTEX()); assert.equal(h.texWidth,2); assert.equal(h.texHeight,2);
 assert.equal(h.mipWidth,2); assert.equal(h.mipHeight,2); assert.equal(h.dataSize,16);
 assert.equal(h.usesAlpha,true); assert.equal(h.headerBytes,124);
});
test('rejects bad magic and truncated headers',()=>{
 assert.throws(()=>parseRTTEXHeader(new Uint8Array(124)),/Magic RTTEX/);
 assert.throws(()=>parseRTTEXHeader(makeRTTEX().subarray(0,123)),/terlalu pendek/);
});
test('rejects invalid dimensions and mip metadata',()=>{
 const a=makeRTTEX(); new DataView(a.buffer).setInt32(100,-1,true);
 assert.throws(()=>parseRTTEXHeader(a),/Dimensi RTTEX/);
 const b=makeRTTEX(); new DataView(b.buffer).setInt32(112,-1,true);
 assert.throws(()=>parseRTTEXHeader(b),/mipmap/);
});
test('rejects declared payload extending beyond the file',()=>{
 assert.throws(()=>parseRTTEXHeader(makeRTTEX({dataSize:64})),/melewati batas file/);
});
test('accepts a view with non-zero byte offset',()=>{
 const a=makeRTTEX(), wrapped=new Uint8Array(a.length+8); wrapped.set(a,4);
 assert.equal(parseRTTEXHeader(wrapped.subarray(4,4+a.length)).dataSize,16);
});
