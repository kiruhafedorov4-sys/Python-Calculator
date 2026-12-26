// Arithmetic parser. No dynamic code execution.
function evaluateFormula(source, vars = {}, syntaxOnly = false) {
  const tokens = source.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[\p{L}_][\p{L}\p{N}_]*|[()+*/^%−-]|\S/gu) || [];
  let i = 0;
  const take = t => tokens[i] === t && (++i, true);
  function atom() {
    if (take('+')) return atom();
    if (take('-') || take('−')) return -atom();
    if (take('(')) { const v = sum(); if (!take(')')) throw Error('Нет скобки'); return v; }
    const t = tokens[i++];
    if (t === undefined) throw Error('Нет значения');
    if (Object.prototype.hasOwnProperty.call(vars, t)) return Number(vars[t]);
    if (/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(t)) return Number(t);
    if (t === 'pi') return Math.PI;
    throw Error('Неизвестный символ: ' + t);
  }
  function power() { let v = atom(); while (take('%')) v /= 100; if (take('^')) v **= power(); return v; }
  function product() { let v = power(); while (true) { if (take('*')) v *= power(); else if (take('/')) v /= power(); else return v; } }
  function sum() { let v = product(); while (true) { if (take('+')) v += product(); else if (take('-') || take('−')) v -= product(); else return v; } }
  const value = sum();
  if (i !== tokens.length || (!syntaxOnly && !Number.isFinite(value))) throw Error('Некорректное выражение');
  return value;
}
function variablesOf(s) {
  return [...new Set((s.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[\p{L}_][\p{L}\p{N}_]*/gu) || []).filter(t => /^[\p{L}_]/u.test(t) && t !== 'pi'))];
}
function validateDatabase(db) {
  if (!Array.isArray(db) || db.length > 1000) throw Error('Некорректная база');
  return db.map(s => {
    if (!s || typeof s.name !== 'string' || !s.name.trim() || !Array.isArray(s.formulas) || s.formulas.length > 1000) throw Error('Некорректный предмет');
    return {name:s.name.slice(0,100), formulas:s.formulas.map(f => {
      if (!f || typeof f.name !== 'string' || !f.name.trim() || typeof f.formula !== 'string' || !f.formula.trim() || f.formula.length > 500) throw Error('Некорректная формула');
      return {name:f.name.slice(0,100), formula:f.formula};
    })};
  });
}
if (typeof module !== 'undefined') module.exports = {evaluateFormula, variablesOf, validateDatabase};
