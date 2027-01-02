// Toolbar popup: settings, plus a plain answer to "why is it not snowing?".
const DEFAULTS = { enabled: true, amount: 'normal', extras: true, scene: true, look: 'lanterns' }; // keep in sync with content.js
const LOOKS = { // what the two switches below control in each look
  village: ['A new window lights up every day until Christmas Eve', 'Tree, fairy lights and sleigh'],
  castle: ['A new window lights up every day until Christmas Eve', 'Floating candles and an owl'],
  stars: ['A new star lights up every day until Christmas Eve', 'This look has none'],
  ink: ['A new petal opens every day from 22 December', 'This look has none'],
  fireside: ['A new light on the garland every day until Christmas Eve', 'This look has none'],
  lanterns: ['A pagoda, a bridge and drifting lanterns', 'This look has none'],
  wave: ['One great wave and a small boat', 'This look has none'],
  blossom: ['A cherry tree and drifting petals', 'This look has none'],
  blackhole: ['A black hole with a slowly turning ring of light', 'This look has none'],
  temple: ['A mountain temple and drifting oil lamps', 'This look has none'],
  lighthouse: ['A lighthouse, a turning beam and a small ship', 'This look has none'],
  koi: ['A garden pond with three koi and fireflies', 'This look has none'],
};
const STATUS = {
  '': 'Running on this page.',
  disabled: 'Turned off.',
  chat: 'Resting. It only shows on a new, empty chat.',
  'no-composer': "Can't find ChatGPT's message box. ChatGPT may have changed its page.",
};
const $ = (id) => document.getElementById(id);

function show(settings) {
  $('enabled').checked = settings.enabled;
  $('extras').checked = settings.extras;
  $('scene').checked = settings.scene;
  for (const name of ['amount', 'look']) {
    const pick = document.querySelector(`[name="${name}"][value="${settings[name]}"]`);
    if (pick) pick.checked = true;
  }
  [$('scene-note').textContent, $('extras-note').textContent] = LOOKS[settings.look] || LOOKS.village;
  $('extras').disabled = !['village', 'castle'].includes(settings.look);
  $('amount').disabled = ['lanterns', 'wave', 'blossom', 'blackhole', 'temple', 'lighthouse', 'koi'].includes(settings.look); // no snow in these
  document.body.classList.toggle('off', !settings.enabled);
}

async function refreshStatus() {
  let text = 'Not running in this tab. Open chatgpt.com, or reload it if it is already open.';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const answer = await chrome.tabs.sendMessage(tab.id, { type: 'first-snow-status' });
    if (answer) text = STATUS[answer.reason ?? ''];
  } catch {} // no content script in this tab
  $('status').textContent = text;
}

async function save(patch) {
  await chrome.storage.local.set(patch);
  show(await chrome.storage.local.get(DEFAULTS));
  setTimeout(refreshStatus, 80); // let the page react first
}

$('enabled').addEventListener('change', (e) => save({ enabled: e.target.checked }));
$('extras').addEventListener('change', (e) => save({ extras: e.target.checked }));
$('scene').addEventListener('change', (e) => save({ scene: e.target.checked }));
$('amount').addEventListener('change', (e) => save({ amount: e.target.value }));
$('look').addEventListener('change', (e) => save({ look: e.target.value }));

chrome.storage.local.get(DEFAULTS).then(show);
refreshStatus();
