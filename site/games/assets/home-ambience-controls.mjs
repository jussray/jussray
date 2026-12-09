/* One audio owner for the company home and Games Hub. */
import { armRemembered, isOn, onAmbience, setAmbience, setVolume, storedVolume } from './ambience.mjs';
const button = document.querySelector('#sound, #ambient-toggle');
const volume = document.querySelector('#vol, #ambient-volume');
if (button) {
  button.title = 'On saves your choice here for 7 days. Off clears it.';
  const attr = button.id === 'sound' ? 'aria-checked' : 'aria-pressed';
  const status = button.querySelector('.sr-only');
  const render = on => {
    button.setAttribute(attr, String(on));
    if (status) status.textContent = on ? 'On' : 'Off';
  };
  render(isOn());
  onAmbience(render);
  if (volume) {
    volume.title = 'Volume is saved on this site for 7 days.';
    volume.value = Math.round(storedVolume() * 100);
    volume.addEventListener('input', () => setVolume(Number(volume.value) / 100));
  }
  button.addEventListener('click', async () => {
    try {
      const next = !isOn();
      if (!(await setAmbience(next))) render(isOn());
    } catch { render(isOn()); }
  });
  armRemembered();
}
