/* Investsure Financial Inc. — русские строки для скриптов (карточка быстрого расчёта на главной,
   страница калькулятора, сообщения движка calculator.js). Подключается перед calculator.js на каждой
   русской странице. Ключи те же, что в en.js и uk.js. Числа форматируются через toLocaleString("ru-RU"). */
(function(){
  /* формы множественного числа: pl(n, "год", "года", "лет") */
  function pl(n, one, few, many){
    var m10 = n % 10, m100 = n % 100;
    if(m10 === 1 && m100 !== 11) return one;
    if(m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }
  var years = function(n){ return n + " " + pl(n, "год", "года", "лет"); };

  window.I18N = {
    lang: "ru",
    locale: "ru-RU",

    /* строки движка calculator.js: подписи периодичности, строки налога на передачу, заметки и предупреждения */
    calc: {
      freq: {
        monthly: "Ежемесячно",
        semimonthly: "Два раза в месяц",
        biweekly: "Раз в две недели",
        biweeklyAccel: "Ускоренно раз в две недели",
        weekly: "Еженедельно",
        weeklyAccel: "Ускоренно еженедельно"
      },
      ltt: {
        mb: "Налог на передачу недвижимости, Манитоба",
        mbFee: "Сбор за регистрацию права собственности (ориентировочно)",
        on: "Налог на передачу недвижимости, Онтарио",
        onRebate: " (после скидки для первого жилья)",
        to: "Муниципальный налог на передачу недвижимости, Торонто",
        toRebate: " (после скидки)",
        abTransfer: "Сбор за регистрацию передачи, Альберта (ориентировочно)",
        abMortgage: "Сбор за регистрацию ипотеки, Альберта (ориентировочно)"
      },
      warnMinDown: function(money, pct){ return "Минимальный первоначальный взнос при этой цене — " + money + " (" + pct + ")."; },
      warnMillion: "Для жилья от $1 500 000 нужен первоначальный взнос не меньше 20%, застраховать такую ипотеку нельзя.",
      warnInsuredAmort: function(maxAmort, firstTime){
        return "Срок амортизации застрахованной ипотеки — не больше " + maxAmort + " лет" + (firstTime ? " для покупателей первого жилья и новостроек" : "") + "; расчёт сделан на " + maxAmort + " лет.";
      },
      notePremium: function(pct, money){ return "Страховая премия по ипотеке " + pct + " от суммы кредита (" + money + ") добавляется к ипотеке."; },
      notePremiumTax: function(money){ return "Провинциальный налог с продаж на премию (" + money + ") платится при закрытии сделки, в кредит не включается."; },
      noteAmort30: "Срок амортизации больше 30 лет предлагают немногие кредиторы; большинство незастрахованных ипотек — на 30 лет или меньше."
    },

    /* карточка быстрого расчёта на главной */
    quick: {
      enterPriceRate: "введите цену и ставку",
      minDown: "минимальный первоначальный взнос при этой цене",
      perMonth: "в месяц, 25 лет",
      premiumIncluded: ", включая страховую премию"
    },

    /* страница калькулятора (calculator.html) */
    page: {
      payLabel: function(key, label){ return key === "monthly" ? "Ежемесячный платёж" : "Платёж: " + label.toLowerCase(); },
      paySub: function(monthlyEq, ratePct, amort, term){
        return (monthlyEq ? monthlyEq + " в месяц в пересчёте · " : "") + ratePct + " фиксированная, амортизация " + years(amort) + ", срок договора " + years(term);
      },
      principalSub: function(price, down, downPct, insured){ return "цена " + price + " − взнос " + down + " (" + downPct + ")" + (insured ? " + премия" : ""); },
      premiumZero: "$0",
      premiumSub: function(insured, premPct, taxMoney, downAtLeast20){
        if(insured) return premPct + " от суммы кредита, включается в ипотеку" + (taxMoney ? "; налог " + taxMoney + " при закрытии сделки" : "");
        return downAtLeast20 ? "Не нужна при взносе от 20%" : "Взнос меньше минимального";
      },
      qualSub: function(qPct){ return "Вы должны пройти проверку по ставке " + qPct + " (ставка + 2 процентных пункта, но не меньше 5,25%)"; },
      balanceSub: function(term, principalPaid){ return "через " + years(term) + "; погашено основного долга " + principalPaid; },
      termInterestSub: function(total){ return "за весь срок амортизации: " + total; },
      payoff: function(yrs){ return yrs.toLocaleString("ru-RU") + " " + pl(Math.round(yrs), "год", "года", "лет"); },
      payoffSub: function(accel){ return accel ? "ускоренные платежи сокращают срок амортизации" : "при текущем платеже, если ставка не изменится"; },
      rowDown: "Первоначальный взнос",
      rowPremiumTax: "Налог с продаж на страховую премию",
      rowTotal: "Деньги, нужные при закрытии сделки (без услуг юриста и корректировок)"
    }
  };
})();
