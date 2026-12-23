export async function boot(match, dbMock) {
  const code = match[1];
  class El {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.children = [];
      this._cls = new Set();
      this._text = '';
      this._html = '';
      this.style = {};
      this.listeners = {};
      this.hidden = false;
      this.disabled = false;
      this.value = '';
      this.options = [];
      this.id = '';
      const self = this;
      this.classList = {
        add: (...cs) => cs.forEach(c => self._cls.add(c)),
        remove: (...cs) => cs.forEach(c => self._cls.delete(c)),
        contains: c => self._cls.has(c),
      };
    }
    set className(v) { this._cls = new Set(String(v).split(/\s+/).filter(Boolean)); }
    get className() { return [...this._cls].join(' '); }
    set textContent(v) { this._text = String(v); this.children = []; this._html = ''; }
    get textContent() {
      if (this.children.length) return this.children.map(c => c.textContent).join('');
      return this._text;
    }
    set innerHTML(v) {
      this._html = String(v);
      this.children = [];
      this._text = '';
      if (this.tagName === 'SELECT') {
        this.options = [];
        const re = /<option value="([^"]*)">([^<]*)<\/option>/g;
        let mm;
        while ((mm = re.exec(this._html))) {
          const o = new El('option');
          o.value = mm[1];
          o.textContent = mm[2];
          this.options.push(o);
          this.children.push(o);
        }
        if (!this.options.some(o => o.value === this.value)) {
          this.value = this.options.length ? this.options[0].value : '';
        }
      }
    }
    get innerHTML() { return this._html; }
    appendChild(c) {
      this.children.push(c);
      if (this.tagName === 'SELECT' && c.tagName === 'OPTION') this.options.push(c);
      return c;
    }
    addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); }
    fire(t, ev = {}) {
      if (!ev.target) ev.target = this;
      if (!ev.preventDefault) ev.preventDefault = () => {};
      (this.listeners[t] || []).forEach(fn => fn(ev));
    }
    click() { if (!this.disabled) this.fire('click'); }
    get offsetWidth() { return 0; }
  }

  const registry = {};
  const make = (id, tag = 'div') => { const el = new El(tag); el.id = id; registry[id] = el; return el; };

  const subjectSel = make('subjectSel', 'select');
  subjectSel.innerHTML = '<option value="all">全部科目</option>';
  subjectSel.disabled = true;
  const chapterSel = make('chapterSel', 'select');
  chapterSel.innerHTML = '<option value="all">全部章节</option>';
  chapterSel.disabled = true;
  const modeSel = make('modeSel', 'select');
  modeSel.innerHTML =
    '<option value="fast">快刷</option><option value="confirm">确认</option>' +
    '<option value="recite">背题</option><option value="test">测试</option>';
  modeSel.value = 'fast';
  const pasteKind = make('pasteKind', 'select');
  pasteKind.innerHTML = '<option value="questions">作为题库</option><option value="explanations">作为解析</option>';

  for (const id of ['avatarWrap', 'avatarImg', 'bubble', 'qMeta', 'qText', 'options', 'result',
    'submitArea', 'libPanel', 'libStatus', 'libSub', 'pasteArea', 'pasteText', 'globalStats',
    'resultModal', 'modalScore', 'modalCorrect', 'modalWrong', 'modalUnanswered',
    'dropHint', 'modeBadge', 'offlineHint', 'redoModal']) make(id);
  for (const id of ['submitBtn', 'testSubmitBtn', 'prev', 'next', 'reset', 'save', 'load',
    'libToggle', 'pickQ', 'pickE', 'pasteBtn', 'demoBtn', 'exitDemo', 'tplBtn', 'clearBtn', 'pasteLoad',
    'promptBtn', 'redo', 'redoQ', 'redoChapter', 'redoSubject', 'redoCancel','review','reviewHint','allScope','wrongScope','starScope','star']) make(id, 'button');
  for (const id of ['fileInputQ', 'fileInputE', 'progressInput']) make(id, 'input');

  const docListeners = {};
  const documentStub = {
    getElementById: id => registry[id] || null,
    createElement: tag => new El(tag),
    body: new El('body'),
    addEventListener: (t, fn) => { (docListeners[t] ||= []).push(fn); },
  };
  const fireDoc = (t, ev = {}) => { if (!ev.preventDefault) ev.preventDefault = () => {}; (docListeners[t] || []).forEach(fn => fn(ev)); };
  const winListeners = {};
  const windowStub = { addEventListener: (t, fn) => { (winListeners[t] ||= []).push(fn); } };
  let approve = true;
  const confirmStub = () => approve;
  class BlobStub { constructor(parts) { this.parts = parts; BlobStub.last = parts.join(''); } }
  const URLStub = { createObjectURL: () => 'blob:stub', revokeObjectURL: () => {} };
  // 注入内存数据库，隔离真实浏览器数据。

  const run = new Function('document', 'window', 'confirm', 'indexedDB', 'Blob', 'URL', 'location', 'fetch', 'prompt', 'navigator', code);
  run(documentStub, windowStub, confirmStub, dbMock, BlobStub, URLStub, undefined, undefined, () => null, undefined);

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const opts = () => registry.options.children;
  const opt = letter => opts().find(b => b.children[0] && b.children[0].textContent === letter);
  const setMode = v => { modeSel.value = v; modeSel.fire('change'); };
  const key = k => (winListeners.keydown || []).forEach(fn => fn({ target: { tagName: 'BODY' }, key: k, preventDefault() {} }));
  await sleep(10);
  return {registry,modeSel,chapterSel,opts,opt,setMode,BlobStub,key};
}
