const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../styles.css'), 'utf8');
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, `找不到測試區段：${start}`);
  return source.slice(a, b);
}

function setup({ isCreate = false, isBlocked = false, hasEditDate = null } = {}) {
  if (hasEditDate == null) hasEditDate = !isCreate && !isBlocked;
  const classes = new Set();
  if (isCreate) classes.add('is-create');
  if (isBlocked) classes.add('is-blocked');
  if (hasEditDate) classes.add('has-edit-date');
  const elements = {
    appointment_date: { value: '' },
    hour_select: { value: '16' },
    minute_select: { value: '25' },
    start_time: { value: '' }
  };
  const appointmentModal = {
    classList: { contains: name => classes.has(name) }
  };
  const document = { getElementById: id => id === 'appointmentModal' ? appointmentModal : elements[id] };
  const ctx = vm.createContext({ Date, Intl, document });
  vm.runInContext(section('          function toTaipeiIsoForApi(', '          // 編輯／刪除時送回後端的「原本身分」'), ctx);
  return { ctx, elements };
}

test('編輯模式日期欄預設使用事件的台北日期', () => {
  const e = setup({ hasEditDate: true });
  e.ctx.setAppointmentDateForEdit(new Date('2026-12-03T00:30:00+08:00'));
  assert.equal(e.elements.appointment_date.value, '2026-12-03');
});

test('編輯模式改日期後 start_time 換日並保留所選時分', () => {
  const e = setup({ hasEditDate: true });
  e.elements.appointment_date.value = '2026-12-08';
  e.ctx.updateHiddenStartTime(new Date('2026-12-03T14:10:00+08:00'));
  assert.equal(e.elements.start_time.value, '2026-12-08T16:25:00+08:00');
});

test('新增模式忽略 DOM 中日期欄，仍使用 baseDate 的日期', () => {
  const e = setup({ isCreate: true });
  e.elements.appointment_date.value = '2026-12-08';
  e.ctx.updateHiddenStartTime(new Date('2026-12-03T14:10:00+08:00'));
  assert.equal(e.elements.start_time.value.slice(0, 10), '2026-12-03');
  assert.equal(e.elements.start_time.value.slice(11, 16), '16:25');
});

test('新增不約時段（is-blocked、無 has-edit-date）忽略日期欄', () => {
  const e = setup({ isBlocked: true, hasEditDate: false });
  e.elements.appointment_date.value = '2026-12-08';
  e.ctx.updateHiddenStartTime(new Date('2026-12-03T14:10:00+08:00'));
  assert.equal(e.elements.start_time.value.slice(0, 10), '2026-12-03');
  assert.equal(e.elements.start_time.value.slice(11, 16), '16:25');
});

test('編輯不約時段（is-blocked + has-edit-date）可改日期', () => {
  const e = setup({ isBlocked: true, hasEditDate: true });
  e.elements.appointment_date.value = '2026-12-09';
  e.ctx.updateHiddenStartTime(new Date('2026-12-03T14:10:00+08:00'));
  assert.equal(e.elements.start_time.value, '2026-12-09T16:25:00+08:00');
});

test('CSS 預設隱藏日期欄，只在 has-edit-date 顯示，且覆寫規則在檔尾', () => {
  const normalized = css.replace(/\r\n/g, '\n');
  const hideAt = normalized.lastIndexOf('body #appointmentModal .appointment-field.appointment-field--date');
  const showAt = normalized.lastIndexOf('body #appointmentModal.has-edit-date .appointment-field.appointment-field--date');
  const createFlexAt = normalized.lastIndexOf('#appointmentModal.is-create .appointment-field {');
  const createFlexDecl = normalized.indexOf('display: flex !important;', createFlexAt);
  assert.ok(hideAt >= 0 && showAt >= 0, '缺少檔尾日期欄顯示／隱藏覆寫');
  assert.ok(createFlexAt >= 0 && createFlexDecl > createFlexAt && createFlexDecl < createFlexAt + 80, '找不到新增模式 appointment-field display:flex');
  assert.ok(hideAt > createFlexAt && showAt > createFlexAt, '日期欄覆寫必須在 is-create display:flex 之後');
  assert.match(normalized.slice(hideAt, hideAt + 220), /display:\s*none\s*!important/);
  assert.match(normalized.slice(showAt, showAt + 280), /display:\s*flex\s*!important/);
});