/* Investsure Financial Inc. — English strings for the scripts (home-page quick calculator card,
   calculator page). Included before calculator.js on every English page. Keys are the same as in
   ru.js and uk.js. `calc` is null: the engine's own strings in calculator.js are English, so the
   English site shows exactly what it showed before the language versions existed. */
(function(){
  window.I18N = {
    lang: "en",
    locale: "en-CA",

    /* engine strings (frequency labels, land-transfer rows, notes and warnings): null = English built in */
    calc: null,

    /* quick calculator card on the home page */
    quick: {
      enterPriceRate: "enter a price and a rate",
      minDown: "minimum down payment for this price",
      perMonth: "per month, 25 years",
      premiumIncluded: ", insurance premium included"
    },

    /* calculator page (calculator.html) */
    page: {
      payLabel: function(key, label){ return label + " payment"; },
      paySub: function(monthlyEq, ratePct, amort, term){
        return (monthlyEq ? monthlyEq + " per month equivalent · " : "") + ratePct + " fixed, " + amort + "-year amortization, " + term + "-year term";
      },
      principalSub: function(price, down, downPct, insured){ return price + " price − " + down + " down (" + downPct + ")" + (insured ? " + premium" : ""); },
      premiumZero: "$0",
      premiumSub: function(insured, premPct, taxMoney, downAtLeast20){
        if(insured) return premPct + " of the loan, financed" + (taxMoney ? "; tax " + taxMoney + " at closing" : "");
        return downAtLeast20 ? "Not required with 20% or more down" : "Below the minimum down payment";
      },
      qualSub: function(qPct){ return "You qualify at " + qPct + " (greater of rate + 2 percentage points and 5.25%)"; },
      balanceSub: function(term, principalPaid){ return "after " + term + " years; principal paid " + principalPaid; },
      termInterestSub: function(total){ return "over the whole amortization: " + total; },
      payoff: function(years){ return years.toLocaleString("en-CA") + " yrs"; },
      payoffSub: function(accel){ return accel ? "accelerated payments shorten the amortization" : "at the current payment, if the rate did not change"; },
      rowDown: "Down payment",
      rowPremiumTax: "Sales tax on insurance premium",
      rowTotal: "Cash needed at closing (before legal fees and adjustments)"
    }
  };
})();
