const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, `找不到測試區段：${start}`);
  return source.slice(a, b);
}

function setup({ isCreate = false } = {}) {
  const elements = {
    appointment_date: { value: '' },
    hour_select: { value: '16' },
    minute_select: { value: '25' },
    start_time: { value: '' }
  };
  const appointmentModal = {
    classList: { contains: name => name === 'is-create' && isCreate }
  };
  const document = { getElementById: id => id === 'appointmentModal' ? appointmentModal : elements[id] };
  const ctx = vm.createContext({ Date, Intl, document });
  vm.runInContext(section('          function toTaipeiIsoForApi(', '          // 編輯／刪除時送回後端的「原本身分」'), ctx);
  return { ctx, elements };
}

test('編輯模式日期欄預設使用事件的台北日期', () => {
  const e = setup();
  e.ctx.setAppointmentDateForEdit(new Date('2026-12-03T00:30:00+08:00'));
  assert.equal(e.elements.appointment_date.value, '2026-12-03');
});

test('編輯模式改日期後 start_time 換日並保留所選時分', () => {
  const e = setup();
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
