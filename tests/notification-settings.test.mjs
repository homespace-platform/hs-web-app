import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { load, hookRuntime, icons, html } from './helpers/notification-runtime.mjs';

const CATEGORIES = ['LISTING', 'CONTRACT', 'PAYMENT', 'APPOINTMENT', 'RENTAL_REQUEST', 'ACCOUNT', 'SYSTEM', 'NEWS'];

async function render(items) {
  const service = load('services/notification.service.ts', {
    '@/lib/axios-client': {}, '@/types/notification.type': { NOTIFICATION_CATEGORIES: CATEGORIES },
  });
  const runtime = hookRuntime();
  const Component = load('components/settings/sections/NotificationsSection.tsx', {
    react: runtime.hooks, 'lucide-react': icons, sonner: { toast: {} },
    '@/components/ui/switch': { Switch: ({ checked, disabled, ...p }) =>
      React.createElement('input', { type: 'checkbox', readOnly: true, checked, disabled, ...p }) },
    '@/components/ui/button': { Button: ({ children }) => React.createElement('button', null, children) },
    '@/components/common/PolicyDialog': { PolicyNotice: () => null },
    '@/features/auth/useAuth': { useAuth: () => ({ authenticated: true, initialized: true, userId: 'u', login() {} }) },
    '@/services/notification.service': { __esModule: true, ...service, default: { getPreferences: async () => items } },
    '@/services/notification-push.service': { disablePush() {}, enablePush() {}, getPushStatus: () => 'disabled',
      isPushConfigured: () => false, isPushOptedIn: () => false },
    '@/utils/apiError': { getApiErrorMessage: () => 'x' },
  }, { window: { addEventListener() {}, removeEventListener() {} }, Notification: { permission: 'default' } }).default;
  runtime.mount(Component);
  await runtime.settle();
  return html(runtime);
}

test('email toggles include listing violations and show server values and notes', async () => {
  const markup = await render(CATEGORIES.map(category => ({ category, push: true, email: ['CONTRACT', 'PAYMENT'].includes(category) })));
  const email = Object.fromEntries([...markup.matchAll(/<input[^>]*>/g)].map(m => m[0])
    .filter(tag => tag.includes(' - Email'))
    .map(tag => [tag.match(/aria-label="([^"]*) - Email"/)[1], { disabled: /disabled=""/.test(tag), checked: /checked=""/.test(tag) }]));
  const open = Object.keys(email).filter(k => !email[k].disabled);
  assert.equal(open.length, 4, JSON.stringify(email));
  assert.deepEqual(email['Tin đăng cho thuê'], { checked: false, disabled: false });
  assert.match(markup, /Nhận email khi tin đăng của bạn bị khóa do vi phạm/);
  for (const title of ['Thanh toán &amp; Hóa đơn', 'Hợp đồng thuê &amp; Đặt cọc']) assert.ok(open.includes(title) && email[title].checked, title);
  assert.equal(Object.keys(email).length, 4, 'only email-capable categories render an Email toggle');
  assert.doesNotMatch(markup, /Sắp có/);
  // Email-capable categories are listed first.
  const order = [...markup.matchAll(/data-category="([A-Z_]+)"/g)].map((m) => m[1]);
  assert.deepEqual(new Set(order.slice(0, 4)), new Set(['SYSTEM', 'PAYMENT', 'CONTRACT', 'LISTING']));
  assert.match(markup, /Biên nhận thanh toán luôn được gửi qua email kèm file PDF\./);
  assert.match(markup, /Ký xong hợp đồng cọc, bạn nhận PDF cọc\./);
  assert.match(markup, /Khi ký xong hợp đồng thuê, bạn nhận PDF thuê kèm bản cọc nếu có\./);
});
