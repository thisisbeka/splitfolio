'use strict';

const $ = id => document.getElementById(id);
const rub = n => (n / 100).toLocaleString('ru-RU', {style: 'currency', currency: 'RUB'});
const sample = {
  people: ['Группа А', 'Группа Б', 'Группа В'],
  expenses: [
    {label: 'Гостевой дом', paid: 'Группа А', amount: 780000, shared: ['Группа А', 'Группа Б', 'Группа В']},
    {label: 'Обед на набережной', paid: 'Группа Б', amount: 244000, shared: ['Группа А', 'Группа Б']},
    {label: 'Такси', paid: 'Группа В', amount: 62000, shared: ['Группа А', 'Группа Б', 'Группа В']}
  ]
};
let state;
try { state = JSON.parse(localStorage.getItem('splitfolio.v1')); } catch {}
state ??= structuredClone(sample);

function el(tag, text = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function row(id, ...parts) {
  const div = el('div');
  div.className = 'row';
  div.append(...parts);
  $(id).append(div);
}

function render() {
  try { localStorage.setItem('splitfolio.v1', JSON.stringify(state)); }
  catch { $('warning').textContent = 'Сохранение недоступно.'; }
  const {people, expenses} = state;
  const result = settle(people, expenses);
  $('total').textContent = rub(result.total);
  const lastPayer = $('payer').value;
  for (const id of ['balances','payer','members','expenses','transfers','message']) $(id).replaceChildren();
  for (const name of people) {
    const amount = result.balance.get(name);
    row('balances', el('span', name), el('b', (amount > 0 ? '+' : '') + rub(amount)));
    $('payer').add(new Option(name, name));
    const label = el('label');
    const box = el('input');
    Object.assign(box, {type: 'checkbox', value: name, checked: true});
    label.append(box, name);
    $('members').append(label);
  }
  if (people.includes(lastPayer)) $('payer').value = lastPayer;
  for (const {from, to, amount} of result.transfers) {
    row('transfers', el('span', from + '  →  ' + to), el('b', rub(amount)));
  }
  if (!result.transfers.length) $('transfers').textContent = 'Сейчас все в расчёте.';
  expenses.forEach(({label, paid, amount, shared}, index) => {
    const info = el('div', label);
    info.append(el('small', paid + ' • на ' + shared.join(', ')));
    const remove = el('button', '×');
    remove.setAttribute('aria-label', 'Удалить расход «' + label + '»');
    remove.onclick = () => { state.expenses.splice(index, 1); render(); };
    row('expenses', info, el('b', rub(amount)), remove);
  });
  if (!expenses.length) $('expenses').textContent = 'Добавьте первую покупку.';
}

$('add-person').onsubmit = event => {
  event.preventDefault();
  const name = $('person').value.trim();
  if (!name || state.people.includes(name)) {
    $('message').textContent = 'Нужно уникальное имя.';
    return;
  }
  state.people.push(name);
  event.target.reset();
  render();
};

$('add-expense').onsubmit = event => {
  event.preventDefault();
  try {
    const shared = Array.from($('members').querySelectorAll(':checked'), box => box.value);
    const label = $('label').value.trim();
    if (!label || !shared.length) throw Error('Заполните название и выберите участников.');
    state.expenses.push({label, shared, amount: cents($('cost').value), paid: $('payer').value});
    event.target.reset();
    render();
  } catch (error) { $('message').textContent = error.message; }
};

function reset(next) {
  if (!confirm('Заменить текущий счёт? Все записи будут удалены.')) return;
  state = next;
  document.querySelectorAll('form').forEach(form => form.reset());
  render();
}
$('clear').onclick = () => reset({people: [], expenses: []});
$('demo').onclick = () => reset(structuredClone(sample));
render();

$('download').onclick = () => {
  const {total, transfers} = settle(state.people, state.expenses);
  const lines = [
    'Общий счёт · ' + rub(total), '',
    ...state.expenses.map(e => e.label + ' · ' + rub(e.amount) + ' · ' + e.paid + ' за ' + e.shared.join(', ')),
    '', transfers.length ? 'Кто кому переводит' : 'Все в расчёте.',
    ...transfers.map(t => t.from + ' → ' + t.to + ' · ' + rub(t.amount))
  ];
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([lines.join('\n')], {type: 'text/plain;charset=utf-8'}));
  link.download = 'splitfolio.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
