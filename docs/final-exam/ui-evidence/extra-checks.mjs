import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '/Users/alikhansagyn/.npm/_npx/fd3bca3c548369c0/node_modules/playwright/index.mjs';

const BASE_URL = 'http://127.0.0.1:5179';
const OUT_DIR = '/Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence';
const SHOTS_DIR = path.join(OUT_DIR, 'screenshots');

const TOMORROW = '2026-12-08';
const CATEGORIES = [
  { id: 'cat-ped', name: 'Pediatrics' },
  { id: 'cat-card', name: 'Cardiology' },
];
const CITIES = ['Almaty', 'Astana'];
const CLINIC_OFFICES = [
  { id: 'off-alm-204', name: 'Room 204', floorId: 'fl-alm-2', floor: 'Floor 2', clinicId: 'cl-alm-central', clinic: 'Central Clinic', cityId: 'city-alm', city: 'Almaty' },
  { id: 'off-ast-101', name: 'Room 101', floorId: 'fl-ast-1', floor: 'Floor 1', clinicId: 'cl-ast-left', clinic: 'Left Bank Clinic', cityId: 'city-ast', city: 'Astana' },
];
const DOCTORS = Array.from({ length: 14 }, (_, i) => ({
  id: `doc-${i + 1}`,
  office: 'Almaty · Central Clinic · Floor 2 · Room 204',
  city: 'Almaty',
  clinicName: 'Central Clinic',
  streetAddress: 'Abay Ave 42',
  officeNumber: 'Room 204',
  locationId: 'off-alm-204',
  consultationFee: 8000,
  category: CATEGORIES[i % 2],
  user: { firstName: `Doctor${i + 1}`, lastName: 'Test', email: `doc${i + 1}@example.test` },
  scheduleSlots: [{ id: `slot-${i + 1}-1`, startAt: `${TOMORROW}T04:00:00.000Z`, endAt: `${TOMORROW}T04:30:00.000Z` }],
}));
const BOOKING_SLOTS = [
  { id: 'slot-doc-1-1', startAt: `${TOMORROW}T04:00:00.000Z`, endAt: `${TOMORROW}T04:30:00.000Z`, status: 'FREE' },
];

