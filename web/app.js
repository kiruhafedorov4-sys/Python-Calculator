const $ = id => document.getElementById(id);
function storage(method, data) {
  if (window.Android) return method === 'GET' ? Android.load() : Android.save(data);
  const xhr = new XMLHttpRequest();
  xhr.open(method, '/api/database', false);
  if (data) xhr.setRequestHeader('Content-Type','application/json');
  xhr.send(data || null);
  if (xhr.status !== 200) throw Error('Ошибка базы данных');
  return xhr.responseText;
}
let db = [];
try { db = validateDatabase(JSON.parse(storage('GET'))); } catch (e) { alert(e.message); }
function persist(next) {
  next = validateDatabase(next);
  storage('PUT', JSON.stringify(next));
  db = next;
}
let subject = 0, mode = '', toastTimer;
function toast(s) { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, 3500); }
function show(id) { $(id).showModal(); }
function close(id) { $(id).close(); }
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
function list(id, values, callback, empty) {
  const el = $(id); el.replaceChildren();
  if (!values.length) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = empty; el.append(p); }
  values.forEach((v,i) => { const b = document.createElement('button'); b.textContent = v.name; b.onclick = () => callback(i); el.append(b); });
}
function subjects() {
  list('subjectList', db, i => { subject = i; close('subjectsDialog'); openSubject(); }, 'Добавьте первый предмет.');
  show('subjectsDialog');
}
function openSubject() {
  $('subjectTitle').textContent = db[subject].name;
  list('formulaList', db[subject].formulas, i => {
    const f = db[subject].formulas[i];
    close('subjectDialog');
    $('useTitle').textContent = f.name; $('expression').textContent = f.formula;
    $('variables').replaceChildren(); $('result').textContent = '';
    variablesOf(f.formula).forEach(v => {
      const label = document.createElement('label'); label.textContent = v;
      const input = document.createElement('input'); input.type = 'number'; input.step = 'any'; input.required = true; input.name = v;
      label.append(input); $('variables').append(label);
    });
    $('useForm').onsubmit = e => {
      e.preventDefault();
      try { $('result').textContent = String(evaluateFormula(f.formula, Object.fromEntries(new FormData(e.target)))); }
      catch (err) { $('result').textContent = err.message; }
    };
    show('useDialog');
  }, 'Добавьте первую формулу.');
  show('subjectDialog');
}
$('subjects').onclick = subjects;
$('backSubjects').onclick = () => { close('subjectDialog'); subjects(); };
$('useBack').onclick = () => { close('useDialog'); openSubject(); };
function entry(m) {
  mode = m; $('entry').reset();
  $('formTitle').textContent = m === 'subject' ? 'Новый предмет' : 'Новая формула';
  $('nameLabel').firstChild.textContent = m === 'subject' ? 'Название предмета' : 'Название формулы';
  $('formulaLabel').hidden = m === 'subject'; $('entryFormula').required = m === 'formula';
  show('formDialog');
}
$('addSubject').onclick = () => entry('subject');
$('addFormula').onclick = () => entry('formula');
$('entry').onsubmit = e => {
  e.preventDefault();
  const name = $('entryName').value.trim(), formula = $('entryFormula').value.trim();
  if (!name) return;
  try {
    const next = structuredClone(db);
    if (mode === 'subject') next.push({name, formulas:[]});
    else {
      const vars = variablesOf(formula);
      evaluateFormula(formula, Object.fromEntries(vars.map(v => [v, 1])), true);
      next[subject].formulas.push({name, formula});
    }
    persist(next); close('formDialog');
    if (mode === 'subject') { close('subjectsDialog'); subjects(); }
    else { close('subjectDialog'); openSubject(); }
  } catch (err) { toast(err.message); }
};
$('backup').onclick = () => show('dbDialog');
$('exportDb').onclick = () => {
  const data = JSON.stringify(db, null, 2);
  if (window.Android) { Android.exportDb(data); return; }
  const url = URL.createObjectURL(new Blob([data], {type:'application/json'}));
  const a = document.createElement('a'); a.href = url; a.download = 'calculator-db.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
function importDatabase(data) {
  try {
    const next = validateDatabase(JSON.parse(data));
    if (!confirm('Заменить текущую базу импортированной?')) return;
    persist(next); toast('База импортирована');
  } catch (err) { toast(err.message); }
}
$('importDb').onclick = () => window.Android ? Android.importDb() : $('fileInput').click();
$('fileInput').onchange = async e => { if (e.target.files[0]) importDatabase(await e.target.files[0].text()); e.target.value = ''; };
let current = '0', left = null, op = null, fresh = true, last = null;
const ops = {'+':'+','−':'-','×':'*','÷':'/'};
function render() { $('screen').textContent = current; }
function result(a,o,b) { return evaluateFormula('(' + a + ')' + ops[o] + '(' + b + ')'); }
function achievement() {
  if (Number(current) === 1337 && !localStorage.getItem('achievement1337')) {
    localStorage.setItem('achievement1337','1'); $('secret').hidden = false;
    toast('Достижение получено · Mr. Robot');
  }
}
function press(k) {
  try {
    if (k === 'C') { current='0'; left=op=last=null; fresh=true; $('history').textContent=''; }
    else if (/^[0-9.]$/.test(k)) {
      if (fresh) current='0';
      if (k === '.') { if (!current.includes('.')) current += '.'; }
      else if (current.length < 20) current = current === '0' ? k : current+k;
      fresh=false; last=null;
    } else if (k === '⌫') { if (!fresh) current=current.slice(0,-1) || '0'; }
    else if (k === '±' || k === '%') { current=String(k === '±' ? -Number(current) : Number(current)/100); fresh=false; achievement(); }
    else if (k in ops) {
      if (op && !fresh) current=String(result(left,op,current));
      left=current; op=k; fresh=true; last=null; $('history').textContent=left+' '+op;
    } else if (k === '=') {
      if (op || last) {
        const o=op || last.op, a=op ? left : current, b=op ? current : last.b;
        current=String(result(a,o,b)); $('history').textContent=a+' '+o+' '+b+' =';
        last={op:o,b}; left=op=null;
      }
      fresh=true; achievement();
    }
  } catch (e) { current='0'; left=op=last=null; fresh=true; $('history').textContent='Ошибка вычисления'; }
  render();
}
['C','±','%','÷','7','8','9','×','4','5','6','−','1','2','3','+','⌫','0','.','='].forEach(k => {
  const b=document.createElement('button'); b.textContent=k; if (k in ops || k==='=') b.className='op';
  b.onclick=()=>press(k); $('keys').append(b);
});
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  const k=({'Enter':'=','Escape':'C','Backspace':'⌫','*':'×','/':'÷','-':'−',',':'.'})[e.key] || e.key;
  if (/^[0-9.+%=]$/.test(k) || ['×','÷','−','C','⌫'].includes(k)) { e.preventDefault(); press(k); }
});
if (localStorage.getItem('achievement1337')) $('secret').hidden=false;
$('secret').onclick = () => {
  show('editDialog');
  $('editVideo').play().catch(() => {});
};
$('editDialog').addEventListener('close', () => {
  $('editVideo').pause();
  $('editVideo').currentTime = 0;
});
