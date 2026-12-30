/* Investsure Financial Inc. — українські рядки для скриптів (картка швидкого розрахунку на головній,
   сторінка калькулятора, повідомлення рушія calculator.js). Підключається перед calculator.js на кожній
   українській сторінці. Ключі ті самі, що в en.js і ru.js. Числа форматуються через toLocaleString("uk-UA"). */
(function(){
  /* форми множини: pl(n, "рік", "роки", "років") */
  function pl(n, one, few, many){
    var m10 = n % 10, m100 = n % 100;
    if(m10 === 1 && m100 !== 11) return one;
    if(m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }
  var years = function(n){ return n + " " + pl(n, "рік", "роки", "років"); };

  window.I18N = {
    lang: "uk",
    locale: "uk-UA",

    /* рядки рушія calculator.js: підписи періодичності, рядки податку на передачу, примітки й попередження */
    calc: {
      freq: {
        monthly: "Щомісяця",
        semimonthly: "Двічі на місяць",
        biweekly: "Раз на два тижні",
        biweeklyAccel: "Прискорено раз на два тижні",
        weekly: "Щотижня",
        weeklyAccel: "Прискорено щотижня"
      },
      ltt: {
        mb: "Податок на передачу нерухомості, Манітоба",
        mbFee: "Збір за реєстрацію права власності (орієнтовно)",
        on: "Податок на передачу нерухомості, Онтаріо",
        onRebate: " (після знижки для першого житла)",
        to: "Муніципальний податок на передачу нерухомості, Торонто",
        toRebate: " (після знижки)",
        abTransfer: "Збір за реєстрацію передачі, Альберта (орієнтовно)",
        abMortgage: "Збір за реєстрацію іпотеки, Альберта (орієнтовно)"
      },
      warnMinDown: function(money, pct){ return "Мінімальний перший внесок за цієї ціни — " + money + " (" + pct + ")."; },
      warnMillion: "Для житла від $1 500 000 потрібен перший внесок щонайменше 20%, застрахувати таку іпотеку не можна.",
      warnInsuredAmort: function(maxAmort, firstTime){
        return "Строк амортизації застрахованої іпотеки — не більше " + maxAmort + " років" + (firstTime ? " для покупців першого житла та новобудов" : "") + "; розрахунок зроблено на " + maxAmort + " років.";
      },
      notePremium: function(pct, money){ return "Премія за страхування іпотеки " + pct + " від суми кредиту (" + money + ") додається до іпотеки."; },
      notePremiumTax: function(money){ return "Провінційний податок з продажу на премію (" + money + ") сплачується під час закриття угоди, у кредит не включається."; },
      noteAmort30: "Строк амортизації понад 30 років пропонують небагато кредиторів; більшість незастрахованих іпотек — на 30 років або менше."
    },

    /* картка швидкого розрахунку на головній */
    quick: {
      enterPriceRate: "введіть ціну і ставку",
      minDown: "мінімальний перший внесок за цієї ціни",
      perMonth: "на місяць, 25 років",
      premiumIncluded: ", разом зі страховою премією"
    },

    /* сторінка калькулятора (calculator.html) */
    page: {
      payLabel: function(key, label){ return key === "monthly" ? "Щомісячний платіж" : "Платіж: " + label.toLowerCase(); },
      paySub: function(monthlyEq, ratePct, amort, term){
        return (monthlyEq ? monthlyEq + " на місяць у перерахунку · " : "") + ratePct + " фіксована, амортизація " + years(amort) + ", строк договору " + years(term);
      },
      principalSub: function(price, down, downPct, insured){ return "ціна " + price + " − внесок " + down + " (" + downPct + ")" + (insured ? " + премія" : ""); },
      premiumZero: "$0",
      premiumSub: function(insured, premPct, taxMoney, downAtLeast20){
        if(insured) return premPct + " від суми кредиту, включається в іпотеку" + (taxMoney ? "; податок " + taxMoney + " під час закриття угоди" : "");
        return downAtLeast20 ? "Не потрібна, якщо внесок від 20%" : "Внесок менший за мінімальний";
      },
      qualSub: function(qPct){ return "Ви маєте пройти перевірку за ставкою " + qPct + " (ставка + 2 відсоткові пункти, але не менше 5,25%)"; },
      balanceSub: function(term, principalPaid){ return "через " + years(term) + "; погашено основного боргу " + principalPaid; },
      termInterestSub: function(total){ return "за весь строк амортизації: " + total; },
      payoff: function(yrs){ return yrs.toLocaleString("uk-UA") + " " + pl(Math.round(yrs), "рік", "роки", "років"); },
      payoffSub: function(accel){ return accel ? "прискорені платежі скорочують строк амортизації" : "за поточного платежу, якщо ставка не зміниться"; },
      rowDown: "Перший внесок",
      rowPremiumTax: "Податок з продажу на страхову премію",
      rowTotal: "Гроші, потрібні під час закриття угоди (без послуг юриста та коригувань)"
    }
  };
})();
