const startup = document.getElementById('start-with-windows');
const feedback = document.getElementById('feedback');
let savedState = false;

async function loadStartupSetting() {
  try {
    savedState = await window.startupSettings.read();
    startup.checked = savedState;
    startup.disabled = false;
  } catch {
    feedback.textContent = 'Não foi possível ler a configuração de inicialização.';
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
      ? (savedState ? 'Inicialização ativada.' : 'Inicialização desativada.')
      : 'O Windows não aplicou a alteração.';
  } catch {
    feedback.textContent = 'Não foi possível salvar a alteração.';
  } finally {
    startup.checked = savedState;
    startup.disabled = false;
    if (wasFocused) startup.focus();
  }
});

void loadStartupSetting();
