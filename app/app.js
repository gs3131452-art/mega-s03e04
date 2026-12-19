import { fetchIncidents, ack } from './api.js';

const list = document.querySelector('.list');
const status = document.querySelector('#status');
const loader = document.querySelector('[data-testid="loader"]');
const clock = new Intl.DateTimeFormat(undefined, {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
});
const acknowledged = new Set();
let fetching = false;

function makeRow(incident) {
  const { id, severity, service, region, summary, openedAt } = incident;
  const row = document.createElement('li');
  row.dataset.testid = 'incident-row';
  row.dataset.id = id;
  row.className = 'row ' + severity;
  row.innerHTML = '<span class="id"></span><span class="sev"></span><span class="what"></span><time></time><button data-testid="ack">Ack</button>';
  row.querySelector('.id').textContent = id;
  row.querySelector('.sev').textContent = severity;
  row.querySelector('.what').textContent = [service, region, summary].join(' · ');
  const time = row.querySelector('time');
  time.dateTime = openedAt;
  time.textContent = clock.format(new Date(openedAt));
  const button = row.querySelector('button');
  function mark() {
    const badge = document.createElement('strong');
    badge.dataset.testid = 'acked';
    badge.textContent = 'Acked';
    button.replaceWith(badge);
  }
  if (acknowledged.has(id)) mark();
  button.onclick = async () => {
    button.disabled = true;
    try {
      await ack(id);
      acknowledged.add(id);
      mark();
    } catch {
      button.disabled = false;
      button.textContent = 'Retry Ack';
    }
  };
  return row;
}

const bar = document.querySelector('[data-testid="new-bar"]');
let latest = [];
bar.onclick = () => display(latest);

function display(incidents) {
  const existing = new Map(Array.from(list.children, row => [row.dataset.id, row]));
  incidents.forEach((incident, index) => {
    const row = existing.get(String(incident.id)) ?? makeRow(incident);
    if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
  });
  while (list.children.length > incidents.length) list.lastChild.remove();
  loader.remove();
  bar.hidden = true;
  status.textContent = incidents.length ? '' : 'No incidents tonight.';
  if (!incidents.length) status.dataset.testid = 'empty';
  else delete status.dataset.testid;
}

async function refresh() {
  if (fetching) return;
  fetching = true;
  try {
    const { incidents } = await fetchIncidents();
    latest = incidents;
    if (!list.children.length) {
      display(latest);
    } else {
      const shown = new Set(Array.from(list.children, row => row.dataset.id));
      const count = latest.filter(item => !shown.has(String(item.id))).length;
      bar.textContent = count + ' new';
      bar.hidden = count === 0;
      status.textContent = '';
    }
  } catch {
    status.textContent = 'Could not refresh incidents. Retrying…';
  } finally {
    fetching = false;
  }
}

refresh();
setInterval(refresh, 2000);
