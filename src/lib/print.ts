/**
 * Prints a single element in isolation by cloning it, together with the
 * page's stylesheets, into a hidden iframe. Avoids printing the app shell
 * and the duplicate pages that `position: fixed` print tricks produce.
 */
export function printElement(elementId: string, title = 'Prescription'): void {
  const source = document.getElementById(elementId);
  if (!source) return;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.tabIndex = -1;
  Object.assign(iframe.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    width: '0',
    height: '0',
    border: '0',
    visibility: 'hidden',
  });
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    return;
  }

  const styles = [...document.querySelectorAll('link[rel="stylesheet"], style')]
    .map((node) => node.outerHTML)
    .join('\n');

  doc.open();
  doc.write(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${title.replace(/</g, '&lt;')}</title>
    <base href="${document.baseURI}" />
    ${styles}
    <style>
      html, body { background: #fff !important; color: #0f172a; margin: 0; }
      .rx-document { max-width: none !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; padding: 0 !important; }
      @page { size: A4; margin: 14mm; }
    </style>
  </head>
  <body>${source.outerHTML}</body>
</html>`);
  doc.close();

  const cleanup = () => window.setTimeout(() => iframe.remove(), 500);
  win.addEventListener('afterprint', cleanup, { once: true });

  // Wait for stylesheets and fonts inside the iframe before printing.
  const ready = () => {
    const fonts = (doc as Document & { fonts?: FontFaceSet }).fonts;
    const go = () => {
      win.focus();
      win.print();
    };
    if (fonts?.ready) fonts.ready.then(go, go);
    else go();
  };
  if (doc.readyState === 'complete') window.setTimeout(ready, 150);
  else iframe.addEventListener('load', ready, { once: true });
}
