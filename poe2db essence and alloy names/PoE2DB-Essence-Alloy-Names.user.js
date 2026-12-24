// ==UserScript==
// @name         PoE2DB Essence & Alloy Names
// @namespace    https://github.com/PyNoki/tampermonkey-scripts
// @version      1.0.0
// @description  Show the crafting currency for each visible essence and alloy effect in PoE2DB's modifier calculator.
// @match        https://poe2db.tw/*
// @match        https://www.poe2db.tw/*
// @grant        none
// @run-at       document-idle
// @noframes
// ==/UserScript==

(() => {
  'use strict';
  const canvas = document.getElementById('canvas');
  if (!canvas || document.getElementById('p2db-currency-style')) return;

  const style = document.createElement('style');
  style.id = 'p2db-currency-style';
  style.textContent = `
    #canvas .mod-title > .p2db-effect {
      display: grid;
      grid-template-columns: min(36%, 13rem) minmax(0, 1fr);
      align-items: center;
      gap: 3px 10px;
      padding: 2px 4px;
      overflow-wrap: anywhere;
    }
    #canvas .p2db-currency {
      color: #93e4ec;
      border-inline-start: 2px solid #429ba7;
      padding-inline-start: 7px;
      font: 600 13px/1.35 "Segoe UI", system-ui, sans-serif;
    }
    #canvas .p2db-currency.p2db-alloy {
      color: #ffda90;
      border-color: #ca994b;
    }
    @media (max-width: 540px) {
      #canvas .mod-title > .p2db-effect { grid-template-columns: minmax(0, 1fr); }
    }
  `;
  document.head.append(style);

  // Compare the full roll including its numbers. The detail table also has
  // hidden level badges and crafting tags which are not part of the roll.
  function rollKey(element) {
    const copy = element.cloneNode(true);
    copy.querySelectorAll('.badge, .d-none').forEach(el => el.remove());
    // Mustache joins multiple tag badges with commas in the table only.
    return copy.textContent.replace(/\s+/g, '').replace(/,+$/, '');
  }

  function labelRow(row) {
    const target = row.getAttribute('data-bs-target');
    if (!target?.startsWith('#')) return;
    const modal = document.getElementById(target.slice(1));
    // Additional tables can contain imported modifiers from other families.
    const table = modal?.querySelector('table.orig');
    if (!table) return;

    const sources = new Map();
    for (const tr of table.rows) {
      const item = tr.cells[1]?.querySelector('a.item_currency');
      const name = item?.textContent.trim();
      const roll = tr.cells[3]?.querySelector('.d-flex > div:first-child');
      if (!name || !roll) continue;
      const key = rollKey(roll);
      if (!key) continue;
      if (!sources.has(key)) sources.set(key, new Map());
      const alloy = /_Alloy$/i.test(item.getAttribute('href')) ||
        !!item.querySelector('img[src*="/Expedition2/"]');
      sources.get(key).set(name, alloy);
    }

    // A single weapon row can contain separate physical, fire, cold and
    // lightning effects. Only label the exact line that each currency grants.
    for (const line of row.querySelectorAll(':scope > span:not(.float-end, .badge, .p2db-effect)')) {
      const names = sources.get(rollKey(line));
      if (!names) continue;
      const label = document.createElement('span');
      label.className = 'p2db-currency';
      if ([...names.values()].every(Boolean)) label.classList.add('p2db-alloy');
      label.textContent = [...names.keys()].join(' / ');
      const effect = document.createElement('span');
      effect.append(...line.childNodes);
      line.classList.add('p2db-effect');
      // Keep the original keywords, badges and modal trigger intact. Native
      // Filter searches this row's text, so it also finds the currency name.
      line.append(label, ' ', effect);
    }
  }

  function labelCalculator() {
    for (const row of canvas.querySelectorAll(
      '.identifyessence > .mod-title, .identifyperfect_essence > .mod-title'
    )) labelRow(row);
  }

  // ModsView redraws the canvas on crafting changes. Our edits are deeper
  // inside the rows, so they never trigger this observer.
  new MutationObserver(labelCalculator).observe(canvas, {childList: true});
  labelCalculator();
})();
