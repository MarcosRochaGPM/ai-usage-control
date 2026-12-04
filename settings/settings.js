const startup = document.getElementById('start-with-windows');
const feedback = document.getElementById('feedback');
let savedState = false;

async function loadStartupSetting() {
  try {
    savedState = await window.startupSettings.read();
    startup.checked = savedState;
    startup.disabled = false;
  } catch {
    feedback.textContent = 'Could not read the startup preference.';
  }
}

startup.addEventListener('change', async () => {
  const requested = startup.checked;
  const wasFocused = document.activeElement === startup;
  startup.disabled = true;
  feedback.textContent = '';

  try {
    savedState = await window.startupSettings.write(requested);
    feedback.textContent = savedState === requested
      ? (savedState ? 'Startup enabled.' : 'Startup disabled.')
      : 'Windows did not apply the change.';
  } catch {
    feedback.textContent = 'Could not save the change.';
  } finally {
    startup.checked = savedState;
    startup.disabled = false;
    if (wasFocused) startup.focus();
  }
});

void loadStartupSetting();
