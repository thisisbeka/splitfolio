const test = require('node:test');
const assert = require('node:assert/strict');
const {cents, settle} = require('./ledger');

test('exact units with either decimal separator', () => {
  assert.equal(cents('19,9'), 1990);
  assert.equal(cents('0.01'), 1);
  for (const input of ['0', '1.111', '1e+8', '-3', ' ']) assert.throws(() => cents(input));
});
test('the first participant takes the extra cent', () => {
  const people = ['A', 'B', 'C'];
  const result = settle(people, [{paid:'C', shared:people, amount:100}]);
  assert.deepEqual([...result.balance.values()], [-34, -33, 67]);
});
test('payer can buy for a subset and recover the rest after netting', () => {
  const {transfers} = settle(['A','B','C'], [
    {paid:'A', amount:100, shared:['B','C']},
    {paid:'B', amount:50, shared:['A']}
  ]);
  assert.deepEqual(transfers, [{from:'C', to:'A', amount:50}]);
});
test('reject missing people, empty shares and duplicates', () => {
  for (const shared of [['B'], [], ['A','A']]) {
    assert.throws(() => settle(['A'], [{paid:'A', amount:1, shared}]));
  }
});
test('transfers settle all balances exactly', () => {
  const group = [...'abcdefghijk'];
  const purchases = Array.from({length:200}, (_, i) => ({
    paid:group[i % group.length], amount:i * 317 + 1, shared:group.slice(i % 7)
  }));
  const {balance, transfers} = settle(group, purchases);
  for (const {from, to, amount} of transfers) {
    balance.set(from, balance.get(from) + amount);
    balance.set(to, balance.get(to) - amount);
  }
  assert.ok([...balance.values()].every(n => n === 0));
});
