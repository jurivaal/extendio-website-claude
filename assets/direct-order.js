(() => {
  const form = document.querySelector('#order-enquiry');
  if (!form) return;
  const country = form.elements.country;
  const product = form.elements.product;
  const quantityInput = form.elements.quantity;
  const cartonReceipt = form.elements.cartonReceipt;
  const cartonReceiptField = form.querySelector('#order-carton-receipt');
  const postcode = form.elements.postcode;
  const postcodeField = form.querySelector('#order-postcode-field');
  const postcodeLabel = postcodeField.querySelector('[data-i18n]');
  const unit = form.querySelector('#order-unit');
  const localDeliveryCountries = { 'swabs-de': 'DE' };
  const sectionLinks = Array.from(document.querySelectorAll('a[href*="#"]')).filter(link => {
    const target = new URL(link.href);
    return target.origin === location.origin && target.pathname === location.pathname
      && !target.search && target.hash;
  });
  let countryChosen = false;
  let receiptProduct;
  let syncedSearch;
  const presets = document.createElement('div');
  presets.className = 'order-presets';
  presets.style.cssText = 'grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px;align-items:center';
  unit.after(presets);
  const summary = document.createElement('p');
  summary.setAttribute('aria-live', 'polite');
  form.appendChild(summary);
  const terms = () => {
    const t = I18N[document.documentElement.lang] || I18N.de;
    if (product.value === 'swabs') return t.local_swabs_desc;
    const quantity = Number(quantityInput.value);
    const money = value => value.toLocaleString(document.documentElement.lang, {minimumFractionDigits:2, maximumFractionDigits:2});
    if (product.value === 'swabs-de') {
      if (country.value !== localDeliveryCountries['swabs-de']) return t.swabs_de_country;
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99999) return t.local_swabs_de;
      const lang = document.documentElement.lang;
      const rate = quantity >= 10 ? 37 : quantity >= 5 ? 42 : 0;
      const packs = 420 * quantity;
      // Rounded once on the entire invoice. Small lots keep the approved gross price.
      const net = rate ? packs * rate : Math.round(21900 * quantity * 100 / 119);
      const gross = rate ? Math.round(net * 119 / 100) : 21900 * quantity;
      const eur = cents => (cents / 100).toLocaleString(lang === 'en' ? 'en-IE' : 'de-DE',
        { currency: 'EUR', style: 'currency' });
      const termsByLang = {
        de: [packs + ' Packungen à 200 Stück', 'netto je Packung', 'netto', 'MwSt.', 'inkl. MwSt.',
          'Zzgl. Versandkosten. Abholung in 22415 Hamburg nach Vereinbarung. Weiterverkauf nur in Deutschland. Menge, Gesamtpreis und Termin bestätigen wir vor Zahlung. Zahlungseingang vor Übergabe.',
          '10 Kartons kosten insgesamt 39,98 € weniger als 9.'],
        es: [packs + ' envases de 200 unidades', 'sin IVA por envase', 'sin IVA', 'IVA', 'con IVA',
          'Envío aparte. Recogida con cita previa en 22415 Hamburgo. Reventa solo en Alemania. Confirmamos cantidad, importe total y fecha antes del pago. Entrega tras recibir el pago.',
          '10 cajas cuestan en total 39,98 € menos que 9.'],
        en: [packs + ' packs of 200 swabs', 'net per pack', 'net', 'VAT', 'incl. VAT',
          'Shipping extra. Collection by arrangement in 22415 Hamburg. Resale in Germany only. We confirm quantities, final price and timing before payment. Funds must be received before handover.',
          '10 cartons cost €39.98 less in total than 9.']
      };
      const a = termsByLang[lang] || termsByLang.de;
      const unitRate = rate ? eur(rate) : (lang === 'en' ? '≈ €0.4382' : '≈ 0,4382 €');
      return a[0] + ' · ' + unitRate + ' ' + a[1] + ' · ' + eur(net) + ' ' + a[2] +
        ' + ' + eur(gross - net) + ' ' + a[3] + ' (19 %) = ' + eur(gross) + ' ' + a[4] + '. ' +
        (quantity === 9 ? a[6] + ' ' : '') + a[5];
    }
    const brush = ['mini', 'large'].includes(product.value);
    if (brush && quantity === 10 && country.value === 'ES') return t.brush_ten_price;
    if (brush && quantity === 100 && ['ES', 'DE'].includes(country.value)) return t.brush_hundred_price;
    const bulkNet = product.value === 'clips-bulk' ? ({24:24, 100:80})[quantity] : undefined;
    if (bulkNet !== undefined && country.value === 'ES') {
      return t.order_bulk_price.replace('{net}', money(bulkNet)).replace('{gross}', money(bulkNet * 1.21));
    }
    return t.brush_other;
  };
  const unitKey = () => ({'swabs-de':'order_unit_swabs_de', swabs:'order_unit_swabs', 'swabs-pack':'order_unit_swabs_pack',
    clips1:'order_unit_clips_set', clips2:'order_unit_clips_set', 'clips-bulk':'order_unit_clips'})[product.value] || 'order_unit_items';
  const refresh = ({ preserveSection = false } = {}) => {
    const t = I18N[document.documentElement.lang] || I18N.de;
    const deliveryCountry = localDeliveryCountries[product.value];
    const showReceipt = deliveryCountry === country.value;
    if (receiptProduct !== product.value) {
      cartonReceipt.value = '';
      receiptProduct = product.value;
    }
    cartonReceipt.options[1].textContent = t.order_carton_pickup;
    cartonReceipt.options[2].textContent = t.order_carton_shipping;
    cartonReceiptField.hidden = cartonReceipt.disabled = !showReceipt;
    postcodeField.hidden = postcode.disabled = showReceipt && cartonReceipt.value === 'pickup';
    postcode.pattern = showReceipt ? '(?!00)[0-9]{5}' : '[0-9]{5}';
    postcode.required = showReceipt && cartonReceipt.value === 'shipping';
    postcodeLabel.textContent = postcode.required ? t.order_postcode_required : t.order_postcode;
    unit.textContent = t[unitKey()];
    summary.textContent = terms();
    const selected = new URL(location.href);
    const shareableLot = ['swabs-de', 'clips-bulk'].includes(product.value);
    if (selected.searchParams.has('product') || shareableLot) {
      selected.searchParams.set('product', product.value);
      selected.searchParams.set('quantity', quantityInput.value);
      if (deliveryCountry) selected.searchParams.delete('country');
      else selected.searchParams.set('country', country.value);
      if (shareableLot && !preserveSection) selected.hash = 'order-enquiry';
      if (selected.href !== location.href) history.replaceState(null, '', selected);
    }
    syncedSearch = selected.search;
    sectionLinks.forEach(link => {
      link.href = selected.pathname + selected.search + link.hash;
    });
    presets.replaceChildren();
    const lotUnits = {
      swabs: t.order_boxes,
      'swabs-de': t.order_boxes_de,
      'clips-bulk': t.order_clips
    };
    const lotUnit = lotUnits[product.value];
    const choices = product.value === 'clips-bulk' ? [24, 100] : product.value === 'swabs-de' ? [1, 5, 10] : [1, 2, 3];
    if (lotUnit) {
      const label = document.createElement('span');
      label.textContent = t.order_choose_lot;
      presets.appendChild(label);
      choices.forEach(quantity => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn-ghost';
        button.style.cssText = 'border:1px solid currentColor;background:transparent;color:inherit;border-radius:999px;padding:8px 12px;font:inherit;cursor:pointer';
        button.textContent = product.value === 'swabs-de' ? quantity + ' × ' + lotUnit : quantity + ' ' + lotUnit;
        button.setAttribute('aria-pressed', String(Number(quantityInput.value) === quantity));
        button.addEventListener('click', () => { quantityInput.value = quantity; refresh(); });
        presets.appendChild(button);
      });
    }
  };
  const defaults = lang => { if (!countryChosen) country.value = lang === 'es' ? 'ES' : 'DE'; };
  const restoreSelection = () => {
    const params = new URLSearchParams(location.search);
    const requestedProduct = params.get('product');
    countryChosen = false;
    defaults(document.documentElement.lang);
    // Only recognised products and whole, positive quantities can prefill an enquiry.
    if (!Array.from(product.options).some(option => option.value === requestedProduct)) {
      product.selectedIndex = 0;
      quantityInput.value = 1;
      if (requestedProduct !== null) {
        const catalogue = new URL(location.href);
        ['product', 'quantity', 'country'].forEach(key => catalogue.searchParams.delete(key));
        if (catalogue.hash === '#order-enquiry') catalogue.hash = 'produkte';
        history.replaceState(null, '', catalogue);
      }
      return;
    }
    product.value = requestedProduct;
    const requestedCountry = localDeliveryCountries[requestedProduct] || params.get('country');
    if (['ES', 'DE'].includes(requestedCountry)) {
      country.value = requestedCountry;
      countryChosen = true;
    }
    const rawQuantity = Number(params.get('quantity'));
    // Preserve historical full-carton links that used retail-pack counts.
    const requestedQuantity = requestedProduct === 'swabs' && [240, 480, 720].includes(rawQuantity) ? rawQuantity / 240 : rawQuantity;
    quantityInput.value = Number.isInteger(requestedQuantity) && requestedQuantity >= 1 && requestedQuantity <= 99999 ? requestedQuantity : 1;
  };
  restoreSelection();
  window.addEventListener('popstate', () => {
    if (location.search === syncedSearch) return;
    restoreSelection();
    refresh({ preserveSection: true });
  });
  country.addEventListener('change', () => { countryChosen = true; refresh(); });
  product.addEventListener('input', () => {
    if (product.value === 'swabs-de') { country.value = 'DE'; countryChosen = true; }
  });
  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);
  document.addEventListener('extendio-language', e => { defaults(e.detail); refresh(); });
  document.querySelectorAll('[data-brush-pack]').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      if (!['mini', 'large'].includes(form.elements.product.value)) form.elements.product.value = 'mini';
      form.elements.quantity.value = link.dataset.brushPack;
      if (link.dataset.brushPack === '10') { country.value = 'ES'; countryChosen = true; }
      refresh();
      history.replaceState(null, '', location.pathname + location.search + '#order-enquiry');
      form.scrollIntoView({ block: 'center' });
      form.elements.product.focus({ preventScroll: true });
    });
  });
  document.querySelectorAll('[data-order-preset]').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      product.value = link.dataset.orderPreset;
      quantityInput.value = 1;
      country.value = 'DE';
      countryChosen = true;
      refresh();
      form.scrollIntoView({ block: 'center' });
      product.focus({ preventScroll: true });
    });
  });
  refresh();
  form.addEventListener('submit', e => e.preventDefault());
  document.querySelectorAll('[data-order-contact]').forEach(link => {
    link.addEventListener('click', e => {
      if (!form.reportValidity() || !['ES', 'DE'].includes(country.value)) { e.preventDefault(); return; }
      const t = I18N[document.documentElement.lang] || I18N.de;
      const requiredCountry = localDeliveryCountries[product.value];
      if (requiredCountry && country.value !== requiredCountry) {
        e.preventDefault();
        summary.textContent = terms();
        country.focus();
        return;
      }
      const productName = product.selectedOptions[0].textContent;
      const message = [t.order_intro, t.order_product + ': ' + productName,
        t.order_quantity + ': ' + quantityInput.value + ' (' + t[unitKey()] + ')',
        t.order_country + ': ' + country.selectedOptions[0].textContent, terms(),
        ...(!cartonReceipt.disabled && cartonReceipt.value ? [t.order_carton_receipt + ': ' + cartonReceipt.selectedOptions[0].textContent] : []),
        ...(!postcode.disabled && postcode.value ? [t.order_postcode_required + ': ' + postcode.value] : [])].join('\n');
      link.href = link.dataset.orderContact === 'whatsapp'
        ? 'https://wa.me/34634223898?text=' + encodeURIComponent(message)
        : 'mailto:extendio.es@gmail.com?subject=' + encodeURIComponent(t.mail_subject) + '&body=' + encodeURIComponent(message);
    });
  });
})();
