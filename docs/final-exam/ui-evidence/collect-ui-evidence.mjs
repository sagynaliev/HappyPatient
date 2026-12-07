import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '/Users/alikhansagyn/.npm/_npx/fd3bca3c548369c0/node_modules/playwright/index.mjs';

const BASE_URL = 'http://127.0.0.1:5179';
const OUT_DIR = '/Users/alikhansagyn/Documents/HappyPatient/docs/final-exam/ui-evidence';
const SHOTS_DIR = path.join(OUT_DIR, 'screenshots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

// Synthetic future/past dates relative to 2026-12-07T15:46:33+05:00
const NOW_ISO = '2026-12-07T10:46:33.000Z';
const TOMORROW = '2026-12-08';
const DAY_AFTER = '2026-12-09';
const YESTERDAY = '2026-12-06';

const CATEGORIES = [
  { id: 'cat-ped', name: 'Pediatrics' },
  { id: 'cat-card', name: 'Cardiology' },
  { id: 'cat-derm', name: 'Dermatology' },
  { id: 'cat-neuro', name: 'Neurology' },
  { id: 'cat-ent', name: 'ENT' },
  { id: 'cat-ortho', name: 'Orthopedics' },
  { id: 'cat-oph', name: 'Ophthalmology' },
  { id: 'cat-ther', name: 'General Therapy' },
];

const CITIES = ['Almaty', 'Astana', 'Shymkent'];

const CLINIC_OFFICES = [
  { id: 'off-alm-204', name: 'Room 204', floorId: 'fl-alm-2', floor: 'Floor 2', clinicId: 'cl-alm-central', clinic: 'Central Clinic', cityId: 'city-alm', city: 'Almaty' },
  { id: 'off-alm-205', name: 'Room 205', floorId: 'fl-alm-2', floor: 'Floor 2', clinicId: 'cl-alm-central', clinic: 'Central Clinic', cityId: 'city-alm', city: 'Almaty' },
  { id: 'off-alm-301', name: 'Room 301', floorId: 'fl-alm-3', floor: 'Floor 3', clinicId: 'cl-alm-central', clinic: 'Central Clinic', cityId: 'city-alm', city: 'Almaty' },
  { id: 'off-alm-n102', name: 'Room 102', floorId: 'fl-alm-n1', floor: 'Floor 1', clinicId: 'cl-alm-north', clinic: 'Dostyk Medical Hub', cityId: 'city-alm', city: 'Almaty' },
  { id: 'off-ast-101', name: 'Room 101', floorId: 'fl-ast-1', floor: 'Floor 1', clinicId: 'cl-ast-left', clinic: 'Left Bank Clinic', cityId: 'city-ast', city: 'Astana' },
  { id: 'off-ast-202', name: 'Room 202', floorId: 'fl-ast-2', floor: 'Floor 2', clinicId: 'cl-ast-left', clinic: 'Left Bank Clinic', cityId: 'city-ast', city: 'Astana' },
  { id: 'off-shy-105', name: 'Room 105', floorId: 'fl-shy-1', floor: 'Floor 1', clinicId: 'cl-shy-south', clinic: 'South Care Center', cityId: 'city-shy', city: 'Shymkent' },
];

const SYNTHETIC_DOCTORS = [
  { id: 'doc-1', firstName: 'Amina', lastName: 'Suleimenova', email: 'amina.suleimenova@example.test', category: CATEGORIES[0], city: 'Almaty', clinicName: 'Central Clinic', streetAddress: 'Abay Ave 42', officeNumber: 'Room 204', office: 'Almaty · Central Clinic · Floor 2 · Room 204', locationId: 'off-alm-204', fee: 8000, slotStart: `${TOMORROW}T04:00:00.000Z`, slotEnd: `${TOMORROW}T04:30:00.000Z` },
  { id: 'doc-2', firstName: 'Timur', lastName: 'Kassymov', email: 'timur.kassymov@example.test', category: CATEGORIES[1], city: 'Almaty', clinicName: 'Dostyk Medical Hub', streetAddress: 'Dostyk Ave 110', officeNumber: 'Room 102', office: 'Almaty · Dostyk Medical Hub · Floor 1 · Room 102', locationId: 'off-alm-n102', fee: 12000, slotStart: `${TOMORROW}T05:00:00.000Z`, slotEnd: `${TOMORROW}T05:30:00.000Z` },
  { id: 'doc-3', firstName: 'Dana', lastName: 'Nurlanova', email: 'dana.nurlanova@example.test', category: CATEGORIES[2], city: 'Astana', clinicName: 'Left Bank Clinic', streetAddress: 'Turan Ave 18', officeNumber: 'Room 101', office: 'Astana · Left Bank Clinic · Floor 1 · Room 101', locationId: 'off-ast-101', fee: 9500, slotStart: `${TOMORROW}T06:00:00.000Z`, slotEnd: `${TOMORROW}T06:30:00.000Z` },
  { id: 'doc-4', firstName: 'Ruslan', lastName: 'Bekturov', email: 'ruslan.bekturov@example.test', category: CATEGORIES[3], city: 'Almaty', clinicName: 'Central Clinic', streetAddress: 'Abay Ave 42', officeNumber: 'Room 301', office: 'Almaty · Central Clinic · Floor 3 · Room 301', locationId: 'off-alm-301', fee: 11000, slotStart: `${DAY_AFTER}T04:30:00.000Z`, slotEnd: `${DAY_AFTER}T05:00:00.000Z` },
  { id: 'doc-5', firstName: 'Madina', lastName: 'Alimova', email: 'madina.alimova@example.test', category: CATEGORIES[4], city: 'Shymkent', clinicName: 'South Care Center', streetAddress: 'Tauke Khan Ave 15', officeNumber: 'Room 105', office: 'Shymkent · South Care Center · Floor 1 · Room 105', locationId: 'off-shy-105', fee: 7500, slotStart: `${TOMORROW}T07:00:00.000Z`, slotEnd: `${TOMORROW}T07:30:00.000Z` },
  { id: 'doc-6', firstName: 'Serik', lastName: 'Ospanov', email: 'serik.ospanov@example.test', category: CATEGORIES[5], city: 'Astana', clinicName: 'Left Bank Clinic', streetAddress: 'Turan Ave 18', officeNumber: 'Room 202', office: 'Astana · Left Bank Clinic · Floor 2 · Room 202', locationId: 'off-ast-202', fee: 10500, slotStart: `${DAY_AFTER}T08:00:00.000Z`, slotEnd: `${DAY_AFTER}T08:30:00.000Z` },
  { id: 'doc-7', firstName: 'Aigerim', lastName: 'Tolegenova', email: 'aigerim.tolegenova@example.test', category: CATEGORIES[6], city: 'Almaty', clinicName: 'Central Clinic', streetAddress: 'Abay Ave 42', officeNumber: 'Room 205', office: 'Almaty · Central Clinic · Floor 2 · Room 205', locationId: 'off-alm-205', fee: 8500, slotStart: `${TOMORROW}T09:00:00.000Z`, slotEnd: `${TOMORROW}T09:30:00.000Z` },
  { id: 'doc-8', firstName: 'Nurlan', lastName: 'Serikov', email: 'nurlan.serikov@example.test', category: CATEGORIES[7], city: 'Almaty', clinicName: 'Dostyk Medical Hub', streetAddress: 'Dostyk Ave 110', officeNumber: 'Room 102', office: 'Almaty · Dostyk Medical Hub · Floor 1 · Room 102', locationId: 'off-alm-n102', fee: 6500, slotStart: `${TOMORROW}T10:00:00.000Z`, slotEnd: `${TOMORROW}T10:30:00.000Z` },
  { id: 'doc-9', firstName: 'Kamila', lastName: 'Zhumabaeva', email: 'kamila.zhumabaeva@example.test', category: CATEGORIES[0], city: 'Astana', clinicName: 'Left Bank Clinic', streetAddress: 'Turan Ave 18', officeNumber: 'Room 101', office: 'Astana · Left Bank Clinic · Floor 1 · Room 101', locationId: 'off-ast-101', fee: 9000, slotStart: `${DAY_AFTER}T05:00:00.000Z`, slotEnd: `${DAY_AFTER}T05:30:00.000Z` },
  { id: 'doc-10', firstName: 'Dias', lastName: 'Karimov', email: 'dias.karimov@example.test', category: CATEGORIES[1], city: 'Almaty', clinicName: 'Central Clinic', streetAddress: 'Abay Ave 42', officeNumber: 'Room 204', office: 'Almaty · Central Clinic · Floor 2 · Room 204', locationId: 'off-alm-204', fee: 14000, slotStart: `${TOMORROW}T11:00:00.000Z`, slotEnd: `${TOMORROW}T11:30:00.000Z` },
  { id: 'doc-11', firstName: 'Saule', lastName: 'Kairatova', email: 'saule.kairatova@example.test', category: CATEGORIES[2], city: 'Almaty', clinicName: 'Central Clinic', streetAddress: 'Abay Ave 42', officeNumber: 'Room 205', office: 'Almaty · Central Clinic · Floor 2 · Room 205', locationId: 'off-alm-205', fee: 9500, slotStart: `${DAY_AFTER}T06:00:00.000Z`, slotEnd: `${DAY_AFTER}T06:30:00.000Z` },
  { id: 'doc-12', firstName: 'Erkebulan', lastName: 'Mukashev', email: 'erkebulan.mukashev@example.test', category: CATEGORIES[3], city: 'Shymkent', clinicName: 'South Care Center', streetAddress: 'Tauke Khan Ave 15', officeNumber: 'Room 105', office: 'Shymkent · South Care Center · Floor 1 · Room 105', locationId: 'off-shy-105', fee: 10000, slotStart: `${DAY_AFTER}T07:00:00.000Z`, slotEnd: `${DAY_AFTER}T07:30:00.000Z` },
  { id: 'doc-13', firstName: 'Zarina', lastName: 'Bekova', email: 'zarina.bekova@example.test', category: CATEGORIES[4], city: 'Almaty', clinicName: 'Central Clinic', streetAddress: 'Abay Ave 42', officeNumber: 'Room 301', office: 'Almaty · Central Clinic · Floor 3 · Room 301', locationId: 'off-alm-301', fee: 7000, slotStart: `${TOMORROW}T12:00:00.000Z`, slotEnd: `${TOMORROW}T12:30:00.000Z` },
  { id: 'doc-14', firstName: 'Arman', lastName: 'Omarov', email: 'arman.omarov@example.test', category: CATEGORIES[5], city: 'Almaty', clinicName: 'Dostyk Medical Hub', streetAddress: 'Dostyk Ave 110', officeNumber: 'Room 102', office: 'Almaty · Dostyk Medical Hub · Floor 1 · Room 102', locationId: 'off-alm-n102', fee: 11500, slotStart: `${DAY_AFTER}T09:00:00.000Z`, slotEnd: `${DAY_AFTER}T09:30:00.000Z` },
].map((d) => ({
  id: d.id,
  office: d.office,
  city: d.city,
  clinicName: d.clinicName,
  streetAddress: d.streetAddress,
  officeNumber: d.officeNumber,
  locationId: d.locationId,
  consultationFee: d.fee,
  category: d.category,
  user: { firstName: d.firstName, lastName: d.lastName, email: d.email },
  scheduleSlots: [{ id: `slot-${d.id}-1`, startAt: d.slotStart, endAt: d.slotEnd }],
}));

const BOOKING_SLOTS = [
  { id: 'slot-doc-1-1', startAt: `${TOMORROW}T04:00:00.000Z`, endAt: `${TOMORROW}T04:30:00.000Z`, status: 'FREE' },
  { id: 'slot-doc-1-2', startAt: `${TOMORROW}T05:30:00.000Z`, endAt: `${TOMORROW}T06:00:00.000Z`, status: 'FREE' },
  { id: 'slot-doc-1-3', startAt: `${DAY_AFTER}T04:00:00.000Z`, endAt: `${DAY_AFTER}T04:30:00.000Z`, status: 'FREE' },
];

const MANAGER_APPOINTMENTS = [
  { id: 'appt-1', reference: 'HP-2026-1001', doctorId: 'doc-1', patient: 'Ayan Toleuov', doctor: 'Dr. Amina Suleimenova', specialty: 'Pediatrics', date: `${TOMORROW}T04:00:00.000Z`, endAt: `${TOMORROW}T04:30:00.000Z`, status: 'Booked', purpose: 'Annual pediatric checkup and vaccination plan', location: 'Almaty, Central Clinic, Abay Ave 42, Room 204', checkedInAt: null },
  { id: 'appt-2', reference: 'HP-2026-1002', doctorId: 'doc-2', patient: 'Malika Rysbekova', doctor: 'Dr. Timur Kassymov', specialty: 'Cardiology', date: `${TOMORROW}T05:00:00.000Z`, endAt: `${TOMORROW}T05:30:00.000Z`, status: 'Checked in', purpose: 'Follow-up ECG and blood pressure review', location: 'Almaty, Dostyk Medical Hub, Dostyk Ave 110, Room 102', checkedInAt: `${TOMORROW}T04:50:00.000Z` },
  { id: 'appt-3', reference: 'HP-2026-1003', doctorId: 'doc-3', patient: 'Daniyar Akhmet', doctor: 'Dr. Dana Nurlanova', specialty: 'Dermatology', date: `${TOMORROW}T06:00:00.000Z`, endAt: `${TOMORROW}T06:30:00.000Z`, status: 'Booked', purpose: 'Skin allergy consultation', location: 'Astana, Left Bank Clinic, Turan Ave 18, Room 101', checkedInAt: null },
  { id: 'appt-4', reference: 'HP-2026-1004', doctorId: 'doc-1', patient: 'Zere Nurpeisova', doctor: 'Dr. Amina Suleimenova', specialty: 'Pediatrics', date: `${YESTERDAY}T06:00:00.000Z`, endAt: `${YESTERDAY}T06:30:00.000Z`, status: 'Checked in', purpose: 'Follow-up respiratory assessment', location: 'Almaty, Central Clinic, Abay Ave 42, Room 204', checkedInAt: `${YESTERDAY}T05:45:00.000Z` },
  { id: 'appt-5', reference: 'HP-2026-1005', doctorId: 'doc-4', patient: 'Olzhas Sadykov', doctor: 'Dr. Ruslan Bekturov', specialty: 'Neurology', date: `${DAY_AFTER}T04:30:00.000Z`, endAt: `${DAY_AFTER}T05:00:00.000Z`, status: 'Booked', purpose: 'Recurring migraine evaluation', location: 'Almaty, Central Clinic, Abay Ave 42, Room 301', checkedInAt: null },
  { id: 'appt-6', reference: 'HP-2026-1006', doctorId: 'doc-5', patient: 'Gulnaz Esenova', doctor: 'Dr. Madina Alimova', specialty: 'ENT', date: `${TOMORROW}T07:00:00.000Z`, endAt: `${TOMORROW}T07:30:00.000Z`, status: 'Booked', purpose: 'Sinusitis checkup', location: 'Shymkent, South Care Center, Tauke Khan Ave 15, Room 105', checkedInAt: null },
  { id: 'appt-7', reference: 'HP-2026-1007', doctorId: 'doc-6', patient: 'Baurzhan Tuleev', doctor: 'Dr. Serik Ospanov', specialty: 'Orthopedics', date: `${DAY_AFTER}T08:00:00.000Z`, endAt: `${DAY_AFTER}T08:30:00.000Z`, status: 'Booked', purpose: 'Knee pain after running', location: 'Astana, Left Bank Clinic, Turan Ave 18, Room 202', checkedInAt: null },
  { id: 'appt-8', reference: 'HP-2026-1008', doctorId: 'doc-7', patient: 'Aisulu Kadyrova', doctor: 'Dr. Aigerim Tolegenova', specialty: 'Ophthalmology', date: `${TOMORROW}T09:00:00.000Z`, endAt: `${TOMORROW}T09:30:00.000Z`, status: 'Checked in', purpose: 'Vision screening and prescription', location: 'Almaty, Central Clinic, Abay Ave 42, Room 205', checkedInAt: `${TOMORROW}T08:50:00.000Z` },
  { id: 'appt-9', reference: 'HP-2026-1009', doctorId: 'doc-8', patient: 'Talgat Zhakupov', doctor: 'Dr. Nurlan Serikov', specialty: 'General Therapy', date: `${TOMORROW}T10:00:00.000Z`, endAt: `${TOMORROW}T10:30:00.000Z`, status: 'Booked', purpose: 'General checkup and blood test referral', location: 'Almaty, Dostyk Medical Hub, Dostyk Ave 110, Room 102', checkedInAt: null },
  { id: 'appt-10', reference: 'HP-2026-1010', doctorId: 'doc-10', patient: 'Dinara Mukhtarova', doctor: 'Dr. Dias Karimov', specialty: 'Cardiology', date: `${TOMORROW}T11:00:00.000Z`, endAt: `${TOMORROW}T11:30:00.000Z`, status: 'Booked', purpose: 'Chest discomfort consultation', location: 'Almaty, Central Clinic, Abay Ave 42, Room 204', checkedInAt: null },
  { id: 'appt-11', reference: 'HP-2026-1011', doctorId: 'doc-11', patient: 'Alisher Sabitov', doctor: 'Dr. Saule Kairatova', specialty: 'Dermatology', date: `${DAY_AFTER}T06:00:00.000Z`, endAt: `${DAY_AFTER}T06:30:00.000Z`, status: 'Booked', purpose: 'Mole check', location: 'Almaty, Central Clinic, Abay Ave 42, Room 205', checkedInAt: null },
  { id: 'appt-12', reference: 'HP-2026-1012', doctorId: 'doc-1', patient: 'Symbat Kenzheeva', doctor: 'Dr. Amina Suleimenova', specialty: 'Pediatrics', date: `${DAY_AFTER}T05:00:00.000Z`, endAt: `${DAY_AFTER}T05:30:00.000Z`, status: 'Booked', purpose: 'Growth milestone consultation', location: 'Almaty, Central Clinic, Abay Ave 42, Room 204', checkedInAt: null },
  { id: 'appt-13', reference: 'HP-2026-1013', doctorId: 'doc-12', patient: 'Nursultan Abenov', doctor: 'Dr. Erkebulan Mukashev', specialty: 'Neurology', date: `${DAY_AFTER}T07:00:00.000Z`, endAt: `${DAY_AFTER}T07:30:00.000Z`, status: 'Booked', purpose: 'Posture and nerve check', location: 'Shymkent, South Care Center, Tauke Khan Ave 15, Room 105', checkedInAt: null },
  { id: 'appt-14', reference: 'HP-2026-1014', doctorId: 'doc-13', patient: 'Marzhan Duisenova', doctor: 'Dr. Zarina Bekova', specialty: 'ENT', date: `${TOMORROW}T12:00:00.000Z`, endAt: `${TOMORROW}T12:30:00.000Z`, status: 'Checked in', purpose: 'Hearing test review', location: 'Almaty, Central Clinic, Abay Ave 42, Room 301', checkedInAt: `${TOMORROW}T11:50:00.000Z` },
  { id: 'appt-15', reference: 'HP-2026-1015', doctorId: 'doc-14', patient: 'Askar Baitursyn', doctor: 'Dr. Arman Omarov', specialty: 'Orthopedics', date: `${DAY_AFTER}T09:00:00.000Z`, endAt: `${DAY_AFTER}T09:30:00.000Z`, status: 'Booked', purpose: 'Shoulder mobility check', location: 'Almaty, Dostyk Medical Hub, Dostyk Ave 110, Room 102', checkedInAt: null },
];

const FRONT_DESK_APPOINTMENTS = [
  { id: 'fd-1', startAt: '2026-12-07T11:00:00.000Z', endAt: '2026-12-07T11:30:00.000Z', status: 'BOOKED', visitPurpose: 'Pediatric checkup', checkedInAt: null, reference: 'HP-2026-2001', patient: { id: 'pat-1', name: 'Ayan Toleuov', email: 'ayan.t@example.test', phone: '+7 701 555 0101' }, doctor: { name: 'Dr. Amina Suleimenova', specialty: 'Pediatrics', office: 'Almaty · Central Clinic · Room 204' } },
  { id: 'fd-2', startAt: '2026-12-07T10:50:00.000Z', endAt: '2026-12-07T11:20:00.000Z', status: 'OCCUPIED', visitPurpose: 'Blood pressure follow-up', checkedInAt: '2026-12-07T10:35:00.000Z', reference: 'HP-2026-2002', patient: { id: 'pat-2', name: 'Malika Rysbekova', email: 'malika.r@example.test', phone: '+7 701 555 0102' }, doctor: { name: 'Dr. Timur Kassymov', specialty: 'Cardiology', office: 'Almaty · Dostyk Medical Hub · Room 102' } },
  { id: 'fd-3', startAt: '2026-12-07T12:00:00.000Z', endAt: '2026-12-07T12:30:00.000Z', status: 'BOOKED', visitPurpose: 'Pediatric immunization review', checkedInAt: null, reference: 'HP-2026-2003', patient: { id: 'pat-3', name: 'Zere Nurpeisova', email: 'zere.n@example.test', phone: '+7 701 555 0103' }, doctor: { name: 'Dr. Amina Suleimenova', specialty: 'Pediatrics', office: 'Almaty · Central Clinic · Room 204' } },
  { id: 'fd-4', startAt: '2026-12-07T12:30:00.000Z', endAt: '2026-12-07T13:00:00.000Z', status: 'BOOKED', visitPurpose: 'Dermatology rash check', checkedInAt: null, reference: 'HP-2026-2004', patient: { id: 'pat-4', name: 'Daniyar Akhmet', email: 'daniyar.a@example.test', phone: '+7 701 555 0104' }, doctor: { name: 'Dr. Saule Kairatova', specialty: 'Dermatology', office: 'Almaty · Central Clinic · Room 205' } },
  { id: 'fd-5', startAt: '2026-12-07T13:00:00.000Z', endAt: '2026-12-07T13:30:00.000Z', status: 'OCCUPIED', visitPurpose: 'Eye examination', checkedInAt: '2026-12-07T12:48:00.000Z', reference: 'HP-2026-2005', patient: { id: 'pat-5', name: 'Aisulu Kadyrova', email: 'aisulu.k@example.test', phone: '+7 701 555 0105' }, doctor: { name: 'Dr. Aigerim Tolegenova', specialty: 'Ophthalmology', office: 'Almaty · Central Clinic · Room 205' } },
];

const USERS = {
  PATIENT: {
    id: 'user-pat-1',
    email: 'synthetic.patient@example.test',
    firstName: 'Alina',
    lastName: 'Nurmagambetova',
    phone: '+7 701 555 0199',
    role: 'PATIENT',
    maskedIin: '9504••••••12',
    createdAt: '2026-09-15T08:00:00.000Z',
  },
  DOCTOR: {
    id: 'user-doc-1',
    email: 'amina.suleimenova@example.test',
    firstName: 'Amina',
    lastName: 'Suleimenova',
    phone: '+7 701 555 0144',
    role: 'DOCTOR',
    doctorVerificationStatus: 'APPROVED',
    maskedIin: '8803••••••34',
    createdAt: '2026-08-20T08:00:00.000Z',
  },
  MANAGER: {
    id: 'user-mgr-1',
    email: 'synthetic.manager@example.test',
    firstName: 'Sanzhar',
    lastName: 'Bektasov',
    phone: '+7 701 555 0100',
    role: 'MANAGER',
    maskedIin: '8501••••••90',
    createdAt: '2026-08-01T08:00:00.000Z',
  },
  FRONT_DESK: {
    id: 'user-fd-1',
    email: 'synthetic.frontdesk@example.test',
    firstName: 'Aida',
    lastName: 'Kalmuratova',
    phone: '+7 701 555 0155',
    role: 'FRONT_DESK',
    maskedIin: '9207••••••56',
    createdAt: '2026-08-10T08:00:00.000Z',
  },
};

function createState() {
  return {
    role: 'PATIENT',
    searchMode: 'normal', // 'normal' | 'empty' | 'error'
    doctorProfile: {
      id: 'doc-1',
      office: 'Almaty · Central Clinic · Floor 2 · Room 204',
      locationId: 'off-alm-204',
      city: 'Almaty',
      clinicName: 'Central Clinic',
      streetAddress: 'Abay Ave 42',
      officeNumber: 'Room 204',
      consultationFee: 8000,
      category: { id: 'cat-ped', name: 'Pediatrics' },
      user: { firstName: 'Amina', lastName: 'Suleimenova' },
    },
    doctorVerificationStatus: 'APPROVED', // 'APPROVED' | 'REJECTED' | 'PENDING'
    failNextLocationSave: false,
    personalProfile: { ...USERS.DOCTOR },
    apiRequests: [],
  };
}

async function installMockApi(page, state) {
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const apiPath = url.pathname.replace(/^\/api/, '');
    const method = req.method();
    state.apiRequests.push({ method, path: apiPath + url.search });

    const json = (body, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });

    if (apiPath === '/time') return json({ offsetMinutes: 0, now: NOW_ISO });
    if (apiPath === '/notifications') return json({ notifications: [], unreadCount: 0 });
    if (apiPath === '/categories') return json({ categories: CATEGORIES });
    if (apiPath === '/doctors/locations') return json({ cities: CITIES });

    if (apiPath === '/me' && method === 'GET') {
      const user = state.role === 'DOCTOR'
        ? { ...state.personalProfile, doctorVerificationStatus: state.doctorVerificationStatus }
        : USERS[state.role];
      return json({ user });
    }
    if (apiPath === '/me' && method === 'PATCH') {
      const body = JSON.parse(req.postData() || '{}');
      state.personalProfile = {
        ...state.personalProfile,
        firstName: body.firstName ?? state.personalProfile.firstName,
        lastName: body.lastName ?? state.personalProfile.lastName,
        phone: body.phone ?? null,
      };
      return json({ user: state.personalProfile });
    }

    if (apiPath === '/doctors' && method === 'GET') {
      if (state.searchMode === 'error') {
        return json({ error: 'Synthetic API 500 error for search state inspection.' }, 500);
      }
      if (state.searchMode === 'empty') {
        return json({ doctors: [] });
      }
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const cat = (url.searchParams.get('category') || '').trim().toLowerCase();
      const city = (url.searchParams.get('city') || '').trim().toLowerCase();
      const filtered = SYNTHETIC_DOCTORS.filter((d) => {
        if (q) {
          const hay = `${d.user.firstName} ${d.user.lastName} ${d.category.name} ${d.clinicName || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (cat && d.category.name.toLowerCase() !== cat) return false;
        if (city && (d.city || '').toLowerCase() !== city) return false;
        return true;
      });
      return json({ doctors: filtered });
    }

    const scheduleMatch = apiPath.match(/^\/doctors\/([^/]+)\/schedule$/);
    if (scheduleMatch && method === 'GET') {
      const doc = SYNTHETIC_DOCTORS.find((d) => d.id === scheduleMatch[1]) || SYNTHETIC_DOCTORS[0];
      return json({ doctor: doc, slots: BOOKING_SLOTS });
    }

    const pricesMatch = apiPath.match(/^\/doctors\/([^/]+)\/consultation-prices$/);
    if (pricesMatch && method === 'GET') {
      return json({ visitKind: 'first', prices: { 'in-person': 8000, online: 6500 } });
    }

    const bookMatch = apiPath.match(/^\/doctors\/([^/]+)\/schedule\/([^/]+)\/book$/);
    if (bookMatch && method === 'POST') {
      const body = JSON.parse(req.postData() || '{}');
      const found = BOOKING_SLOTS.find((s) => s.id === bookMatch[2]) || BOOKING_SLOTS[0];
      return json({
        slot: {
          ...found,
          status: 'BOOKED',
          visitPurpose: body.visitPurpose,
          consultationType: `${body.channel || 'in-person'}:first`,
        },
        reference: 'HP-2026-SYNTH-904',
      });
    }

    if (apiPath === '/doctors/me' && method === 'GET') {
      return json({ doctor: state.doctorProfile });
    }
    if (apiPath === '/doctors/me/offices' && method === 'GET') {
      return json({ offices: CLINIC_OFFICES });
    }
    if (apiPath === '/doctors/me/location' && method === 'PUT') {
      if (state.failNextLocationSave) {
        state.failNextLocationSave = false;
        return json({ error: 'Synthetic save failure: clinic location service temporarily unavailable.' }, 500);
      }
      const body = JSON.parse(req.postData() || '{}');
      if (body.locationId) {
        const chosen = CLINIC_OFFICES.find((o) => o.id === body.locationId);
        if (!chosen) return json({ error: 'Choose an active office from the clinic list.' }, 400);
        state.doctorProfile = {
          ...state.doctorProfile,
          locationId: chosen.id,
          city: chosen.city,
          clinicName: chosen.clinic,
          officeNumber: chosen.name,
          streetAddress: body.streetAddress ?? null,
          office: `${chosen.city} · ${chosen.clinic} · ${chosen.floor} · ${chosen.name}`,
        };
      } else {
        state.doctorProfile = {
          ...state.doctorProfile,
          locationId: null,
          city: body.city,
          clinicName: body.clinicName,
          streetAddress: body.streetAddress,
          officeNumber: body.officeNumber,
          office: [body.city, body.clinicName, body.officeNumber].filter(Boolean).join(' · '),
        };
      }
      return json({ doctor: state.doctorProfile });
    }

    if (apiPath === '/doctors/me/application' && method === 'GET') {
      const status = state.doctorVerificationStatus;
      return json({
        doctor: {
          id: 'doc-1',
          verificationStatus: status,
          category: { id: 'cat-ped', name: 'Pediatrics' },
          application: {
            documentName: 'pediatrics-board-certificate-2026.pdf',
            documentType: 'application/pdf',
            documentSize: 248320,
            submittedAt: '2026-11-10T09:30:00.000Z',
            reviewedAt: status === 'PENDING' ? null : '2026-11-12T14:00:00.000Z',
            rejectionReason: status === 'REJECTED' ? 'Please upload a clearer scan showing the license registration number and expiry date.' : null,
            version: 1,
          },
        },
      });
    }

    if (apiPath === '/manager/doctors' && method === 'GET') {
      return json({
        doctors: SYNTHETIC_DOCTORS.map((d) => ({
          id: d.id,
          name: `Dr. ${d.user.firstName} ${d.user.lastName}`,
          email: d.user.email,
          specialty: d.category.name,
          office: d.office,
          status: 'APPROVED',
          createdAt: '2026-09-01T08:00:00.000Z',
          scheduleSlots: [],
        })),
      });
    }

    if (apiPath === '/manager/appointments' && method === 'GET') {
      const doctorId = url.searchParams.get('doctorId') || '';
      const statusParam = url.searchParams.get('status') || '';
      const filtered = MANAGER_APPOINTMENTS.filter((a) => {
        if (doctorId && a.doctorId !== doctorId) return false;
        if (statusParam === 'BOOKED' && a.status !== 'Booked') return false;
        if (statusParam === 'OCCUPIED' && a.status !== 'Checked in') return false;
        return true;
      });
      return json({ appointments: filtered });
    }

    if (apiPath === '/front-desk/appointments' && method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const filtered = q
        ? FRONT_DESK_APPOINTMENTS.filter((a) =>
            `${a.patient?.name || ''} ${a.reference} ${a.doctor.name} ${a.doctor.specialty}`.toLowerCase().includes(q),
          )
        : FRONT_DESK_APPOINTMENTS;
      return json({ appointments: filtered });
    }

    return json({ ok: true });
  });
}

async function inspectLayout(page, label, extraSelectors = []) {
  return page.evaluate(({ label, extraSelectors }) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const doc = document.documentElement;
    const hOverflow = doc.scrollWidth > doc.clientWidth;
    const scrollY = window.scrollY;
    const headerEl = document.querySelector('.hp-topbar, .topbar');
    const headerRect = headerEl ? headerEl.getBoundingClientRect() : null;
    const assistantBtn = document.querySelector('.hp-assistant-fab, .hp-assistant-trigger, [class*="assistant"] button');
    const assistantRect = assistantBtn ? assistantBtn.getBoundingClientRect() : null;

    const extras = {};
    for (const sel of extraSelectors) {
      const el = document.querySelector(sel);
      if (el) {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        extras[sel] = {
          text: (el.textContent || '').trim().slice(0, 120),
          rect: { top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) },
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          clippedX: el.scrollWidth > el.clientWidth + 1,
          whiteSpace: cs.whiteSpace,
          overflowX: cs.overflowX,
          coveredByHeader: headerRect ? r.top < headerRect.bottom && r.bottom > headerRect.top : false,
          overlapsAssistant: assistantRect
            ? !(r.right <= assistantRect.left || r.left >= assistantRect.right || r.bottom <= assistantRect.top || r.top >= assistantRect.bottom)
            : false,
        };
      }
    }

    // Also inspect all visible buttons/links/action bars for assistant overlap or viewport clipping
    const clippedControls = [];
    const assistantOverlaps = [];
    document.querySelectorAll('button, a.button, input, select').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (r.right > vw + 1 || r.left < -1) {
        clippedControls.push({ tag: el.tagName, text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 50), left: Math.round(r.left), right: Math.round(r.right), vw });
      }
      if (assistantRect && el !== assistantBtn && !el.closest('.hp-assistant')) {
        const overlaps = !(r.right <= assistantRect.left || r.left >= assistantRect.right || r.bottom <= assistantRect.top || r.top >= assistantRect.bottom);
        if (overlaps && r.top < vh && r.bottom > 0) {
          assistantOverlaps.push({ tag: el.tagName, className: el.className, text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 50), rect: { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) } });
        }
      }
    });

    return {
      label,
      url: window.location.pathname + window.location.search,
      viewport: { vw, vh },
      scrollY,
      docScrollWidth: doc.scrollWidth,
      docClientWidth: doc.clientWidth,
      docScrollHeight: doc.scrollHeight,
      hOverflow,
      headerRect: headerRect ? { top: Math.round(headerRect.top), bottom: Math.round(headerRect.bottom), height: Math.round(headerRect.height) } : null,
      assistantRect: assistantRect ? { top: Math.round(assistantRect.top), left: Math.round(assistantRect.left), right: Math.round(assistantRect.right), bottom: Math.round(assistantRect.bottom) } : null,
      clippedControls,
      assistantOverlaps,
      extras,
    };
  }, { label, extraSelectors });
}

async function setAuthSession(page, role) {
  await page.addInitScript((r) => {
    localStorage.setItem('hp_token', `synthetic-jwt-${r.toLowerCase()}`);
  }, role);
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const report = {
    capturedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    consoleErrors: [],
    pageErrors: [],
    measurements: [],
    interactions: {},
  };

  async function newPage(role, viewport) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const state = createState();
    state.role = role;
    await setAuthSession(page, role);
    await installMockApi(page, state);
    page.on('console', (msg) => {
      if (msg.type() === 'error') report.consoleErrors.push({ role, viewport, text: msg.text() });
    });
    page.on('pageerror', (err) => {
      report.pageErrors.push({ role, viewport, text: err.message });
    });
    return { context, page, state };
  }

  // 1. PATIENT SEARCH (/search) at 1366x768 & 390x844
  for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    const { context, page, state } = await newPage('PATIENT', vp);
    await page.goto(`${BASE_URL}/search`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.fd-card');
    const shotName = `search-patient-results-${vp.width}x${vp.height}.png`;
    await page.screenshot({ path: path.join(SHOTS_DIR, shotName), fullPage: false });
    const m = await inspectLayout(page, `search-results-${vp.width}`, ['#fd-results-title', '.fd-pagination', '.fd-results-toolbar', '.fd-grid']);
    m.doctorApiRequests = state.apiRequests.filter((r) => r.path.startsWith('/doctors'));
    report.measurements.push(m);

    if (vp.width === 1366) {
      // Test filter selection & search interaction
      await page.click('button:has-text("Filters")');
      await page.waitForSelector('[role="dialog"]');
      await page.locator('[role="dialog"] input[type="radio"][value="Pediatrics"]').check();
      await page.click('[role="dialog"] button:has-text("Apply Filters")');
      await page.waitForFunction(() => document.querySelector('#fd-results-title')?.textContent?.includes('2 doctors found'));
      await page.screenshot({ path: path.join(SHOTS_DIR, 'search-patient-filtered-1366x768.png'), fullPage: false });
      report.interactions.searchFiltered = {
        resultHeading: await page.textContent('#fd-results-title'),
        chips: await page.locator('.active-filter-chip').allTextContents(),
        requests: state.apiRequests.filter((r) => r.path.startsWith('/doctors')),
      };

      // Test empty state
      state.searchMode = 'empty';
      await page.click('button:has-text("Clear all")');
      await page.waitForSelector('.fd-empty-state');
      await page.screenshot({ path: path.join(SHOTS_DIR, 'search-patient-empty-1366x768.png'), fullPage: false });
      report.interactions.searchEmpty = await page.textContent('.fd-empty-state h3');

      // Test error state
      state.searchMode = 'error';
      await page.goto(`${BASE_URL}/search`, { waitUntil: 'networkidle' });
      await page.waitForSelector('.fd-error-state');
      report.interactions.searchError = await page.textContent('.fd-error-state');
    }
    await context.close();
  }

  // 2. COMPLETED BOOKING CONFIRMATION (/book/doc-1) at 1366x768 & 390x844
  for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    const { context, page } = await newPage('PATIENT', vp);
    await page.goto(`${BASE_URL}/book/doc-1`, { waitUntil: 'networkidle' });
    await page.waitForSelector('button:has-text("Continue")');
    // Step 1 -> Step 2
    await page.click('button:has-text("Continue")');
    await page.waitForSelector(`.bk-calendar-day.is-available`);
    await page.locator(`.bk-calendar-day.is-available`).first().click();
    await page.waitForSelector('button:has-text("09:00")');
    await page.locator('button:has-text("09:00")').first().click();
    await page.click('button:has-text("Continue")');
    // Step 3: Patient details
    await page.fill('#bk-visit-purpose', 'Routine pediatric checkup');
    await page.check('.bk-confirm-checkbox input[type="checkbox"]');
    await page.click('button:has-text("Continue")');
    // Step 4: Review and confirm
    await page.waitForSelector('button:has-text("Confirm Appointment")');
    // Scroll down slightly before confirming to simulate real user clicking bottom action bar
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.click('button:has-text("Confirm Appointment")');
    await page.waitForSelector('h1:has-text("Appointment confirmed")');
    // Wait a frame for rAF scrollIntoView
    await page.waitForTimeout(150);
    const shotName = `booking-confirmation-${vp.width}x${vp.height}.png`;
    await page.screenshot({ path: path.join(SHOTS_DIR, shotName), fullPage: false });
    const m = await inspectLayout(page, `booking-confirmation-${vp.width}`, [
      '.bk-page-heading h1',
      '.bk-confirmed-banner',
      '.bk-action-bar.is-confirmed',
      '.bk-action-bar.is-confirmed a.button',
      '.bk-action-bar.is-confirmed button',
      '.hp-topbar',
    ]);
    m.activeElementTag = await page.evaluate(() => `${document.activeElement?.tagName}:${document.activeElement?.textContent?.trim().slice(0, 40)}`);
    report.measurements.push(m);
    await context.close();
  }

  // 3. DOCTOR PROFILE: Personal, Practice address (Change, prefill, Cancel, room vs city/clinic street, failed save, successful save), Verification
  for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    const { context, page, state } = await newPage('DOCTOR', vp);

    // 3a. Personal
    await page.goto(`${BASE_URL}/profile`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#pp-info-heading');
    await page.screenshot({ path: path.join(SHOTS_DIR, `doctor-profile-personal-${vp.width}x${vp.height}.png`), fullPage: false });
    report.measurements.push(await inspectLayout(page, `doctor-personal-${vp.width}`, ['.pp-tabs', '.pp-summary', '#pp-info-heading', '.pp-edit-button']));

    // 3b. Practice address view
    await page.goto(`${BASE_URL}/profile?tab=practice`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#pp-practice-heading');
    await page.screenshot({ path: path.join(SHOTS_DIR, `doctor-profile-practice-view-${vp.width}x${vp.height}.png`), fullPage: false });
    report.measurements.push(await inspectLayout(page, `doctor-practice-view-${vp.width}`, ['.pp-current-address', '.pp-save']));

    // 3c. Practice address edit mode
    await page.click('button:has-text("Change address")');
    await page.waitForSelector('#ob-address-editor-heading');
    await page.screenshot({ path: path.join(SHOTS_DIR, `doctor-profile-practice-edit-${vp.width}x${vp.height}.png`), fullPage: false });
    const editM = await inspectLayout(page, `doctor-practice-edit-${vp.width}`, ['#ob-address-editor-heading', '.pp-saved-address-reference', '.pp-address-editor-actions']);

    if (vp.width === 1366) {
      // Check prefill values
      const prefill = await page.evaluate(() => {
        const inputs = Array.from(document.querySelectorAll('.ob-location-hierarchy input'));
        return inputs.map((i) => ({ id: i.id, value: i.value, placeholder: i.placeholder }));
      });
      const focusAfterOpen = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);

      // Cancel restores view & focus
      await page.click('.pp-address-editor-actions button:has-text("Cancel")');
      await page.waitForSelector('.pp-current-address');
      const focusAfterCancel = await page.evaluate(() => document.activeElement?.textContent?.trim());

      // Reopen and test Room/Floor change within same city/clinic -> street preserved!
      await page.click('button:has-text("Change address")');
      await page.waitForSelector('#ob-address-editor-heading');
      // Open Floor SearchableSelect (3rd combobox inside .ob-location-hierarchy)
      const combos = page.locator('.ob-location-hierarchy input[role="combobox"]');
      await combos.nth(2).click();
      await page.locator('[role="option"]:has-text("Floor 3")').click();
      await combos.nth(3).click();
      await page.locator('[role="option"]:has-text("Room 301")').click();
      const streetAfterFloorRoomChange = await page.locator('.pp-existing-address-field input').inputValue();

      // Now change Clinic within Almaty -> street cleared + status message!
      await combos.nth(1).click();
      await page.locator('[role="option"]:has-text("Dostyk Medical Hub")').click();
      const streetAfterClinicChange = await page.locator('.pp-existing-address-field input').inputValue();
      const streetClearedNotice = await page.locator('.ob-location-hierarchy .pp-address-help[role="status"]').textContent();

      // Also test City change -> street cleared
      await combos.nth(0).click();
      await page.locator('[role="option"]:has-text("Astana")').click();
      await combos.nth(1).click();
      await page.locator('[role="option"]:has-text("Left Bank Clinic")').click();
      await combos.nth(2).click();
      await page.locator('[role="option"]:has-text("Floor 1")').click();
      await combos.nth(3).click();
      await page.locator('[role="option"]:has-text("Room 101")').click();
      await page.fill('.pp-existing-address-field input', 'Turan Ave 18');

      // Failed save: scroll to bottom where Save button is, trigger failure
      state.failNextLocationSave = true;
      await page.locator('.pp-address-editor-actions button[type="submit"]').scrollIntoViewIfNeeded();
      await page.click('.pp-address-editor-actions button[type="submit"]');
      await page.waitForSelector('.pp-address-editor [role="alert"], .pp-address-editor .action-feedback');
      await page.waitForTimeout(100);
      await page.screenshot({ path: path.join(SHOTS_DIR, 'doctor-profile-practice-error-1366x768.png'), fullPage: false });
      const errorFeedbackM = await inspectLayout(page, 'doctor-practice-failed-save-1366', ['.pp-address-editor form [role="alert"], .pp-address-editor form .action-feedback', '.pp-address-editor-actions']);
      report.measurements.push(errorFeedbackM);

      // Successful save
      await page.click('.pp-address-editor-actions button[type="submit"]');
      await page.waitForSelector('.pp-current-address');
      await page.waitForTimeout(100);
      await page.screenshot({ path: path.join(SHOTS_DIR, 'doctor-profile-practice-saved-1366x768.png'), fullPage: false });
      const savedSummaryText = await page.locator('.pp-doctor-details').textContent();
      const savedCardText = await page.locator('.pp-current-address').textContent();

      report.interactions.practiceAddress = {
        prefill,
        focusAfterOpen,
        focusAfterCancel,
        streetAfterFloorRoomChange,
        streetAfterClinicChange,
        streetClearedNotice,
        savedSummaryText,
        savedCardText,
      };
    }
    report.measurements.push(editM);

    // 3d. Verification tab (APPROVED)
    await page.goto(`${BASE_URL}/profile?tab=verification`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#pp-verification-heading');
    await page.screenshot({ path: path.join(SHOTS_DIR, `doctor-profile-verification-${vp.width}x${vp.height}.png`), fullPage: false });
    report.measurements.push(await inspectLayout(page, `doctor-verification-approved-${vp.width}`, ['#pp-verification-heading', '.pp-verification-status', '.pp-verification-details']));

    if (vp.width === 1366) {
      // Also capture REJECTED state
      state.doctorVerificationStatus = 'REJECTED';
      await page.click('button:has-text("Refresh status")');
      await page.waitForSelector('.ob-feedback');
      await page.screenshot({ path: path.join(SHOTS_DIR, 'doctor-profile-verification-rejected-1366x768.png'), fullPage: false });
      report.interactions.verificationRejected = await page.locator('.ob-feedback').textContent();
    }
    await context.close();
  }

  // 4. MANAGER APPOINTMENTS (/manager/appointments) at 1366x768 & 390x844
  for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    const { context, page, state } = await newPage('MANAGER', vp);
    await page.goto(`${BASE_URL}/manager/appointments`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.admin-table tbody tr');
    await page.screenshot({ path: path.join(SHOTS_DIR, `manager-appointments-${vp.width}x${vp.height}.png`), fullPage: false });
    const m = await inspectLayout(page, `manager-appointments-${vp.width}`, ['.ad-appts-toolbar', '.table-wrap', '.admin-table', '.hp-pagination', '.ad-appts-count']);
    report.measurements.push(m);

    if (vp.width === 1366) {
      // Exercise SearchableSelect Doctor filter via keyboard + typing
      const doctorCombo = page.locator('.ad-appts-doctor input[role="combobox"]');
      await doctorCombo.click();
      await doctorCombo.fill('Amina');
      await page.waitForSelector('.ad-appts-doctor [role="option"]');
      await doctorCombo.press('ArrowDown');
      await doctorCombo.press('Enter');
      await page.waitForFunction(() => document.querySelector('.ad-appts-count')?.textContent?.includes('3 of 3'));
      await page.screenshot({ path: path.join(SHOTS_DIR, 'manager-appointments-doctor-filter-1366x768.png'), fullPage: false });
      report.interactions.managerDoctorFilter = {
        countText: await page.textContent('.ad-appts-count'),
        rowsCount: await page.locator('.admin-table tbody tr').count(),
        requests: state.apiRequests.filter((r) => r.path.startsWith('/manager/appointments')),
      };
    }
    await context.close();
  }

  // 5. FRONT DESK SPECIALTY SEARCH (/front-desk) at 1366x768 & 390x844
  for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    const { context, page } = await newPage('FRONT_DESK', vp);
    await page.goto(`${BASE_URL}/front-desk`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.front-desk-appointment');
    await page.screenshot({ path: path.join(SHOTS_DIR, `front-desk-specialty-${vp.width}x${vp.height}.png`), fullPage: false });
    report.measurements.push(await inspectLayout(page, `front-desk-${vp.width}`, ['.fdk-toolbar', '.fdk-specialty', '.front-desk-list']));

    if (vp.width === 1366) {
      // Open SearchableSelect Specialty filter, search 'Ped', keyboard select
      const specCombo = page.locator('.fdk-specialty input[role="combobox"]');
      await specCombo.click();
      await specCombo.fill('Ped');
      await page.waitForSelector('.fdk-specialty [role="option"]');
      await page.screenshot({ path: path.join(SHOTS_DIR, 'front-desk-specialty-open-1366x768.png'), fullPage: false });
      await specCombo.press('ArrowDown');
      await specCombo.press('Enter');
      await page.waitForFunction(() => document.querySelectorAll('.front-desk-appointment').length === 2);
      await page.screenshot({ path: path.join(SHOTS_DIR, 'front-desk-specialty-filtered-1366x768.png'), fullPage: false });
      report.interactions.frontDeskSpecialtyFilter = {
        selectedLabel: await specCombo.inputValue(),
        visibleAppointments: await page.locator('.front-desk-appointment').count(),
        statusCounts: await page.locator('.fdk-status-filter button').allTextContents(),
      };
    }
    await context.close();
  }

  fs.writeFileSync(path.join(OUT_DIR, 'measurements.json'), JSON.stringify(report, null, 2));
  await browser.close();
  console.log('DONE. Measurements saved to measurements.json');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
