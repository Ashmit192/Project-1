import {checkBatch, csv, types} from './checker.mjs';

const $ = selector => document.querySelector(selector);
const input = $('#numbers');
const results = $('#results');
const sample = ['L17110MH1973PLC019786', 'AAA-1234', 'U72900KA2015PTC081234',
  'U62010ZZ2023OPC123456', 'ABX-12A4'];
const pageSize = 25;
const number = n => n.toLocaleString('en-IN');
let rows = [], filtered = [], page = 0, lineCount = 1;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function updateGutter() {
  const height = parseFloat(getComputedStyle(input).lineHeight);
  const first = Math.floor(input.scrollTop / height);
  const visible = Math.ceil(input.clientHeight / height);
  const gutter = $('#gutter div');
  gutter.textContent = Array.from({length: Math.min(visible, Math.max(lineCount, 5) - first)},
    (_, index) => first + index + 1).join('\n');
  gutter.style.transform = 'translateY(' + -(input.scrollTop % height) + 'px)';
}

function update() {
  results.hidden = true;
  rows = filtered = [];
  $('#list').replaceChildren();
  $('#alert').textContent = '';
  input.removeAttribute('aria-invalid');
  const lines = input.value.split('\n');
  lineCount = lines.length;
  const count = lines.reduce((n, line) => n + Boolean(line.trim()), 0);
  $('#count').textContent = number(count) + (count === 1 ? ' number' : ' numbers');
  $('#try').hidden = count > 0;
  $('.editor').style.gridTemplateColumns =
    'max(' + (innerWidth <= 650 ? 33 : 50) + 'px, ' + (String(lineCount).length + 1.3) + 'ch) minmax(0,1fr)';
  updateGutter();
}

function setInput(text) {
  input.value = text;
  input.scrollTop = input.scrollLeft = 0;
  update();
  input.focus({preventScroll:true});
  input.setSelectionRange(0,0);
}

input.addEventListener('scroll', updateGutter);
input.addEventListener('input', update);
window.addEventListener('resize', updateGutter);
$('#try').onclick = () => setInput(sample.join('\n'));
$('#clear').onclick = () => setInput('');
input.onkeydown = event => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    input.form.requestSubmit();
  }
};

function edit(line) {
  const lines = input.value.split('\n');
  const start = lines.slice(0, line - 1).reduce((offset, s) => offset + s.length + 1, 0);
  input.focus({preventScroll:true});
  input.setSelectionRange(start, start + lines[line - 1].length);
  input.scrollTop = (line - 3) * parseFloat(getComputedStyle(input).lineHeight);
  input.scrollLeft = 0;
  input.scrollIntoView({block:'center'});
}

const columns = ['Identifier', 'Format', 'Listing', 'State', 'Year', 'Company type'];

function rowView(r) {
  const tr = element('tr');
  const identifier = element('td');
  const value = element('code', r.valid ? r.id : r.input);
  value.dir = 'ltr';
  identifier.append(value, element('small', 'Line ' + r.line + (r.kind === 'Unknown' ? '' : ' · ' + r.entity)));
  const status = element('td');
  status.append(element('span', r.valid ? 'Valid' : 'Invalid', 'status'));
  tr.append(identifier, status);
  if (!r.valid || r.kind === 'LLPIN') {
    const cell = element('td');
    cell.colSpan = 4;
    if (r.valid) {
      cell.append('Limited liability partnership', element('small',
        'State and year aren’t encoded in an LLPIN. Listing doesn’t apply.'));
    } else {
      tr.className = 'error';
      cell.className = 'issue';
      const fix = element('button', 'Edit line ' + r.line);
      fix.onclick = () => edit(r.line);
      cell.append(...r.errors.map(error => element('p', error)), fix);
    }
    tr.append(cell);
  } else {
    [r.listing, r.state, r.year, r.type].forEach((value, i) => {
      const td = element('td', value);
      td.dataset.label = columns[i + 2];
      tr.append(td);
    });
  }
  return tr;
}

function render() {
  const start = page * pageSize;
  const table = element('table');
  const header = table.createTHead().insertRow();
  header.append(...columns.map(col => element('th', col)));
  table.createTBody().append(...filtered.slice(start, start + pageSize).map(rowView));
  $('#list').replaceChildren(table);
  $('#pages').hidden = filtered.length <= pageSize;
  $('#prev').disabled = !page;
  $('#next').disabled = start + pageSize >= filtered.length;
  $('#pages span').textContent = number(start + 1) + '–' + number(Math.min(start + pageSize, filtered.length)) + ' of ' + number(filtered.length);
}

function focusResults() {
  $('#result-title').focus({preventScroll: true});
  results.scrollIntoView({block:'start'});
}

function buildFilters() {
  const valid = rows.filter(r => r.valid).length;
  const counts = {All: rows.length, Valid: valid, Invalid: rows.length - valid};
  const filters = $('.filters');
  filters.replaceChildren();
  for (const [name, count] of Object.entries(counts)) {
    const button = element('button', name + ' (' + number(count) + ')');
    button.disabled = count === 0;
    button.setAttribute('aria-pressed', name === 'All');
    button.onclick = () => {
      for (const b of filters.children) b.setAttribute('aria-pressed', b === button);
      filtered = name === 'All' ? rows : rows.filter(r => r.valid === (name === 'Valid'));
      page = 0;
      render();
    };
    filters.append(button);
  }
}

$('form').onsubmit = event => {
  event.preventDefault();
  if (!input.value.trim()) {
    $('#alert').textContent = 'Enter at least one CIN or LLPIN, or try sample data.';
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    return;
  }
  rows = filtered = checkBatch(input.value);
  page = 0;
  buildFilters();
  render();
  results.hidden = false;
  focusResults();
};

$('#next').onclick = () => { page++; render(); focusResults(); };
$('#prev').onclick = () => { page--; render(); focusResults(); };
$('#export').onclick = () => {
  const blob = new Blob(['\uFEFF', csv(filtered)], {type:'text/csv;charset=utf-8'});
  const a = element('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'cin-llpin-results.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};

for (const button of $('.switch').children) {
  button.onclick = () => {
    const llp = button.textContent === 'LLPIN';
    for (const item of $('.switch').children) item.setAttribute('aria-pressed', button === item);
    $('#cin').hidden = llp;
    $('#llpin').hidden = $('#llp-note').hidden = !llp;
  };
}
for (const [code, label] of Object.entries(types)) {
  $('#type-list').append(element('dt', code), element('dd', label));
}
$('#guide').onclick = () => $('dialog').showModal();
$('dialog button').onclick = () => $('dialog').close();
$('#theme').onclick = () => {
  const dark = document.documentElement.classList.toggle('dark');
  $('#theme use').setAttribute('href', dark ? '#sun' : '#moon');
  $('#theme').setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
};
update();