async function installRoutes(page, role, state) {
  await page.addInitScript((r) => localStorage.setItem('hp_token', `synth-${r}`), role);
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname.replace(/^\/api/, '');
    const m = route.request().method();
    const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
    if (p === '/time') return json({ offsetMinutes: 0 });
    if (p === '/notifications') return json({ notifications: [], unreadCount: 0 });
    if (p === '/categories') return json({ categories: CATEGORIES });
    if (p === '/doctors/locations') return json({ cities: CITIES });
    if (p === '/me') return json({
      user: {
        id: 'u1', email: `${role.toLowerCase()}@example.test`, firstName: 'Amina', lastName: 'Test',
        phone: '+7 701 555 0100', role, doctorVerificationStatus: 'APPROVED', maskedIin: '9001••••••11', createdAt: '2026-09-01T00:00:00Z',
      },
    });
    if (p === '/doctors') return json({ doctors: DOCTORS });
    if (p.match(/^\/doctors\/[^/]+\/schedule$/)) return json({ doctor: DOCTORS[0], slots: BOOKING_SLOTS });
    if (p.match(/^\/doctors\/[^/]+\/consultation-prices$/)) return json({ visitKind: 'first', prices: { 'in-person': 8000, online: 6500 } });
    if (p.match(/^\/doctors\/[^/]+\/schedule\/[^/]+\/book$/)) {
      return json({ slot: { ...BOOKING_SLOTS[0], status: 'BOOKED', visitPurpose: 'Checkup', consultationType: 'in-person:first' }, reference: 'HP-2026-SYNTH-904' });
    }
    if (p === '/doctors/me') return json({ doctor: state.doctorProfile });
    if (p === '/doctors/me/offices') return json({ offices: CLINIC_OFFICES });
    if (p === '/doctors/me/location' && m === 'PUT') {
      return json({ error: 'Synthetic save failure: clinic location service temporarily unavailable.' }, 500);
    }
    return json({ ok: true });
  });
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const results = {};

  // Check 1: Search Filters dialog keyboard Escape & focus return + Assistant overlap at bottom of /search
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await ctx.newPage();
    await installRoutes(page, 'PATIENT', {});
    await page.goto(`${BASE_URL}/search`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.fd-card');
    await page.click('button:has-text("Filters")');
    await page.waitForSelector('[role="dialog"]');
    const focusedInDialog = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
    await page.keyboard.press('Escape');
    await page.waitForSelector('[role="dialog"]', { state: 'detached' });
    const focusedAfterEsc = await page.evaluate(() => document.activeElement?.textContent?.trim());

    // Scroll to bottom of /search to check assistant launcher vs pagination Next button
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(100);
    const searchBottom = await page.evaluate(() => {
      const fab = document.querySelector('.hp-assistant-launcher')?.getBoundingClientRect();
      const nextBtn = Array.from(document.querySelectorAll('.fd-pagination button')).pop()?.getBoundingClientRect();
      const overlaps = fab && nextBtn
        ? !(fab.right <= nextBtn.left || fab.left >= nextBtn.right || fab.bottom <= nextBtn.top || fab.top >= nextBtn.bottom)
        : false;
      return { fab, nextBtn, overlaps, scrollY: window.scrollY };
    });
    results.searchKeyboardAndBottom = { focusedInDialog, focusedAfterEsc, searchBottom };
    await ctx.close();
  }

  // Check 2: Booking step 4 + confirmation assistant position & overlap at 1366x768 and 390x844
  for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ viewport: vp });
    const page = await ctx.newPage();
    await installRoutes(page, 'PATIENT', {});
    await page.goto(`${BASE_URL}/book/doc-1`, { waitUntil: 'networkidle' });
    await page.click('button:has-text("Continue")');
    await page.locator('.bk-calendar-day.is-available').first().click();
    await page.locator('button:has-text("09:00")').first().click();
    await page.click('button:has-text("Continue")');
    await page.fill('#bk-visit-purpose', 'Routine pediatric checkup');
    await page.check('.bk-confirm-checkbox input[type="checkbox"]');
    await page.click('button:has-text("Continue")');
    await page.waitForSelector('button:has-text("Confirm Appointment")');

    // Measure Step 4 Confirm button vs Assistant launcher
    await page.locator('button:has-text("Confirm Appointment")').scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    const step4Overlap = await page.evaluate(() => {
      const fab = document.querySelector('.hp-assistant-launcher');
      const fabRect = fab?.getBoundingClientRect();
      const fabParent = document.querySelector('.hp-assistant');
      const confirmRect = document.querySelector('button[type="submit"]')?.getBoundingClientRect();
      const shellTransform = getComputedStyle(document.querySelector('.hp-shell')).transform;
      const shellBackdrop = getComputedStyle(document.querySelector('.hp-shell')).backdropFilter;
      const fabStyle = fabParent ? getComputedStyle(fabParent).position : null;
      return {
        fabRect,
        confirmRect,
        fabStyle,
        shellTransform,
        shellBackdrop,
        overlaps: fabRect && confirmRect
          ? !(fabRect.right <= confirmRect.left || fabRect.left >= confirmRect.right || fabRect.bottom <= confirmRect.top || fabRect.top >= confirmRect.bottom)
          : false,
      };
    });

    await page.click('button:has-text("Confirm Appointment")');
    await page.waitForSelector('h1:has-text("Appointment confirmed")');
    await page.waitForTimeout(150);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(100);
    const confirmedBottomOverlap = await page.evaluate(() => {
      const fabRect = document.querySelector('.hp-assistant-launcher')?.getBoundingClientRect();
      const viewApptsRect = document.querySelector('.bk-action-bar.is-confirmed a.button')?.getBoundingClientRect();
      const barRect = document.querySelector('.bk-action-bar.is-confirmed')?.getBoundingClientRect();
      return {
        fabRect,
        viewApptsRect,
        barRect,
        overlapsViewAppts: fabRect && viewApptsRect
          ? !(fabRect.right <= viewApptsRect.left || fabRect.left >= viewApptsRect.right || fabRect.bottom <= viewApptsRect.top || fabRect.top >= viewApptsRect.bottom)
          : false,
        overlapsBar: fabRect && barRect
          ? !(fabRect.right <= barRect.left || fabRect.left >= barRect.right || fabRect.bottom <= barRect.top || fabRect.top >= barRect.bottom)
          : false,
      };
    });
    results[`bookingOverlap_${vp.width}`] = { step4Overlap, confirmedBottomOverlap };
    await ctx.close();
  }

  // Check 3: Failed save on /profile?tab=practice at 390x844 (mobile scroll visibility!)
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await installRoutes(page, 'DOCTOR', {
      doctorProfile: {
        id: 'doc-1', office: 'Almaty · Central Clinic · Floor 2 · Room 204',
        locationId: 'off-alm-204', city: 'Almaty', clinicName: 'Central Clinic',
        streetAddress: 'Abay Ave 42', officeNumber: 'Room 204',
        consultationFee: 8000, category: { id: 'cat-ped', name: 'Pediatrics' },
        user: { firstName: 'Amina', lastName: 'Test' },
      },
    });
    await page.goto(`${BASE_URL}/profile?tab=practice`, { waitUntil: 'networkidle' });
    await page.click('button:has-text("Change address")');
    await page.waitForSelector('#ob-address-editor-heading');
    await page.locator('.pp-address-editor-actions button[type="submit"]').scrollIntoViewIfNeeded();
    await page.click('.pp-address-editor-actions button[type="submit"]');
    await page.waitForSelector('.pp-address-editor form .action-feedback, .pp-address-editor form [role="alert"]');
    await page.waitForTimeout(100);
    await page.screenshot({ path: path.join(SHOTS_DIR, 'doctor-profile-practice-error-390x844.png'), fullPage: false });
    results.practiceFailedSave390 = await page.evaluate(() => {
      const fb = document.querySelector('.pp-address-editor form [role="alert"], .pp-address-editor form .action-feedback');
      const saveBtn = document.querySelector('.pp-address-editor-actions button[type="submit"]');
      const fbRect = fb?.getBoundingClientRect();
      const saveRect = saveBtn?.getBoundingClientRect();
      const headerRect = document.querySelector('.hp-topbar')?.getBoundingClientRect();
      return {
        scrollY: window.scrollY,
        viewportHeight: window.innerHeight,
        headerBottom: headerRect?.bottom,
        feedbackText: fb?.textContent?.trim(),
        feedbackRect: fbRect,
        feedbackVisibleBelowHeader: fbRect ? (fbRect.top >= (headerRect?.bottom ?? 0) && fbRect.bottom <= window.innerHeight) : false,
        feedbackAboveViewport: fbRect ? fbRect.bottom <= (headerRect?.bottom ?? 0) : null,
        saveBtnRect: saveRect,
      };
    });
    await ctx.close();
  }

  fs.writeFileSync(path.join(OUT_DIR, 'extra-measurements.json'), JSON.stringify(results, null, 2));
  await browser.close();
  console.log('EXTRA CHECKS DONE');
}

run().catch((e) => { console.error(e); process.exit(1); });
