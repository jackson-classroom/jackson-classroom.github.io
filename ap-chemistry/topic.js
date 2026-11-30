/* ============================================================
   AP Chemistry — shared script for built-out topic pages.

   Chemical notation, written as plain text:
     2Na^+(aq)   coefficient 2, Na, charge +, state aq
     SO4^2-(aq)  digits in a formula become subscripts
     A + B -> C  equation; " + " separates species; A <=> B is ⇌
   Use it three ways:
     <span data-eq="Pb^2+(aq) + 2I^-(aq) -> PbI2(s)"></span>   (formatted on load)
     APC.fmt("...")                                           (returns HTML)
     "Mix [[AgNO3(aq)]] with ..."  inside APC.rich / practice  (inline formulas)
   Oxidation numbers written above each atom:
     <span data-ox="Zn(s) + Cu^2+(aq) -> Zn^2+(aq) + Cu(s)" data-mark="Zn:up Cu:down"></span>
   Reaction mechanisms, one step per row (see APC.mech below):
     <div data-mech="2NO2(g) -> NO3(g) + NO(g) | slow ; NO3(g) + CO(g) -> NO2(g) + CO2(g) | fast"
          data-overall data-cancel data-mark="NO3:int"></div>
   ============================================================ */
var APC = (function(){

  function sub(f){ return f.replace(/(\d+)/g, "<sub>$1</sub>"); }

  // Split one species into its parts. Returns {n, f, z, st}.
  function parse(s){
    s = s.trim();
    var m = /^(\d+)(?=[A-Za-z(\[])/.exec(s), n = 1;
    if(m){ n = parseInt(m[1], 10); s = s.slice(m[1].length); }
    var st = "";
    var ms = /\((s|l|g|aq)\)$/.exec(s);
    if(ms){ st = ms[1]; s = s.slice(0, ms.index); }
    var z = "";
    var mz = /\^(\d*[+-])$/.exec(s);
    if(mz){ z = mz[1]; s = s.slice(0, mz.index); }
    return { n:n, f:s, z:z, st:st };
  }

  function charge(z){ return z ? "<sup>" + z.replace("-", "−") + "</sup>" : ""; }

  // One species as HTML. cls adds classes to the wrapping span.
  function term(s, cls){
    var p = typeof s === "string" ? parse(s) : s;
    if(/^NR$/i.test(p.f)) return '<span class="sp">NR</span>';
    return '<span class="sp' + (cls ? " " + cls : "") + '">' + (p.n > 1 ? p.n : "") + sub(p.f) + charge(p.z) +
           (p.st ? "(" + p.st + ")" : "") + "</span>";
  }

  function side(str){ return str.split(" + ").map(function(t){ return term(t); }).join(" + "); }

  // A whole equation (or a lone species) as HTML. " -> " is →, " <=> " is ⇌.
  function arrows(eq, sideFn){
    return eq.split(/ (->|<=>) /).map(function(b, i){
      return i % 2 ? ' <span class="arr">' + (b === "<=>" ? "⇌" : "→") + "</span> " : sideFn(b);
    }).join("");
  }
  function fmt(eq){ return '<span class="eqn">' + arrows(eq, side) + "</span>"; }

  // Text with [[...]] chemistry inside it.
  function rich(s){ return String(s).replace(/\[\[(.+?)\]\]/g, function(_, x){ return fmt(x); }); }

  function shuffle(a){
    a = a.slice();
    for(var i = a.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // Multiple choice. qs: [{q, c:[...4], a: index of answer, e: explanation}]
  function mc(host, scoreEl, qs){
    var answered = 0, right = 0;
    function tally(){ if(scoreEl) scoreEl.textContent = "Answered " + answered + " of " + qs.length + " · Correct " + right; }
    host.innerHTML = qs.map(function(q, i){
      return '<div class="q" data-i="' + i + '"><div class="qnum">Question ' + (i + 1) + '</div>' +
        '<div class="qtext">' + rich(q.q) + '</div><div class="choices">' +
        q.c.map(function(c, j){
          return '<button type="button" class="choice" data-j="' + j + '"><span class="ltr">' + "ABCD"[j] + '</span><span>' + rich(c) + "</span></button>";
        }).join("") + '</div><div class="expl" hidden></div></div>';
    }).join("");
    host.querySelectorAll(".choice").forEach(function(btn){
      btn.addEventListener("click", function(){
        var box = btn.closest(".q"), i = +box.dataset.i, j = +btn.dataset.j, q = qs[i];
        if(box.dataset.done) return;
        box.dataset.done = "1";
        answered++; if(j === q.a) right++;
        box.querySelectorAll(".choice").forEach(function(b, k){
          b.disabled = true;
          if(k === q.a) b.classList.add("right");
          else if(k === j) b.classList.add("wrong");
        });
        var ex = box.querySelector(".expl");
        ex.hidden = false;
        ex.innerHTML = (j === q.a ? "<b>Correct.</b> " : "<b>Not quite.</b> The answer is " + "ABCD"[q.a] + ". ") + rich(q.e);
        tally();
      });
    });
    tally();
  }

  // Written response. fs: [{q, m: model answer HTML}]
  function frq(host, fs){
    host.innerHTML = fs.map(function(f, i){
      return '<div class="q"><div class="qnum">Written response ' + (i + 1) + '</div><div class="qtext">' + rich(f.q) + '</div>' +
        '<textarea aria-label="Your answer to written response ' + (i + 1) + '" placeholder="Write your answer here, then compare."></textarea>' +
        '<details class="model"><summary>Show model answer</summary><div class="body">' + rich(f.m) + "</div></details></div>";
    }).join("");
  }

  // Atomic masses as printed on the AP Chemistry periodic table.
  var MASS = {H:1.008, He:4.00, Li:6.94, C:12.01, N:14.01, O:16.00, F:19.00, Na:22.99, Mg:24.31, Al:26.98, Si:28.09,
              P:30.97, S:32.06, Cl:35.45, K:39.10, Ca:40.08, Cr:52.00, Mn:54.94, Fe:55.85, Co:58.93, Ni:58.69, Cu:63.55,
              Zn:65.38, Br:79.90, Ag:107.87, I:126.90, Ba:137.33, Pb:207.2};

  // Count atoms in a formula, parentheses included: "Pb(NO3)2" -> {Pb:1, N:2, O:6}
  function atoms(f){
    var i = 0;
    function group(){
      var out = {};
      while(i < f.length && f[i] !== ")"){
        var part;
        if(f[i] === "("){ i++; part = group(); i++; }
        else { var m = /^[A-Z][a-z]?/.exec(f.slice(i)); i += m[0].length; part = {}; part[m[0]] = 1; }
        var n = /^\d+/.exec(f.slice(i)), k = 1;
        if(n){ k = +n[0]; i += n[0].length; }
        for(var e in part) out[e] = (out[e] || 0) + part[e] * k;
      }
      return out;
    }
    return group();
  }
  function molar(f){ var a = atoms(f), m = 0; for(var e in a) m += MASS[e] * a[e]; return m; }

  // A number a student typed: accepts 0.0125, 1.25e-2, 1.25 x 10^-2, 1.25×10-2. NaN if unreadable.
  function num(s){
    s = String(s).trim().replace(/,/g, "").replace(/−/g, "-").replace(/\s+/g, "");
    var m = /^([-+]?\d*\.?\d+)(?:[x×*]10\^?([-+]?\d+))?$/i.exec(s);
    if(m) return parseFloat(m[1]) * (m[2] !== undefined ? Math.pow(10, +m[2]) : 1);
    return /^[-+]?(\d*\.?\d+)(e[-+]?\d+)?$/i.test(s) ? parseFloat(s) : NaN;
  }
  // Within a relative tolerance (default 1%), so rounding at each step still counts.
  function close(got, want, tol){ return isFinite(got) && Math.abs(got - want) <= (tol || 0.01) * Math.abs(want) + 1e-12; }
  // Round to n significant figures for display.
  function sig(x, n){ if(x === 0) return "0"; var d = Math.max(0, (n || 3) - 1 - Math.floor(Math.log10(Math.abs(x)))); return x.toFixed(Math.min(d, 8)); }

  // Charge string to a number: "" 0, "+" 1, "2-" -2.
  function zval(z){ if(!z) return 0; var k = parseInt(z, 10); return (isNaN(k) ? 1 : k) * (z.slice(-1) === "-" ? -1 : 1); }

  /* Oxidation numbers, using the AP rules in priority order. Every element in the
     table gets its usual value; the one element left over is solved for so the total
     equals the charge. If every element is in the table, the lowest-priority one is
     solved for, which handles peroxides (H2O2), metal hydrides (NaH), ClO3^-, and OF2.
     Returns {El: number} with each rule used in .why, or null if two elements are unknown. */
  var OXR = [["F",-1,"F is always −1"],
             ["Li",1,"Group 1"],["Na",1,"Group 1"],["K",1,"Group 1"],["Rb",1,"Group 1"],["Cs",1,"Group 1"],
             ["Be",2,"Group 2"],["Mg",2,"Group 2"],["Ca",2,"Group 2"],["Sr",2,"Group 2"],["Ba",2,"Group 2"],
             ["Al",3,"Al is +3"],["H",1,"H is +1"],["O",-2,"O is −2"],
             ["Cl",-1,"Cl is −1"],["Br",-1,"Br is −1"],["I",-1,"I is −1"]];
  function oxNums(s){
    var p = typeof s === "string" ? parse(s) : s, a = atoms(p.f), els = Object.keys(a), q = zval(p.z), out = {};
    if(els.length === 1){ out[els[0]] = q / a[els[0]]; out.why = []; out.solved = els[0]; return out; }
    var known = OXR.filter(function(r){ return a[r[0]]; }),
        unknown = els.filter(function(e){ return !OXR.some(function(r){ return r[0] === e; }); });
    if(!unknown.length) unknown = [known.pop()[0]];
    if(unknown.length > 1) return null;
    var sum = 0;
    known.forEach(function(r){ out[r[0]] = r[1]; sum += r[1] * a[r[0]]; });
    out[unknown[0]] = (q - sum) / a[unknown[0]];
    out.why = known; out.solved = unknown[0];
    return out;
  }
  function oxs(v){ return v === 0 ? "0" : (v > 0 ? "+" : "−") + Math.abs(v); }

  // One species with each atom's oxidation number written above it.
  // mark: {El: "up" | "down"} colors that element's numbers (oxidized / reduced).
  function oxterm(s, mark){
    var p = parse(s), ox = oxNums(p), h = "";
    p.f.replace(/([A-Z][a-z]?)|(\d+)|([()])/g, function(_, el, d, par){
      if(el) h += '<span class="oxe"><span class="oxn' + (mark && mark[el] ? " " + mark[el] : "") + '">' + (ox ? oxs(ox[el]) : "") + "</span>" + el + "</span>";
      else if(d) h += "<sub>" + d + "</sub>";
      else h += par;
    });
    return '<span class="sp">' + (p.n > 1 ? p.n : "") + h + charge(p.z) + (p.st ? "(" + p.st + ")" : "") + "</span>";
  }
  function oxfmt(eq, mark){
    return '<span class="eqn ox">' + arrows(eq, function(str){ return str.split(" + ").map(function(t){ return oxterm(t, mark); }).join(" + "); }) + "</span>";
  }

  /* Reaction mechanisms. A mechanism is a list of steps: [{eq:"2NO2(g) -> NO3(g) + NO(g)", s:"slow"}, ...].
     s is an optional speed tag ("slow", "fast", or any short label). Use <=> for a reversible step.
     Species are matched by formula and charge ("NO3", "I^-"), so states don't have to agree.
     The steps must add up directly (no step counted twice).
       APC.mechSum(steps)  -> {net:{key:n}, order:[keys], info:{key:parsed}, reactants:[keys], products:[keys],
                               intermediates:[keys], catalysts:[keys], overall:"eq string"}
          net < 0 is an overall reactant, net > 0 an overall product. A species that nets to zero is an
          intermediate if it's made before it's used, and a catalyst if it's used before it's made again.
       APC.mech(steps, {overall:true | "eq", cancel:true, mark:{NO3:"int", "I^-":"cat"}}) -> HTML
          overall adds a summed "Overall" row; cancel strikes out what cancels; mark highlights species.
     In HTML: <div data-mech="2NO2(g) -> NO3(g) + NO(g) | slow ; NO3(g) + CO(g) -> NO2(g) + CO2(g) | fast"
                   data-overall data-cancel data-mark="NO3:int"></div> */
  function spKey(p){ return p.f + (p.z ? "^" + p.z : ""); }
  function spStr(p, n){ return (n > 1 ? n : "") + p.f + (p.z ? "^" + p.z : "") + (p.st ? "(" + p.st + ")" : ""); }
  function stepSides(eq){ var s = eq.split(/ (?:->|<=>) /); return [s[0].split(" + "), s[1].split(" + ")]; }
  function mechSum(steps){
    var net = {}, order = [], info = {}, first = {}, tot = {};
    steps.forEach(function(st){
      stepSides(st.eq).forEach(function(side, k){
        side.forEach(function(t){
          var p = parse(t), key = spKey(p);
          if(!info[key]){ info[key] = p; order.push(key); first[key] = k ? "p" : "r"; tot[key] = [0, 0]; }
          net[key] = (net[key] || 0) + (k ? p.n : -p.n);
          tot[key][k] += p.n;
        });
      });
    });
    var R = order.filter(function(k){ return net[k] < 0; }), P = order.filter(function(k){ return net[k] > 0; });
    var zero = order.filter(function(k){ return net[k] === 0; });
    var side = function(keys, sign){ return keys.map(function(k){ return spStr(info[k], sign * net[k]); }).join(" + "); };
    return { net:net, order:order, info:info, totals:tot, reactants:R, products:P,
             intermediates:zero.filter(function(k){ return first[k] === "p"; }),
             catalysts:zero.filter(function(k){ return first[k] === "r"; }),
             overall:side(R, -1) + " -> " + side(P, 1) };
  }
  function mech(steps, o){
    o = o || {};
    var S = mechSum(steps), mark = o.mark || {};
    function sideHtml(list, k){
      return list.map(function(t){
        var p = parse(t), key = spKey(p), cls = [], tt = S.totals[key];
        // strike the side with less of this species (both sides if it cancels completely)
        if(o.cancel && tt[0] && tt[1] && tt[k] <= tt[1 - k]) cls.push("gone");
        if(mark[key]) cls.push(mark[key]);
        return term(p, cls.join(" "));
      }).join(" + ");
    }
    function row(label, eq, spd, cls, raw){
      var arr = / <=> /.test(eq) ? "⇌" : "→", body;
      if(raw) body = fmt(eq);
      else { var sd = stepSides(eq); body = '<span class="eqn">' + sideHtml(sd[0], 0) + ' <span class="arr">' + arr + "</span> " + sideHtml(sd[1], 1) + "</span>"; }
      return '<div class="st' + (cls ? " " + cls : "") + '"><span class="sn">' + label + "</span>" + body +
             (spd ? '<span class="spd ' + (/^(slow|fast)/.test(spd) ? spd.split(/[ ,]/)[0] : "") + '">' + spd + "</span>" : "<span></span>") + "</div>";
    }
    var h = steps.map(function(st, i){ return row("Step " + (i + 1), st.eq, st.s); }).join("");
    if(o.overall){
      var ov = typeof o.overall === "string" ? o.overall : S.overall;
      h += row("Overall", ov, "", "all", true);
    }
    return '<div class="mech">' + h + "</div>";
  }
  function parseMechAttr(s){
    return s.split(";").map(function(x){ var b = x.split("|"); return {eq:b[0].trim(), s:b[1] ? b[1].trim() : ""}; });
  }

  function renderAll(root){
    (root || document).querySelectorAll("[data-mech]").forEach(function(el){
      var mark = {};
      (el.getAttribute("data-mark") || "").split(" ").forEach(function(m){ var k = m.split(":"); if(k[1]) mark[k[0]] = k[1]; });
      var ov = el.getAttribute("data-overall");
      el.innerHTML = mech(parseMechAttr(el.getAttribute("data-mech")),
        {overall:ov === null ? false : (ov === "" ? true : ov), cancel:el.hasAttribute("data-cancel"), mark:mark});
    });
    (root || document).querySelectorAll("[data-eq]").forEach(function(el){ el.innerHTML = fmt(el.getAttribute("data-eq")); });
    (root || document).querySelectorAll("[data-ox]").forEach(function(el){
      var mark = {};
      (el.getAttribute("data-mark") || "").split(" ").forEach(function(m){ var k = m.split(":"); if(k[1]) mark[k[0]] = k[1]; });
      el.innerHTML = oxfmt(el.getAttribute("data-ox"), mark);
    });
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", function(){ renderAll(); });
  else renderAll();

  return { parse:parse, term:term, fmt:fmt, rich:rich, shuffle:shuffle, mc:mc, frq:frq, renderAll:renderAll,
           spKey:spKey, spStr:spStr, mechSum:mechSum, mech:mech,
           MASS:MASS, atoms:atoms, molar:molar, num:num, close:close, sig:sig,
           zval:zval, oxNums:oxNums, oxs:oxs, oxterm:oxterm, oxfmt:oxfmt };
})();
