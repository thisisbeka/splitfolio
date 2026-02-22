'use strict';

function cents(value) {
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) throw Error('Укажите сумму с точностью до копейки.');
  const amount = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
  if (!amount) throw Error('Сумма должна быть больше нуля.');
  return amount;
}

function settle(people, expenses) {
  const balance = new Map(people.map(name => [name, 0]));
  let total = 0;
  for (const {paid, amount, shared} of expenses) {
    if (!balance.has(paid) || !shared.length || shared.some(n => !balance.has(n))
      || new Set(shared).size !== shared.length || !Number.isSafeInteger(amount) || amount <= 0) {
      throw Error('Проверьте сумму и участников.');
    }
    total += amount;
    if (!Number.isSafeInteger(total)) throw Error('Слишком большая общая сумма.');
    balance.set(paid, balance.get(paid) + amount);
    const part = Math.floor(amount / shared.length);
    shared.forEach((name, i) => {
      const share = part + (i < amount % shared.length ? 1 : 0);
      balance.set(name, balance.get(name) - share);
    });
  }
  const side = sign => [...balance]
    .filter(([, value]) => value * sign > 0)
    .map(([name, value]) => ({name, left: Math.abs(value)}))
    .sort((a, b) => b.left - a.left);
  const receivers = side(1);
  const transfers = [];
  let next = 0;
  for (const debtor of side(-1)) {
    while (debtor.left) {
      const receiver = receivers[next];
      const amount = Math.min(debtor.left, receiver.left);
      transfers.push({from: debtor.name, to: receiver.name, amount});
      debtor.left -= amount;
      receiver.left -= amount;
      if (!receiver.left) next++;
    }
  }
  return {balance, transfers, total};
}

if (typeof module !== 'undefined') module.exports = {cents, settle};
