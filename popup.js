// Toolbar popup: settings, plus a plain answer to "why is it not snowing?".
const DEFAULTS = { enabled: true, amount: 'normal', extras: true, scene: true }; // keep in sync with content.js
const STATUS = {
  '': 'Snowing on this page.',
  disabled: 'Turned off.',
  chat: 'Resting. It only snows on a new, empty chat.',
  'no-composer': "Can't find ChatGPT's message box. ChatGPT may have changed its page.",
};
const $ = (id) => document.getElementById(id);

function show(settings) {
  $('enabled').checked = settings.enabled;
  $('extras').checked = settings.extras;
  $('scene').checked = settings.scene;
  const pick = document.querySelector(`[name="amount"][value="${settings.amount}"]`);
  if (pick) pick.checked = true;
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

chrome.storage.local.get(DEFAULTS).then(show);
refreshStatus();
