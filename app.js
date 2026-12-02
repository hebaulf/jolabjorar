const $ = id => document.getElementById(id);

// Each tab has its own products and stores. Store entries are [key in availability, checkbox label].
// A tab with `chains: true` mixes store chains (Krónan, Hagkaup, …): each product has a `chain`,
// and its store checkboxes come from the chain picked in the "Verslun" dropdown.
const tabs = {
  jolabjorar: {
    title: 'Jólabjórar Vínbúðarinnar',
    intro: 'Leitaðu, síaðu og berðu saman úrval Vínbúðarinnar.',
    data: window.beers || [],
    stores: [['Akranes', 'Akranesi'], ['Keflavík', 'Keflavík'], ['Selfoss', 'Selfossi'], ['Vestmannaeyjar', 'Vestmannaeyjum'], ['Egilsstaðir', 'Egilsstöðum']]
  },
  lettol: {
    title: 'Léttöl og áfengislausir jólabjórar',
    intro: 'Léttöl og áfengislausir jólabjórar úr matvöruverslunum.',
    data: window.lightBeers || [],
    chains: true
  }
};

const fields = ['type', 'producer', 'country'];
let tab = tabs.jolabjorar;
let ascending = true;

const abvNumber = b => parseFloat(String(b.abv).replace(',', '.'));
const lower = text => text.toLocaleLowerCase('is');

function setUpFilters() {
  for (const field of fields) {
    const select = $(field);
    const values = [...new Set(tab.data.map(b => b[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'is'));
    select.length = 1; // keep the "all" option
    values.forEach(value => select.add(new Option(value, value)));
    select.disabled = values.length === 0;
  }
  $('chain-label').hidden = !tab.chains;
  const chain = $('chain');
  chain.length = 1;
  if (tab.chains) {
    [...new Set(tab.data.map(b => b.chain).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'is')).forEach(value => chain.add(new Option(value, value)));
  }
  setUpStores();
}

// Stores for the current tab: fixed for a single-chain tab, or every store the selected chain's products list.
function currentStores() {
  if (!tab.chains) return tab.stores;
  const chain = $('chain').value;
  if (!chain) return [];
  const names = tab.data.filter(b => b.chain === chain).flatMap(b => Object.keys(b.availability || {}));
  return [...new Set(names)].map(store => [store, store]);
}

function setUpStores() {
  const fieldset = $('stores');
  fieldset.querySelectorAll('.store-option, .hint').forEach(node => node.remove());
  const stores = currentStores();
  if (tab.chains && !$('chain').value) {
    const hint = document.createElement('span');
    hint.className = 'hint';
    hint.textContent = 'Veldu verslun til að sía eftir útibúum.';
    fieldset.append(hint);
  }
  for (const [value, text] of stores) {
    const label = document.createElement('label');
    label.className = 'store-option';
    const input = document.createElement('input');
    Object.assign(input, { type: 'checkbox', className: 'place', value, checked: true });
    input.addEventListener('change', render);
    label.append(input, ` ${text}`);
    fieldset.append(label);
  }
}

// A small heading with a row of pills under it, green (ok) or gray.
function pillGroup(label, names, ok) {
  const group = document.createElement('div');
  group.className = 'stock-group';
  const heading = document.createElement('p');
  heading.className = 'stock-label';
  heading.textContent = label;
  const pills = document.createElement('div');
  pills.className = 'pills';
  pills.append(...names.map(name => {
    const pill = document.createElement('span');
    pill.className = `pill ${ok ? 'pill-in' : 'pill-out'}`;
    pill.textContent = name;
    return pill;
  }));
  group.append(heading, pills);
  return group;
}

// Two groups: stores that have the beer, then stores that don't. Empty groups are left out.
function stockGroups(availability = {}) {
  const entries = Object.entries(availability);
  return [['Til á lager', true], ['Ekki til á lager', false]].flatMap(([label, ok]) => {
    const places = entries.filter(([, has]) => has === ok).map(([place]) => place);
    return places.length ? [pillGroup(label, places, ok)] : [];
  });
}

function compare(a, b, sort) {
  if (sort === 'abv') {
    const x = abvNumber(a), y = abvNumber(b);
    if (isNaN(x) || isNaN(y)) return isNaN(x) - isNaN(y); // missing ABV always last
    return (x - y) * (ascending ? 1 : -1);
  }
  const x = a[sort], y = b[sort];
  return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'is')) * (ascending ? 1 : -1);
}

function card(b) {
  const node = $('card-template').content.cloneNode(true);
  const q = selector => node.querySelector(selector);
  q('.image-link').href = b.source;
  q('img').src = b.image;
  q('img').alt = b.name;
  q('.country').textContent = b.country;
  q('.abv').textContent = b.abv ? `${b.abv}%` : '';
  q('h2').textContent = b.name;
  q('.producer').textContent = b.producer;
  q('.type').textContent = b.type;
  q('.type').hidden = !b.type;
  q('.description').textContent = b.description;
  // Chain tabs show only which chain sells the beer; the store checkboxes still filter by branch.
  q('.stores').replaceChildren(...(tab.chains ? [pillGroup('Fæst í', [b.chain], true)] : stockGroups(b.availability)));
  q('.price').textContent = new Intl.NumberFormat('is-IS').format(b.price) + ' kr.';
  q('.source').href = b.source;
  return node;
}

function render() {
  const query = lower($('search').value.trim());
  const places = [...document.querySelectorAll('.place:checked')].map(input => input.value);
  const sort = $('sort').value;
  const chain = tab.chains ? $('chain').value : '';
  const active = tab.data
    .filter(b => !chain || b.chain === chain)
    .filter(b => !query || lower([b.name, b.producer, b.description].join(' ')).includes(query))
    .filter(b => fields.every(f => !$(f).value || b[f] === $(f).value))
    .filter(b => places.every(place => b.availability?.[place]))
    .sort((a, b) => compare(a, b, sort));
  $('count').textContent = `${active.length} af ${tab.data.length} vörum`;
  $('cards').replaceChildren(...active.map(card));
}

function showTab() {
  const name = location.hash.slice(1) in tabs ? location.hash.slice(1) : 'jolabjorar';
  tab = tabs[name];
  document.querySelectorAll('.tab').forEach(link => {
    const selected = link.dataset.tab === name;
    link.classList.toggle('active', selected);
    link.setAttribute('aria-current', selected ? 'page' : 'false');
  });
  document.title = tab.title;
  $('intro').textContent = tab.intro;
  $('search').value = '';
  setUpFilters();
  render();
}

['search', 'type', 'producer', 'country', 'sort'].forEach(id => $(id).addEventListener(id === 'search' ? 'input' : 'change', render));
$('direction').onclick = () => {
  ascending = !ascending;
  $('direction').textContent = ascending ? '↑' : '↓';
  render();
};
$('chain').addEventListener('change', () => {
  setUpStores();
  render();
});
window.addEventListener('hashchange', showTab);
showTab();
