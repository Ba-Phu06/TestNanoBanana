/** Accessible native <dialog closedby="any"> modal controller with preset pre-fill and fallback. */

export function initModals() {
  const dialog = document.getElementById('booking-dialog');
  if (!dialog) return () => {};

  const tabs = Array.from(dialog.querySelectorAll('[data-tab]'));
  const examPanel = document.getElementById('panel-exam');
  const preorderPanel = document.getElementById('panel-preorder');
  const submitBtn = document.getElementById('dialog-submit');
  const form = document.getElementById('modal-form');
  const feedback = document.getElementById('form-feedback');
  const dateInput = form.querySelector('input[name="date"]');

  let activeMode = 'exam';

  if (dateInput) {
    const nextWeek = new Date(Date.now() + 7 * 86400000);
    dateInput.value = nextWeek.toISOString().slice(0, 10);
  }

  function setMode(mode) {
    activeMode = mode === 'preorder' ? 'preorder' : 'exam';
    const isExam = activeMode === 'exam';
    examPanel.hidden = !isExam;
    preorderPanel.hidden = isExam;
    submitBtn.textContent = isExam ? 'Confirm Eye Exam' : 'Reserve AirFrame 01';
    feedback.hidden = true;

    for (const tab of tabs) {
      const selected = tab.dataset.tab === activeMode;
      tab.classList.toggle('is-active', selected);
      tab.setAttribute('aria-selected', String(selected));
    }
  }

  function openModal(mode, preset = {}) {
    setMode(mode);
    if (preset.finish && form.elements.finish) form.elements.finish.value = preset.finish;
    if (preset.lens && form.elements.lens) form.elements.lens.value = preset.lens;
    if (preset.studio && form.elements.studio) form.elements.studio.value = preset.studio;
    if (!dialog.open) dialog.showModal();
  }

  for (const btn of document.querySelectorAll('[data-open-modal]')) {
    btn.addEventListener('click', () => openModal(btn.dataset.openModal));
  }

  for (const btn of dialog.querySelectorAll('[data-close-modal]')) {
    btn.addEventListener('click', () => dialog.close());
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => setMode(tab.dataset.tab));
  }

  // Fallback light-dismiss for browsers without native HTMLDialogElement.closedBy
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY && event.clientY <= rect.bottom &&
        rect.left <= event.clientX && event.clientX <= rect.right;
      if (!inside) dialog.close();
    });
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = form.elements.fullName.value.trim();
    const email = form.elements.email.value.trim();
    if (!name || !email || !email.includes('@')) {
      feedback.textContent = 'Please enter your full name and a valid email address.';
      feedback.classList.add('is-error');
      feedback.hidden = false;
      return;
    }

    feedback.classList.remove('is-error');
    if (activeMode === 'exam') {
      const studioText = form.elements.studio.selectedOptions[0].textContent;
      const dateVal = form.elements.date.value || 'your chosen date';
      feedback.textContent = `Eye exam requested for ${name} at ${studioText} on ${dateVal}. Confirmation sent to ${email}.`;
    } else {
      const finishText = form.elements.finish.selectedOptions[0].textContent;
      const lensText = form.elements.lens.selectedOptions[0].textContent;
      feedback.textContent = `AirFrame 01 (${finishText}, ${lensText}) pre-order reserved for ${name}. Order details sent to ${email}.`;
    }
    feedback.hidden = false;
  });

  return openModal;
}
