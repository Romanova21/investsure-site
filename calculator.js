/* Investsure Financial Inc. — Canadian mortgage calculator.
   Rules implemented (as of December 2026; estimates only, not a quote or approval):
   - Fixed-rate mortgages in Canada compound semi-annually (Interest Act): periodic rate i = (1 + r/2)^(2/n) - 1.
   - Payment frequencies: monthly 12, semi-monthly 24, bi-weekly 26, weekly 52; accelerated = monthly payment / 2 (or / 4).
   - Minimum down payment: 5% of the first $500,000 + 10% of the part from $500,000 to $1,499,999; 20% from $1,500,000.
   - Mortgage default insurance (CMHC / Sagen / Canada Guaranty) when down payment < 20%:
       5–9.99% down → 4.00%, 10–14.99% → 3.10%, 15–19.99% → 2.80% of the loan; premium is added to the mortgage.
       Insured amortization: up to 25 years, or 30 years for first-time buyers and newly built homes.
       Provincial sales tax on the premium applies in Ontario, Quebec and Saskatchewan (paid at closing); Ontario 8%.
   - Qualifying (stress-test) rate: the greater of contract rate + 2% and 5.25%.
   - Land transfer tax: Manitoba brackets (0 / 0.5 / 1 / 1.5 / 2%); Ontario brackets with first-time rebate up to $4,000,
     Toronto municipal tax of the same shape with rebate up to $4,475; Alberta has no land transfer tax, only registration fees.
   Pure functions are exported for tests; the DOM part runs only in a browser. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.InvestsureCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FREQ = {
    monthly: { n: 12, accel: false, label: 'Monthly' },
    semimonthly: { n: 24, accel: false, label: 'Semi-monthly' },
    biweekly: { n: 26, accel: false, label: 'Bi-weekly' },
    biweeklyAccel: { n: 26, accel: true, label: 'Accelerated bi-weekly' },
    weekly: { n: 52, accel: false, label: 'Weekly' },
    weeklyAccel: { n: 52, accel: true, label: 'Accelerated weekly' }
  };

  function periodicRate(annualPct, n) {
    var r = annualPct / 100;
    return Math.pow(1 + r / 2, 2 / n) - 1;
  }

  function levelPayment(principal, annualPct, years, n) {
    var i = periodicRate(annualPct, n);
    var N = Math.round(years * n);
    if (i === 0) return principal / N;
    return principal * i / (1 - Math.pow(1 + i, -N));
  }

  /* Payment for a frequency; accelerated = monthly / 2 or / 4 paid more often. */
  function paymentFor(principal, annualPct, years, freqKey) {
    var f = FREQ[freqKey];
    if (f.accel) {
      var monthly = levelPayment(principal, annualPct, years, 12);
      return f.n === 26 ? monthly / 2 : monthly / 4;
    }
    return levelPayment(principal, annualPct, years, f.n);
  }

  /* Simulate the loan period by period. Returns interest paid and balance after `periods`, and the full payoff length. */
  function simulate(principal, annualPct, payment, n, periods) {
    var i = periodicRate(annualPct, n);
    var bal = principal, interest = 0, paid = 0, k = 0;
    var atTerm = null;
    var maxK = n * 60; /* safety: 60 years */
    while (bal > 0.005 && k < maxK) {
      var int = bal * i;
      var pr = Math.min(payment - int, bal);
      if (pr <= 0) break; /* payment does not cover interest */
      bal -= pr; interest += int; paid += pr + int; k++;
      if (k === periods) atTerm = { interest: interest, principal: paid - interest, balance: bal };
    }
    if (atTerm === null) atTerm = { interest: interest, principal: paid - interest, balance: Math.max(bal, 0) };
    return { atTerm: atTerm, totalInterest: interest, periodsToPayoff: k, yearsToPayoff: k / n };
  }

  function minDownPayment(price) {
    if (price >= 1500000) return price * 0.20;
    if (price <= 500000) return price * 0.05;
    return 500000 * 0.05 + (price - 500000) * 0.10;
  }

  function insurancePremiumRate(downPct) {
    if (downPct >= 20) return 0;
    if (downPct >= 15) return 2.80;
    if (downPct >= 10) return 3.10;
    if (downPct >= 5) return 4.00;
    return null; /* below minimum */
  }

  function premiumTax(province) {
    return province === 'ON' ? 0.08 : province === 'QC' ? 0.09 : province === 'SK' ? 0.06 : 0;
  }

  function qualifyingRate(contractPct) {
    return Math.max(contractPct + 2, 5.25);
  }

  function bracketTax(value, brackets) {
    /* brackets: [[upTo, rate], ...] with last upTo = Infinity */
    var tax = 0, prev = 0;
    for (var b = 0; b < brackets.length; b++) {
      var upTo = brackets[b][0], rate = brackets[b][1];
      if (value > prev) tax += (Math.min(value, upTo) - prev) * rate;
      prev = upTo;
      if (value <= upTo) break;
    }
    return tax;
  }

  var MB = [[30000, 0], [90000, 0.005], [150000, 0.01], [200000, 0.015], [Infinity, 0.02]];
  var ON = [[55000, 0.005], [250000, 0.01], [400000, 0.015], [2000000, 0.02], [Infinity, 0.025]];
  var TO = [[55000, 0.005], [250000, 0.01], [400000, 0.015], [2000000, 0.02], [3000000, 0.025], [4000000, 0.035], [5000000, 0.045], [10000000, 0.055], [20000000, 0.065], [Infinity, 0.075]];

  function landTransferTax(price, province, opts) {
    opts = opts || {};
    var items = [];
    if (province === 'MB') {
      items.push({ label: 'Manitoba land transfer tax', amount: bracketTax(price, MB) });
      items.push({ label: 'Land titles registration fee (approx.)', amount: 70, approx: true });
    } else if (province === 'ON') {
      var prov = bracketTax(price, ON);
      if (opts.firstTime) prov = Math.max(0, prov - 4000);
      items.push({ label: 'Ontario land transfer tax' + (opts.firstTime ? ' (after first-time rebate)' : ''), amount: prov });
      if (opts.toronto) {
        var city = bracketTax(price, TO);
        if (opts.firstTime) city = Math.max(0, city - 4475);
        items.push({ label: 'Toronto municipal land transfer tax' + (opts.firstTime ? ' (after rebate)' : ''), amount: city });
      }
    } else if (province === 'AB') {
      /* Alberta: no land transfer tax; Land Titles registration fees — transfer $50 + $5 per $5,000 of value;
         mortgage $50 + $1.50 per $5,000 of principal (2026 schedule; confirm on closing). */
      var transfer = 50 + Math.ceil(price / 5000) * 5;
      var mortgage = 50 + Math.ceil((opts.mortgage || 0) / 5000) * 1.5;
      items.push({ label: 'Alberta transfer registration fee (approx.)', amount: transfer, approx: true });
      items.push({ label: 'Alberta mortgage registration fee (approx.)', amount: mortgage, approx: true });
    }
    var total = 0;
    for (var k = 0; k < items.length; k++) total += items[k].amount;
    return { items: items, total: total };
  }

  function compute(input) {
    var price = +input.price || 0;
    var down = +input.down || 0;
    var rate = +input.rate || 0;
    var amort = +input.amortization || 25;
    var term = +input.term || 5;
    var freq = FREQ[input.frequency] ? input.frequency : 'monthly';
    var province = input.province || 'MB';
    var firstTime = !!input.firstTime;
    var notes = [], warnings = [];

    var downPct = price > 0 ? down / price * 100 : 0;
    var minDown = minDownPayment(price);
    if (price > 0 && down < minDown - 0.5) warnings.push('Minimum down payment for this price is ' + money(minDown) + ' (' + pct(minDown / price * 100) + ').');
    if (price >= 1500000 && downPct < 20) warnings.push('Homes of $1,500,000 and more need at least 20% down and cannot be insured.');

    var base = Math.max(price - down, 0);
    var premRate = insurancePremiumRate(downPct);
    var insured = premRate !== null && premRate > 0 && price < 1500000;
    var premium = insured ? base * premRate / 100 : 0;
    var premTax = insured ? premium * premiumTax(province) : 0;
    if (insured) {
      var maxAmort = firstTime ? 30 : 25;
      if (amort > maxAmort) { warnings.push('Insured mortgages are limited to ' + maxAmort + ' years of amortization' + (firstTime ? ' for first-time buyers and new builds' : '') + '; calculated with ' + maxAmort + ' years.'); amort = maxAmort; }
      notes.push('Mortgage default insurance premium ' + pct(premRate) + ' of the loan (' + money(premium) + ') is added to the mortgage.');
      if (premTax > 0) notes.push('Provincial sales tax on the premium (' + money(premTax) + ') is paid at closing, not financed.');
    } else if (downPct >= 20 && amort > 30) {
      notes.push('Amortizations over 30 years are offered by few lenders; most uninsured mortgages are 30 years or less.');
    }

    var principal = base + premium;
    var f = FREQ[freq];
    var pay = paymentFor(principal, rate, amort, freq);
    var sim = simulate(principal, rate, pay, f.n, Math.round(term * f.n));
    var monthlyEquivalent = pay * f.n / 12;

    var qRate = qualifyingRate(rate);
    var qPay = paymentFor(principal, qRate, amort, freq);

    var ltt = landTransferTax(price, province, { firstTime: firstTime, toronto: !!input.toronto, mortgage: principal });

    return {
      price: price, down: down, downPct: downPct, minDown: minDown,
      base: base, insured: insured, premiumRate: premRate || 0, premium: premium, premiumTax: premTax,
      principal: principal, rate: rate, amortization: amort, term: term, frequency: freq, frequencyLabel: f.label,
      payment: pay, monthlyEquivalent: monthlyEquivalent,
      termInterest: sim.atTerm.interest, termPrincipal: sim.atTerm.principal, balanceAtTerm: sim.atTerm.balance,
      totalInterest: sim.totalInterest, yearsToPayoff: sim.yearsToPayoff,
      qualifyingRate: qRate, qualifyingPayment: qPay,
      landTransfer: ltt, cashToClose: down + premTax + ltt.total,
      notes: notes, warnings: warnings
    };
  }

  /* Yearly schedule for the table. */
  function schedule(principal, annualPct, payment, n, maxYears) {
    var i = periodicRate(annualPct, n);
    var bal = principal, rows = [], year = 1, yi = 0, yp = 0, k = 0;
    while (bal > 0.005 && year <= (maxYears || 40)) {
      var int = bal * i, pr = Math.min(payment - int, bal);
      if (pr <= 0) break;
      bal -= pr; yi += int; yp += pr; k++;
      if (k % n === 0 || bal <= 0.005) { rows.push({ year: year, interest: yi, principal: yp, balance: Math.max(bal, 0) }); year++; yi = 0; yp = 0; }
    }
    return rows;
  }

  function money(v) { return '$' + (Math.round(v * 100) / 100).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function money0(v) { return '$' + Math.round(v).toLocaleString('en-CA'); }
  function pct(v) { return (Math.round(v * 100) / 100).toLocaleString('en-CA', { maximumFractionDigits: 2 }) + '%'; }

  return { FREQ: FREQ, periodicRate: periodicRate, levelPayment: levelPayment, paymentFor: paymentFor, simulate: simulate,
    minDownPayment: minDownPayment, insurancePremiumRate: insurancePremiumRate, qualifyingRate: qualifyingRate,
    landTransferTax: landTransferTax, compute: compute, schedule: schedule, money: money, money0: money0, pct: pct };
});
