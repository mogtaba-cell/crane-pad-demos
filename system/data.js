/* Crane Pad Hire — Operations demo. Sample data only (fictional customers). */
window.DEMO = (function () {
  const today = new Date('2026-12-29T09:00:00');
  const D = (offsetDays) => { const d = new Date(today); d.setDate(d.getDate() + offsetDays); return d.toISOString().slice(0, 10); };

  // ---- Equipment / hire stock (based on the real product range) ----
  const EQUIPMENT = [
    { id: 'E-OP5', name: 'Hi-Viz Outrigger Pad 500×500×40mm', cat: 'Outrigger pads', total: 40, onHire: 12, maint: 2, rate: 9 },
    { id: 'E-OP6', name: 'Hi-Viz Outrigger Pad 600×600×40mm', cat: 'Outrigger pads', total: 48, onHire: 18, maint: 0, rate: 12 },
    { id: 'E-CP8', name: 'Premium Crane Pad 800×800×50mm', cat: 'Crane pads', total: 24, onHire: 8, maint: 1, rate: 18 },
    { id: 'E-CP10', name: 'Premium Crane Pad 1000×1000×50mm', cat: 'Crane pads', total: 20, onHire: 14, maint: 0, rate: 26 },
    { id: 'E-CP12', name: 'Premium Crane Pad 1200×1200×60mm', cat: 'Crane pads', total: 12, onHire: 6, maint: 0, rate: 38 },
    { id: 'E-SPL', name: 'Spreader Plate 1000×1000×40mm', cat: 'Spreader plates', total: 16, onHire: 10, maint: 1, rate: 22 },
    { id: 'E-GPM', name: 'Ground Protection Mat 2400×1200×12mm', cat: 'Ground protection', total: 30, onHire: 9, maint: 0, rate: 14 },
    { id: 'E-BOG', name: 'Heavy-Duty Bog Mat 3000×1000×60mm', cat: 'Ground protection', total: 18, onHire: 12, maint: 2, rate: 34 }
  ];

  // document checklist states: done | pending | sent | na
  const dc = (agreement, tcs, insurance, credit, payment, pod, offhire) =>
    ({ agreement, tcs, insurance, credit, payment, pod, offhire });

  // ---- Hires (the "request" record, adapted to hire lifecycle) ----
  // status: new | credit | agreement | onhire | offhire_due | returned | cancelled
  const HIRES = [
    {
      id: 'H-0055', ref: 'Hire 0055', customer: 'Wessex Concrete Pumping Ltd', contact: 'Darren Hale', email: 'd.hale@example.com',
      status: 'onhire', created: D(-21), start: D(-14), end: D(+2), value: 1180, owner: 'Olivia',
      items: [{ eq: 'E-SPL', qty: 10 }, { eq: 'E-CP10', qty: 4 }],
      docs: dc('done', 'done', 'expiring', 'done', 'done', 'done', 'pending'),
      insuranceExpiry: D(+5), paid: true,
      notes: 'Insurance certificate expires during hire — renewal requested from customer.'
    },
    {
      id: 'H-0054', ref: 'Hire 0054', customer: 'Mendip Plant Co', contact: 'Sue Francis', email: 's.francis@example.com',
      status: 'credit', created: D(-2), start: D(+4), end: D(+25), value: 940, owner: 'Olivia',
      items: [{ eq: 'E-CP12', qty: 4 }, { eq: 'E-OP6', qty: 6 }],
      docs: dc('pending', 'pending', 'pending', 'inprogress', 'pending', 'na', 'na'),
      insuranceExpiry: D(+200), paid: false,
      notes: 'Credit risk assessment running. New customer — no account history.'
    },
    {
      id: 'H-0053', ref: 'Hire 0053', customer: 'Brunel Access Hire', contact: 'Mark Reeves', email: 'm.reeves@example.com',
      status: 'agreement', created: D(-5), start: D(+1), end: D(+30), value: 1320, owner: 'Tom',
      items: [{ eq: 'E-OP6', qty: 12 }],
      docs: dc('sent', 'sent', 'done', 'done', 'pending', 'na', 'na'),
      insuranceExpiry: D(+120), paid: false,
      notes: 'Hire agreement + T&Cs sent for e-signature. Awaiting customer signature.'
    },
    {
      id: 'H-0052', ref: 'Hire 0052', customer: 'Severn Civils Ltd', contact: 'Gary Whitton', email: 'g.whitton@example.com',
      status: 'offhire_due', created: D(-24), start: D(-20), end: D(-1), value: 1570, owner: 'Olivia',
      items: [{ eq: 'E-CP8', qty: 4 }, { eq: 'E-GPM', qty: 6 }],
      docs: dc('done', 'done', 'done', 'done', 'done', 'done', 'pending'),
      insuranceExpiry: D(+95), paid: true,
      notes: 'Hire end date passed — off-hire collection to be confirmed.'
    },
    {
      id: 'H-0051', ref: 'Hire 0051', customer: 'Tyne Lifting Services', contact: 'Ian Dodds', email: 'i.dodds@example.com',
      status: 'offhire_due', created: D(-30), start: D(-26), end: D(-3), value: 760, owner: 'Tom',
      items: [{ eq: 'E-BOG', qty: 8 }],
      docs: dc('done', 'done', 'done', 'done', 'pending', 'done', 'pending'),
      insuranceExpiry: D(+60), paid: false,
      notes: 'OVERDUE: off-hire 3 days past end date and final payment outstanding.'
    },
    {
      id: 'H-0050', ref: 'Hire 0050', customer: 'Caledonian Steel Erectors', contact: 'Fiona Shaw', email: 'f.shaw@example.com',
      status: 'returned', created: D(-45), start: D(-40), end: D(-12), value: 2140, owner: 'Olivia',
      items: [{ eq: 'E-CP10', qty: 8 }, { eq: 'E-OP5', qty: 8 }],
      docs: dc('done', 'done', 'done', 'done', 'done', 'done', 'done'),
      insuranceExpiry: D(+30), paid: true,
      notes: 'Completed and returned. Equipment inspected and back in stock.'
    },
    {
      id: 'H-0056', ref: 'Hire 0056', customer: 'Pennine Crane Hire', contact: 'Rob Naylor', email: 'r.naylor@example.com',
      status: 'new', created: D(0), start: D(+7), end: D(+21), value: 880, owner: 'Unassigned',
      items: [{ eq: 'E-CP8', qty: 6 }],
      docs: dc('pending', 'pending', 'pending', 'pending', 'pending', 'na', 'na'),
      insuranceExpiry: D(+180), paid: false,
      notes: 'New enquiry from website. Needs review and credit check.'
    }
  ];

  const AUDIT = [
    { t: D(0) + ' 08:52', who: 'System', what: 'Reminder raised: off-hire overdue on Hire 0051 (Tyne Lifting Services)' },
    { t: D(0) + ' 08:40', who: 'Website', what: 'New hire enquiry received → Hire 0056 (Pennine Crane Hire)' },
    { t: D(-1) + ' 16:20', who: 'Olivia', what: 'Hire 0052 marked off-hire due — collection pending' },
    { t: D(-1) + ' 11:05', who: 'System', what: 'Reminder raised: insurance expiring in 6 days on Hire 0055' },
    { t: D(-2) + ' 14:33', who: 'Olivia', what: 'Hire 0054 credit risk assessment started' },
    { t: D(-3) + ' 09:15', who: 'Tom', what: 'Hire 0053 agreement + T&Cs sent for e-signature' },
    { t: D(-5) + ' 10:02', who: 'Tom', what: 'Hire 0053 created from enquiry' },
    { t: D(-12) + ' 15:44', who: 'Olivia', what: 'Hire 0050 returned, inspected and closed' }
  ];

  return { today, D, EQUIPMENT, HIRES, AUDIT };
})();
