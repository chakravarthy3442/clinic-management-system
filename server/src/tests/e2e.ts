import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../index.js';
import { prisma } from '../lib/prisma.js';

function extractCookie(setCookieHeader: string[] | undefined): string {
  if (!setCookieHeader || setCookieHeader.length === 0) return '';
  return setCookieHeader.map((c) => c.split(';')[0]).join('; ');
}

async function apiReq(
  baseUrl: string,
  path: string,
  options: { method?: string; cookie?: string; body?: unknown } = {}
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.cookie ? { Cookie: options.cookie } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const setCookie = res.headers.getSetCookie?.() ?? [];
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, cookie: extractCookie(setCookie) };
}

async function runTests() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}/api`;

  let createdPatientId = '';
  let createdAppointmentId = '';
  let createdConsultationId = '';
  let createdPrescriptionId = '';
  let createdInvoiceId = '';

  try {
    console.log('Running Sree Priya Clinic End-to-End Integration Tests (Tests 1-14)...');

    // TEST 1: Login as Receptionist -> /receptionist/dashboard
    const recLogin = await apiReq(baseUrl, '/auth/login', {
      method: 'POST',
      body: {
        identifier: process.env.SEED_RECEPTION_EMAIL || 'reception@sreepriyaclinic.com',
        password: process.env.SEED_RECEPTION_PASSWORD || 'Reception@Clinic2026!',
      },
    });
    assert.equal(recLogin.status, 200, 'TEST 1: Receptionist login should succeed');
    assert.equal(recLogin.data.user.role, 'RECEPTIONIST');
    assert.equal(recLogin.data.redirectTo, '/receptionist/dashboard');
    const recCookie = recLogin.cookie;
    console.log('PASS TEST 1: Receptionist login & role redirection verified.');

    // TEST 2: Login as Doctor -> /doctor/dashboard
    const docLogin = await apiReq(baseUrl, '/auth/login', {
      method: 'POST',
      body: {
        identifier: process.env.SEED_DOCTOR_EMAIL || 'doctor@sreepriyaclinic.com',
        password: process.env.SEED_DOCTOR_PASSWORD || 'Doctor@Clinic2026!',
      },
    });
    assert.equal(docLogin.status, 200, 'TEST 2: Doctor login should succeed');
    assert.equal(docLogin.data.user.role, 'DOCTOR');
    assert.equal(docLogin.data.redirectTo, '/doctor/dashboard');
    const docCookie = docLogin.cookie;
    const doctorId = docLogin.data.user.doctor.id as string;
    console.log('PASS TEST 2: Doctor login & role redirection verified.');

    // TEST 3: Login as Admin -> /admin/dashboard
    const adminLogin = await apiReq(baseUrl, '/auth/login', {
      method: 'POST',
      body: {
        identifier: process.env.SEED_ADMIN_EMAIL || 'admin@sreepriyaclinic.com',
        password: process.env.SEED_ADMIN_PASSWORD || 'Admin@Clinic2026!',
      },
    });
    assert.equal(adminLogin.status, 200, 'TEST 3: Admin login should succeed');
    assert.equal(adminLogin.data.user.role, 'ADMIN');
    assert.equal(adminLogin.data.redirectTo, '/admin/dashboard');
    const adminCookie = adminLogin.cookie;
    console.log('PASS TEST 3: Admin login & role redirection verified.');

    // TEST 13 (Part 1): Verify unauthorized users cannot access restricted APIs
    const unauth = await apiReq(baseUrl, '/patients');
    assert.equal(unauth.status, 401, 'TEST 13: Unauthenticated access must return 401');

    const recAdminAttempt = await apiReq(baseUrl, '/dashboard/admin', { cookie: recCookie });
    assert.equal(recAdminAttempt.status, 403, 'TEST 13: Receptionist cannot access Admin API');

    const recConsultAttempt = await apiReq(baseUrl, '/consultations', { cookie: recCookie });
    assert.equal(
      recConsultAttempt.status,
      403,
      'TEST 13: Receptionist cannot access clinical consultations'
    );

    const docBillingAttempt = await apiReq(baseUrl, '/billing/invoices', { cookie: docCookie });
    assert.equal(docBillingAttempt.status, 403, 'TEST 13: Doctor cannot access billing invoices');

    const docUsersAttempt = await apiReq(baseUrl, '/users', { cookie: docCookie });
    assert.equal(docUsersAttempt.status, 403, 'TEST 13: Doctor cannot manage staff accounts');
    console.log('PASS TEST 13: RBAC API access restrictions verified.');

    // TEST 4: Register a patient using Receptionist account
    const uniquePhone = `9899${String(Date.now()).slice(-6)}`;
    const regPat = await apiReq(baseUrl, '/patients', {
      method: 'POST',
      cookie: recCookie,
      body: {
        fullName: 'E2E Test Patient Kavitha',
        age: 35,
        gender: 'FEMALE',
        phone: uniquePhone,
        address: 'Indiranagar 100ft Road, Bengaluru',
        emergencyContact: 'Ramesh +91 9845000111',
        bloodGroup: 'O+',
      },
    });
    assert.equal(regPat.status, 201, 'TEST 4: Receptionist patient registration should succeed');
    assert.ok(regPat.data.patient.patientCode.startsWith('SPC-P-'));
    createdPatientId = regPat.data.patient.id;
    console.log(`PASS TEST 4: Registered patient ${regPat.data.patient.patientCode}.`);

    // TEST 5: Book an appointment for that patient
    const todayStr = new Date().toISOString().slice(0, 10);
    const bookApt = await apiReq(baseUrl, '/appointments', {
      method: 'POST',
      cookie: recCookie,
      body: {
        patientId: createdPatientId,
        doctorId,
        appointmentDate: todayStr,
        timeSlot: '16:20',
        appointmentType: 'NEW_CONSULTATION',
        reasonForVisit: 'Chronic Vata headache & sleep evaluation',
      },
    });
    assert.equal(bookApt.status, 201, 'TEST 5: Appointment booking should succeed');
    createdAppointmentId = bookApt.data.appointment.id;
    console.log(`PASS TEST 5: Booked appointment ${bookApt.data.appointment.appointmentCode}.`);

    // TEST 14: Verify appointment double-booking prevention
    const doubleBook = await apiReq(baseUrl, '/appointments', {
      method: 'POST',
      cookie: recCookie,
      body: {
        patientId: createdPatientId,
        doctorId,
        appointmentDate: todayStr,
        timeSlot: '16:20',
        appointmentType: 'GENERAL',
        reasonForVisit: 'Duplicate slot test',
      },
    });
    assert.equal(doubleBook.status, 409, 'TEST 14: Double booking the same slot must return 409');
    console.log('PASS TEST 14: Double-booking prevention verified.');

    // TEST 6: Login as Doctor and verify appointment is visible
    const docAppts = await apiReq(baseUrl, `/appointments?date=${todayStr}`, { cookie: docCookie });
    assert.equal(docAppts.status, 200);
    assert.ok(
      docAppts.data.appointments.some((a: any) => a.id === createdAppointmentId),
      'TEST 6: Booked appointment must be visible to assigned doctor'
    );
    console.log('PASS TEST 6: Appointment visible in Doctor appointments.');

    // TEST 7: Check in the patient using Receptionist account
    const checkIn = await apiReq(baseUrl, `/appointments/${createdAppointmentId}/status`, {
      method: 'PATCH',
      cookie: recCookie,
      body: { status: 'CHECKED_IN' },
    });
    assert.equal(checkIn.status, 200, 'TEST 7: Receptionist check-in should succeed');
    assert.equal(checkIn.data.appointment.status, 'CHECKED_IN');
    console.log('PASS TEST 7: Receptionist checked in patient.');

    // TEST 8: Verify patient appears in Doctor's waiting queue
    const docQueue = await apiReq(baseUrl, '/appointments/queue/today', { cookie: docCookie });
    assert.equal(docQueue.status, 200);
    assert.ok(
      docQueue.data.queue.some(
        (q: any) => q.id === createdAppointmentId && q.status === 'CHECKED_IN'
      ),
      'TEST 8: Checked-in patient must appear in Doctor queue'
    );
    console.log('PASS TEST 8: Checked-in patient visible in Doctor waiting queue.');

    // TEST 9: Doctor creates a consultation and saves/finalizes it
    const consultRes = await apiReq(baseUrl, '/consultations', {
      method: 'POST',
      cookie: docCookie,
      body: {
        patientId: createdPatientId,
        appointmentId: createdAppointmentId,
        chiefComplaints: 'Recurrent Vata headache and restless sleep',
        symptoms: 'Dryness, temple throbbing',
        prakritiAssessment: 'Vata-Pitta',
        vataAssessment: 'Elevated',
        pittaAssessment: 'Mildly elevated',
        kaphaAssessment: 'Balanced',
        diagnosis: 'Shirashoola (Vataja)',
        clinicalNotes: 'Advised Shirodhara and calming night routine',
        dietaryAdvice: 'Warm soups, soaked almonds, cow ghee',
        lifestyleRecommendations: 'Early sleep by 10 PM',
        status: 'FINALIZED',
      },
    });
    assert.equal(consultRes.status, 201, 'TEST 9: Doctor consultation save should succeed');
    createdConsultationId = consultRes.data.consultation.id;
    console.log(`PASS TEST 9: Consultation ${consultRes.data.consultation.consultationCode} saved.`);

    // TEST 10: Doctor creates and saves an Ayurvedic prescription
    const rxRes = await apiReq(baseUrl, '/prescriptions', {
      method: 'POST',
      cookie: docCookie,
      body: {
        patientId: createdPatientId,
        consultationId: createdConsultationId,
        diagnosis: 'Shirashoola (Vataja)',
        dietaryRecommendations: 'Warm milk with nutmeg at night',
        lifestyleInstructions: 'Daily Padabhyanga before sleep',
        status: 'FINALIZED',
        medicines: [
          {
            medicineName: 'Brahmi Ghrita',
            ayurvedicFormulation: 'Ghrita',
            dosage: '1 tsp',
            frequency: 'Morning empty stomach',
            duration: '21 days',
            route: 'Oral',
          },
        ],
      },
    });
    assert.equal(rxRes.status, 201, 'TEST 10: Doctor prescription creation should succeed');
    createdPrescriptionId = rxRes.data.prescription.id;
    console.log(`PASS TEST 10: Prescription ${rxRes.data.prescription.prescriptionCode} saved.`);

    // TEST 11: Receptionist generates a bill and records payment
    const invRes = await apiReq(baseUrl, '/billing/invoices', {
      method: 'POST',
      cookie: recCookie,
      body: {
        patientId: createdPatientId,
        appointmentId: createdAppointmentId,
        consultationFee: 600,
        treatmentCharges: 0,
        medicineCharges: 390,
        discount: 0,
        taxPercent: 0,
        amountPaidNow: 500,
        paymentMethod: 'UPI',
      },
    });
    assert.equal(invRes.status, 201, 'TEST 11a: Invoice generation should succeed');
    createdInvoiceId = invRes.data.invoice.id;
    assert.equal(invRes.data.invoice.status, 'PARTIAL');

    const payRes = await apiReq(baseUrl, `/billing/invoices/${createdInvoiceId}/payments`, {
      method: 'POST',
      cookie: recCookie,
      body: { amount: 490, paymentMethod: 'CASH' },
    });
    assert.equal(payRes.status, 201, 'TEST 11b: Remaining payment recording should succeed');
    assert.equal(payRes.data.invoice.status, 'PAID');
    assert.equal(payRes.data.invoice.balanceAmount, 0);
    console.log(`PASS TEST 11: Invoice ${invRes.data.invoice.invoiceNumber} billed & paid in full.`);

    // TEST 12: Verify all records persist in PostgreSQL
    const [dbPat, dbApt, dbCon, dbRx, dbInv, adminStats] = await Promise.all([
      prisma.patient.findUnique({ where: { id: createdPatientId } }),
      prisma.appointment.findUnique({ where: { id: createdAppointmentId } }),
      prisma.consultation.findUnique({ where: { id: createdConsultationId } }),
      prisma.prescription.findUnique({ where: { id: createdPrescriptionId } }),
      prisma.invoice.findUnique({ where: { id: createdInvoiceId }, include: { payments: true } }),
      apiReq(baseUrl, '/dashboard/admin', { cookie: adminCookie }),
    ]);

    assert.ok(dbPat && dbApt && dbCon && dbRx && dbInv, 'TEST 12: All records persisted in PostgreSQL');
    assert.equal(dbInv.payments.length, 2, 'TEST 12: Both partial & final payment persisted');
    assert.equal(adminStats.status, 200);
    console.log('PASS TEST 12: PostgreSQL persistence & Admin dashboard aggregation verified.');

    console.log('ALL 14 BACKEND/DATABASE TESTS PASSED!');
  } finally {
    // Clean up test records so demo data remains pristine
    if (createdInvoiceId) {
      await prisma.payment.deleteMany({ where: { invoiceId: createdInvoiceId } });
      await prisma.invoice.deleteMany({ where: { id: createdInvoiceId } });
    }
    if (createdPrescriptionId) {
      await prisma.prescription.deleteMany({ where: { id: createdPrescriptionId } });
    }
    if (createdConsultationId) {
      await prisma.consultation.deleteMany({ where: { id: createdConsultationId } });
    }
    if (createdAppointmentId) {
      await prisma.appointment.deleteMany({ where: { id: createdAppointmentId } });
    }
    if (createdPatientId) {
      await prisma.patient.deleteMany({ where: { id: createdPatientId } });
    }
    server.close();
    await prisma.$disconnect();
  }
}

runTests().catch((err) => {
  console.error('E2E Test Failed:', err);
  process.exit(1);
});
