/* Approved home composition only. Existing atmosphere and sound modules own their state. */
const quote = document.querySelector('.quote-window');
const read = quote?.querySelector('.quote-read');
const dialog = document.querySelector('#quote-dialog');
read?.addEventListener('click', () => {
  if (!dialog || dialog.open) return;
  const copy = dialog.querySelector('.quote-dialog-copy');
  copy.replaceChildren(quote.querySelector('blockquote').cloneNode(true), quote.querySelector('figcaption').cloneNode(true));
  dialog.showModal();
});
dialog?.addEventListener('close', () => {
  dialog.querySelector('.quote-dialog-copy').replaceChildren();
  read?.focus();
});
