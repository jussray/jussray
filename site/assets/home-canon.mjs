/* Approved home composition only. Existing atmosphere and sound modules own their state. */
export function formatHomeDate(iso, locale, timeZone) {
  const date = new Date(iso);
  if (!Number.isFinite(+date)) return '';
  return new Intl.DateTimeFormat(locale, {month:'short', day:'numeric', year:'numeric', ...(timeZone ? {timeZone} : {})}).format(date);
}
function mountHomeDate() {
  const source = document.querySelector('.local-environment time');
  const target = document.querySelector('#home-date');
  if (!source || !target) return;
  const sync = () => {
    target.dateTime = source.dateTime;
    target.lang = source.lang || document.documentElement.lang;
    target.textContent = formatHomeDate(source.dateTime, target.lang);
  };
  sync();
  new MutationObserver(sync).observe(source, {attributes:true, attributeFilter:['datetime','lang']});
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mountHomeDate,{once:true}); else mountHomeDate();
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

}
