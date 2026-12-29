(function () {
  const $ = s => document.querySelector(s);
  const D = window.DEMO;
  const EQ = Object.fromEntries(D.EQUIPMENT.map(e => [e.id, e]));
  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const gbp = n => '£' + Number(n).toLocaleString('en-GB');
  const todayISO = D.today.toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
  const fmt = iso => { const d = new Date(iso); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };

  const STATUS = { new: 'New enquiry', credit: 'Credit check', agreement: 'Agreement sent', onhire: 'On hire', offhire_due: 'Off-hire due', returned: 'Returned', cancelled: 'Cancelled' };
  const PIPE = ['new', 'credit', 'agreement', 'onhire', 'offhire_due', 'returned'];
  const DOCS = [
    ['credit', 'Credit risk assessment', 'Basic + detailed check'],
    ['agreement', 'Hire agreement', 'Generated from template'],
    ['tcs', 'Terms & conditions', 'Signed by customer'],
    ['insurance', 'Insurance certificate', 'Cover for hire period'],
    ['payment', 'Proof of payment', 'Deposit / invoice'],
    ['pod', 'Proof of delivery', 'Signed on site'],
    ['offhire', 'Off-hire confirmation', 'Return & inspection']
  ];
  const DOCLABEL = { done: 'Received', pending: 'Pending', sent: 'E-sign sent', inprogress: 'In progress', expiring: 'Expiring', na: '—' };

  function pill(s) { return `<span class="pill s-${s}">${STATUS[s]}</span>`; }
  function tag(st) { return `<span class="tag ${st}">${DOCLABEL[st] || st}</span>`; }
  function itemsText(h) { return h.items.map(i => `${i.qty}× ${EQ[i.eq] ? EQ[i.eq].name.replace(/ \d.*/, '') : i.eq}`).join(', '); }
  function itemsQty(h) { return h.items.reduce((a, i) => a + i.qty, 0); }

  // ---- derived ----
  function reminders() {
    const out = [];
    D.HIRES.forEach(h => {
      if (h.status === 'offhire_due' && daysBetween(todayISO, h.end) < 0)
        out.push({ sev: 'red', icon: 'clock', t: 'Off-hire overdue', p: `${h.ref} · ${h.customer} ended ${Math.abs(daysBetween(todayISO, h.end))} day(s) ago`, id: h.id, when: 'Overdue' });
      else if (h.status === 'onhire' && daysBetween(todayISO, h.end) <= 3 && daysBetween(todayISO, h.end) >= 0)
        out.push({ sev: 'warn', icon: 'clock', t: 'Off-hire due soon', p: `${h.ref} · ${h.customer} ends ${fmt(h.end)}`, id: h.id, when: `${daysBetween(todayISO, h.end)}d` });
      if (['onhire', 'offhire_due'].includes(h.status) && daysBetween(todayISO, h.insuranceExpiry) <= 14)
        out.push({ sev: 'warn', icon: 'shield', t: 'Insurance expiring', p: `${h.customer} cover expires ${fmt(h.insuranceExpiry)}`, id: h.id, when: `${daysBetween(todayISO, h.insuranceExpiry)}d` });
      if (h.status === 'agreement' && h.docs.agreement === 'sent')
        out.push({ sev: 'blue', icon: 'pen', t: 'Agreement awaiting signature', p: `${h.ref} · ${h.customer} — sent for e-signature`, id: h.id, when: 'Chase' });
      if (!h.paid && ['onhire', 'offhire_due', 'returned'].includes(h.status))
        out.push({ sev: 'red', icon: 'pound', t: 'Payment outstanding', p: `${h.ref} · ${h.customer} — ${gbp(h.value)} unpaid`, id: h.id, when: 'Due' });
      if (h.status === 'new')
        out.push({ sev: 'blue', icon: 'inbox', t: 'New enquiry to review', p: `${h.ref} · ${h.customer} from website`, id: h.id, when: 'New' });
    });
    const rank = { red: 0, warn: 1, blue: 2 };
    return out.sort((a, b) => rank[a.sev] - rank[b.sev]);
  }
  function customers() {
    const m = {};
    D.HIRES.forEach(h => {
      const c = m[h.customer] || (m[h.customer] = { name: h.customer, contact: h.contact, email: h.email, hires: 0, active: 0, value: 0, insuranceExpiry: h.insuranceExpiry, credit: 'ok' });
      c.hires++; c.value += h.value;
      if (['onhire', 'offhire_due'].includes(h.status)) c.active++;
      if (h.status === 'credit') c.credit = 'checking';
      if (h.status === 'new') c.credit = 'new';
      if (new Date(h.insuranceExpiry) < new Date(c.insuranceExpiry)) c.insuranceExpiry = h.insuranceExpiry;
    });
    return Object.values(m);
  }
  function stats() {
    const H = D.HIRES;
    return {
      active: H.filter(h => ['onhire', 'offhire_due'].includes(h.status)).length,
      awaiting: H.filter(h => ['new', 'credit', 'agreement'].includes(h.status)).length,
      overdue: H.filter(h => h.status === 'offhire_due' && daysBetween(todayISO, h.end) < 0).length,
      expiring: H.filter(h => ['onhire', 'offhire_due'].includes(h.status) && daysBetween(todayISO, h.insuranceExpiry) <= 14).length,
      onhireValue: H.filter(h => ['onhire', 'offhire_due'].includes(h.status)).reduce((a, h) => a + h.value, 0)
    };
  }

  const ICON = {
    grid: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96 12 12l8.73-5.04M12 22V12"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"/>',
    chart: '<path d="M3 3v18h18M7 16V9M12 16V5M17 16v-7"/>',
    log: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    shield: '<path d="M12 2 4 6v6c0 5 3.5 8 8 10 4.5-2 8-5 8-10V6z"/>',
    pen: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    pound: '<path d="M18 7c0-2.2-1.8-4-4-4S10 4.8 10 7v4H7m0 0h8m-8 0v3c0 2-1 3-2 4h12"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', dl: '<path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>', menu: '<path d="M3 6h18M3 12h18M3 18h18"/>'
  };
  const svg = (k, cls) => `<svg viewBox="0 0 24 24" class="${cls || ''}">${ICON[k]}</svg>`;

  const NAV = [
    ['dashboard', 'Dashboard', 'grid'], ['hires', 'Hires', 'list'], ['reminders', 'Reminders', 'bell'],
    ['customers', 'Customers', 'users'], ['equipment', 'Equipment', 'box'], ['reports', 'Reports', 'chart'], ['audit', 'Activity log', 'log']
  ];

  // ---------------- views ----------------
  const V = {};
  V.dashboard = () => {
    const s = stats(), rem = reminders();
    const tiles = [
      ['Active hires', s.active, 'bl', 'box', gbp(s.onhireValue) + ' on hire'],
      ['Awaiting action', s.awaiting, 'or', 'inbox', 'new · credit · agreement'],
      ['Off-hire overdue', s.overdue, 'rd', 'clock', s.overdue ? 'needs chasing today' : 'all on track'],
      ['Docs expiring', s.expiring, 'wn', 'shield', 'insurance within 14 days']
    ].map(([l, v, c, i, d]) => `<div class="tile"><div class="lab"><span class="ic ${c}">${svg(i)}</span>${l}</div><div class="big">${v}</div><div class="d">${d}</div></div>`).join('');
    const pipeCounts = PIPE.filter(x => x !== 'returned').map(st => {
      const n = D.HIRES.filter(h => h.status === st).length;
      return `<div class="barrow"><span>${STATUS[st]}</span><div class="bartrack"><div class="barfill" style="width:${Math.min(100, n * 22 + 6)}%"></div></div><b style="text-align:right">${n}</b></div>`;
    }).join('');
    const remHtml = rem.slice(0, 6).map(r => remItem(r)).join('') || '<p class="muted">Nothing needs attention.</p>';
    const upcoming = D.HIRES.filter(h => ['onhire', 'offhire_due'].includes(h.status))
      .sort((a, b) => new Date(a.end) - new Date(b.end)).slice(0, 5).map(h => {
        const dd = daysBetween(todayISO, h.end);
        return `<tr data-go="hire/${h.id}"><td class="cust">${esc(h.customer)}<div class="muted">${h.ref}</div></td><td data-label="Ends">${fmt(h.end)}</td><td data-label="Status">${dd < 0 ? `<span class="pill s-offhire_due">${Math.abs(dd)}d over</span>` : dd + 'd left'}</td></tr>`;
      }).join('');
    return `
    <div class="tiles">${tiles}</div>
    <div class="grid2">
      <div>
        <div class="card"><div class="hd"><h3>Upcoming off-hires</h3><a class="act" data-go="hires">View all hires →</a></div>
          <div class="bd"><table><thead><tr><th>Customer</th><th>Ends</th><th>Status</th></tr></thead><tbody>${upcoming}</tbody></table></div></div>
        <div class="card"><div class="hd"><h3>Hire pipeline</h3></div><div class="bd pad">${pipeCounts}</div></div>
      </div>
      <div class="card"><div class="hd"><h3>Needs attention</h3><a class="act" data-go="reminders">All reminders →</a></div><div class="bd pad">${remHtml}</div></div>
    </div>`;
  };

  function remItem(r) {
    const col = { red: 'rd', warn: 'wn', blue: 'bl' }[r.sev];
    return `<div class="remind" data-go="hire/${r.id}"><span class="ri ic ${col}">${svg(r.icon)}</span><div><b>${r.t}</b><p>${esc(r.p)}</p></div><span class="when" style="color:var(--${r.sev === 'red' ? 'red' : r.sev === 'warn' ? 'warn' : 'blue'})">${r.when}</span></div>`;
  }

  let hireFilter = 'all';
  V.hires = () => {
    const chips = [['all', 'All'], ...PIPE.map(s => [s, STATUS[s]])].map(([k, l]) =>
      `<button class="chip ${hireFilter === k ? 'on' : ''}" data-filter="${k}">${l}${k !== 'all' ? ` · ${D.HIRES.filter(h => h.status === k).length}` : ''}</button>`).join('');
    const list = D.HIRES.filter(h => hireFilter === 'all' || h.status === hireFilter)
      .sort((a, b) => new Date(b.created) - new Date(a.created));
    const rows = list.map(h => `<tr data-go="hire/${h.id}">
      <td class="cust">${esc(h.customer)}<div class="muted">${h.ref}</div></td>
      <td data-label="Equipment">${esc(itemsText(h))}<div class="muted">${itemsQty(h)} units</div></td>
      <td data-label="Period">${fmt(h.start)} – ${fmt(h.end)}</td><td data-label="Value">${gbp(h.value)}</td><td data-label="Status">${pill(h.status)}</td></tr>`).join('');
    return `<div class="filters">${chips}</div>
      <div class="card"><div class="bd"><table><thead><tr><th>Customer</th><th>Equipment</th><th>Hire period</th><th>Value</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  };

  V.hire = (id) => {
    const h = D.HIRES.find(x => x.id === id);
    if (!h) return '<p>Not found.</p>';
    const dd = daysBetween(todayISO, h.end);
    const curIdx = PIPE.indexOf(h.status);
    const tl = PIPE.map((st, i) => {
      const cls = i < curIdx ? 'done' : i === curIdx ? '' : 'future';
      return `<div class="tl ${cls}"><b>${STATUS[st]}</b><span>${i < curIdx ? 'Completed' : i === curIdx ? 'Current stage' : 'Upcoming'}</span></div>`;
    }).join('');
    const docs = DOCS.map(([k, label, sub]) => `<div class="docrow"><span class="di">${svg('doc')}</span><div><b>${label}</b><small>${sub}</small></div><span class="st">${tag(h.docs[k])}</span></div>`).join('');
    const items = h.items.map(i => `<div><span>${i.qty}× ${esc(EQ[i.eq].name)}</span><span>${gbp(EQ[i.eq].rate * i.qty)}/day</span></div>`).join('') +
      `<div><span>Estimated hire value</span><span>${gbp(h.value)}</span></div>`;
    return `<a class="back" data-go="hires">${svg('back')} Back to hires</a>
    <div class="topbar" style="margin-bottom:14px"><h1>${esc(h.customer)}</h1><span class="sub">${h.ref}</span> ${pill(h.status)}
      <div style="margin-left:auto;display:flex;gap:8px"><button class="btn sec sm">${svg('dl')} Export</button><button class="btn sm">${svg('pen')} Update status</button></div></div>
    <div class="detail">
      <div>
        <div class="card"><div class="hd"><h3>Documents</h3><span class="muted" style="margin-left:auto">${DOCS.filter(d => h.docs[d[0]] === 'done').length}/${DOCS.filter(d => h.docs[d[0]] !== 'na').length} complete</span></div><div class="bd pad"><div class="doclist">${docs}</div></div></div>
        <div class="card"><div class="hd"><h3>Notes</h3></div><div class="bd pad"><p style="margin:0;color:#334155">${esc(h.notes)}</p></div></div>
      </div>
      <div>
        <div class="card"><div class="hd"><h3>Hire details</h3></div><div class="bd pad">
          <dl class="kv">
            <dt>Contact</dt><dd>${esc(h.contact)}</dd>
            <dt>Email</dt><dd class="muted" style="font-weight:500">${esc(h.email)}</dd>
            <dt>Start</dt><dd>${fmt(h.start)}</dd>
            <dt>End</dt><dd>${fmt(h.end)} ${dd < 0 ? `<span class="pill s-offhire_due">${Math.abs(dd)}d over</span>` : ''}</dd>
            <dt>Owner</dt><dd>${esc(h.owner)}</dd>
            <dt>Insurance</dt><dd>${daysBetween(todayISO, h.insuranceExpiry) <= 14 ? '<span class="tag expiring">Expiring ' + fmt(h.insuranceExpiry) + '</span>' : fmt(h.insuranceExpiry)}</dd>
            <dt>Payment</dt><dd>${h.paid ? '<span class="tag done">Paid</span>' : '<span class="tag" style="color:var(--red)">Outstanding</span>'}</dd>
          </dl>
          <div class="lineitems" style="margin-top:14px">${items}</div>
        </div></div>
        <div class="card"><div class="hd"><h3>Progress</h3></div><div class="bd pad"><div class="timeline">${tl}</div></div></div>
      </div>
    </div>`;
  };

  V.reminders = () => {
    const rem = reminders();
    return `<div class="card"><div class="hd"><h3>Reminders & escalations</h3><span class="muted" style="margin-left:auto">auto-generated from hire data</span></div><div class="bd pad">${rem.map(remItem).join('') || '<p class="muted">Nothing needs attention.</p>'}</div></div>
    <p class="muted" style="margin-top:4px">In the live system these would also send automatic emails — off-hire reminders, insurance-expiry chases, unsigned-agreement nudges and overdue-payment alerts — so nothing is tracked by hand.</p>`;
  };

  V.customers = () => {
    const rows = customers().map(c => `<tr>
      <td class="cust">${esc(c.name)}<div class="muted">${esc(c.contact)}</div></td>
      <td data-label="Hires">${c.hires}</td><td data-label="Active">${c.active}</td><td data-label="Total value">${gbp(c.value)}</td>
      <td data-label="Insurance">${daysBetween(todayISO, c.insuranceExpiry) <= 14 ? '<span class="tag expiring">Exp ' + fmt(c.insuranceExpiry) + '</span>' : fmt(c.insuranceExpiry)}</td>
      <td data-label="Credit">${c.credit === 'ok' ? '<span class="tag done">Approved</span>' : c.credit === 'checking' ? '<span class="tag inprogress">Checking</span>' : '<span class="tag sent">New</span>'}</td></tr>`).join('');
    return `<div class="card"><div class="bd"><table><thead><tr><th>Customer</th><th>Hires</th><th>Active</th><th>Total value</th><th>Insurance</th><th>Credit</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  };

  V.equipment = () => {
    const rows = D.EQUIPMENT.map(e => {
      const avail = e.total - e.onHire - e.maint;
      const util = Math.round(e.onHire / e.total * 100);
      return `<tr><td class="cust">${esc(e.name)}<div class="muted">${e.cat} · ${gbp(e.rate)}/day</div></td>
        <td data-label="Total">${e.total}</td><td data-label="Available"><b style="color:var(--ok)">${avail}</b></td><td data-label="On hire">${e.onHire}</td><td data-label="Maint.">${e.maint || '—'}</td>
        <td data-label="Utilisation" style="width:150px"><div class="bartrack"><div class="barfill ${util > 80 ? '' : 'bl'}" style="width:${util}%"></div></div><div class="util">${util}% utilised</div></td></tr>`;
    }).join('');
    return `<div class="card"><div class="bd"><table><thead><tr><th>Equipment</th><th>Total</th><th>Available</th><th>On hire</th><th>Maint.</th><th>Utilisation</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  };

  V.reports = () => {
    const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const hiresM = [6, 9, 8, 12, 14, 11];
    const revM = [5.2, 7.1, 6.4, 9.8, 11.3, 8.9];
    const maxH = Math.max(...hiresM);
    const col = (v, max, label, disp) => `<div class="col"><span class="v">${disp}</span><div class="bar" style="height:${Math.max(4, v / max * 100)}%"></div><small>${label}</small></div>`;
    const util = D.EQUIPMENT.map(e => { const u = Math.round(e.onHire / e.total * 100); return `<div class="barrow"><span>${esc(e.name.replace(/ \d.*/, ''))}</span><div class="bartrack"><div class="barfill ${u > 80 ? '' : 'bl'}" style="width:${u}%"></div></div><b style="text-align:right">${u}%</b></div>`; }).join('');
    return `<div class="grid2">
      <div class="card"><div class="hd"><h3>Hires per month</h3><button class="btn sec sm" style="margin-left:auto">${svg('dl')} Export</button></div><div class="bd pad"><div class="chart">${hiresM.map((v, i) => col(v, maxH, months[i], v)).join('')}</div></div></div>
      <div class="card"><div class="hd"><h3>Revenue (£k)</h3></div><div class="bd pad"><div class="chart">${revM.map((v, i) => col(v, Math.max(...revM), months[i], '£' + v + 'k')).join('')}</div></div></div>
    </div>
    <div class="card"><div class="hd"><h3>Equipment utilisation</h3></div><div class="bd pad">${util}</div></div>`;
  };

  V.audit = () => {
    const rows = D.AUDIT.map(a => `<div class="auditrow"><span class="who">${esc(a.who)}</span><span>${esc(a.what)}</span><span class="tm">${esc(a.t)}</span></div>`).join('');
    return `<div class="card"><div class="hd"><h3>Activity log</h3><button class="btn sec sm" style="margin-left:auto">${svg('dl')} Export</button></div><div class="bd pad">${rows}</div></div>`;
  };

  const TITLES = {
    dashboard: ['Dashboard', 'Crane Pad Hire operations overview'],
    hires: ['Hires', 'Every hire from enquiry to return'],
    hire: ['Hire', ''], reminders: ['Reminders', 'What needs chasing'],
    customers: ['Customers', 'Accounts, credit and insurance'],
    equipment: ['Equipment', 'Stock, availability and utilisation'],
    reports: ['Reports', 'Performance at a glance'], audit: ['Activity log', 'Full audit trail']
  };

  function render() {
    const hash = (location.hash.slice(1) || 'dashboard');
    const [view, arg] = hash.split('/');
    const fn = V[view] || V.dashboard;
    $('#nav').innerHTML = NAV.map(([k, l, i]) => {
      const c = k === 'reminders' ? reminders().length : k === 'hires' ? D.HIRES.length : 0;
      return `<a data-go="${k}" class="${view === k ? 'on' : ''}">${svg(i)}${l}${c ? `<span class="count">${c}</span>` : ''}</a>`;
    }).join('');
    const [t, sub] = TITLES[view] || TITLES.dashboard;
    const showTop = view !== 'hire';
    $('#main').innerHTML =
      (showTop ? `<div class="topbar"><button class="burger" id="burger">${svg('menu')}</button><div><h1>${t}</h1><div class="sub">${sub}</div></div>
        ${view === 'hires' || view === 'customers' ? `<div class="search">${svg('search')}<input placeholder="Search ${view}…" id="q"></div>` : ''}
        ${view === 'hires' ? `<button class="btn" style="margin-left:${view === 'hires' ? '10px' : 'auto'}">${svg('plus')} New hire</button>` : ''}</div>` : '')
      + fn(arg);
    const b = $('#burger'); if (b) b.onclick = () => $('#side').classList.add('open');
    window.scrollTo(0, 0);
  }

  // search (client-side filter for hires/customers tables)
  document.addEventListener('input', e => {
    if (e.target.id !== 'q') return;
    const q = e.target.value.toLowerCase();
    document.querySelectorAll('#main tbody tr').forEach(tr => {
      tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });
  document.addEventListener('click', e => {
    const go = e.target.closest('[data-go]');
    if (go) { location.hash = go.dataset.go; $('#side').classList.remove('open'); return; }
    const f = e.target.closest('[data-filter]');
    if (f) { hireFilter = f.dataset.filter; render(); return; }
    if (e.target.closest('.scrim')) $('#side').classList.remove('open');
  });
  window.addEventListener('hashchange', render);

  // ---------------- login gate ----------------
  function mountApp() {
    document.body.innerHTML = `
      <div class="demo-bar">Demo environment · sample data, fictional customers · <b>not a live system</b></div>
      <div class="app">
        <aside class="side" id="side">
          <div class="brand"><span class="m"></span><div>Crane Pad Hire<small>Operations</small></div></div>
          <nav id="nav"></nav>
          <div class="who"><span class="av">OM</span><div><b>Olivia M.</b><span>Hire administrator</span></div><button class="out" data-logout title="Sign out">${svg('back')}</button></div>
        </aside>
        <main class="main" id="main"></main>
      </div>`;
    render();
    document.querySelector('[data-logout]').onclick = () => { sessionStorage.removeItem('cph'); location.hash = ''; showLogin(); };
  }
  function showLogin() {
    document.body.innerHTML = `
      <div class="demo-bar">Demo environment · sample data, fictional customers · <b>not a live system</b></div>
      <div class="login"><form class="box" id="lf">
        <div class="logo"><span class="m"></span>Crane Pad <span>Hire</span></div>
        <h1>Operations sign-in</h1><p class="sub">Hire management demo for Crane Pad Hire Ltd</p>
        <label>Email</label><input id="le" type="email" value="demo@cranepadhire.co.uk" autocomplete="username">
        <label>Password</label><input id="lp" type="password" value="demo1234" autocomplete="current-password">
        <button class="go" type="submit">Sign in</button>
        <div class="hint">Demo access — any details work. Pre-filled: <b>demo@cranepadhire.co.uk</b> / <b>demo1234</b></div>
      </form></div>`;
    document.getElementById('lf').onsubmit = ev => { ev.preventDefault(); sessionStorage.setItem('cph', '1'); if (!location.hash) location.hash = 'dashboard'; mountApp(); };
  }

  if (sessionStorage.getItem('cph')) mountApp(); else showLogin();
})();
