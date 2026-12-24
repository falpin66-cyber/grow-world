import test from 'node:test';
import assert from 'node:assert/strict';
import { getPunchTargets, getPunchReach } from '../src/systems/PunchTargeting.js';

const base = {
  player: { x: 64, y: 64, w: 28, h: 38 },
  tileSize: 32, facing: 1, worldWidth: 20, worldHeight: 20
};
const names = { ring:'Ring of Range', visor:'Cyclopean Visor', trout:'Battle Trout', hose:'Fire Hose' };
const lookup = id => names[id] || '';

test('normal fist reaches at most two tiles beyond the facing edge', () => {
  const targets = getPunchTargets({
    ...base, hasBlock: (x, y) => (x === 3 || x === 4 || x === 5) && y === 2
  });
  assert.deepEqual(targets, [{ tx: 3, ty: 2 }, { tx: 4, ty: 2 }]);
});

test('punch direction mirrors correctly when facing left', () => {
  const targets = getPunchTargets({
    ...base, facing: -1, hasBlock: (x, y) => (x === 1 || x === 0) && y === 2
  });
  assert.deepEqual(targets, [{ tx: 1, ty: 2 }, { tx: 0, ty: 2 }]);
});

test('normal fist cannot target rows outside the character body', () => {
  const targets = getPunchTargets({
    ...base, hasBlock: (x, y) => x === 3 && (y === 1 || y === 4)
  });
  assert.deepEqual(targets, []);
});

test('normal fist selects the occupied row nearest the character center', () => {
  const targets = getPunchTargets({
    ...base, hasBlock: (x, y) => x === 3 && (y === 2 || y === 3)
  });
  assert.deepEqual(targets, [{ tx: 3, ty: 2 }]);
});

test('range accessories add one tile each, capped at four', () => {
  assert.equal(getPunchReach({ equippedItems:['visor'], itemNameForId:lookup }).horizontal, 3);
  assert.equal(getPunchReach({ equippedItems:['visor','trout'], itemNameForId:lookup }).horizontal, 4);
  assert.equal(getPunchReach({ equippedItems:['visor','trout','hose'], itemNameForId:lookup }).horizontal, 4);
});

test('Ring of Range applies owned and non-owned world reach', () => {
  assert.deepEqual(getPunchReach({ equippedItems:['ring'], itemNameForId:lookup, ownsWorld:true }),
    { horizontal:5, verticalRadius:5, ringOfRange:true });
  assert.deepEqual(getPunchReach({ equippedItems:['ring'], itemNameForId:lookup, ownsWorld:false }),
    { horizontal:3, verticalRadius:3, ringOfRange:true });
});

test('unknown equipment grants no bonus and invalid inputs are rejected', () => {
  assert.equal(getPunchReach({ equippedItems:['unknown'], itemNameForId:lookup }).horizontal, 2);
  assert.deepEqual(getPunchTargets({ ...base, hasBlock:null }), []);
});
