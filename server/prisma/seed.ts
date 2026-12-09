import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient, type RoleName } from '@prisma/client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

export async function seedDatabase() {
  console.log('Seeding Sree Priya Clinic database...');

  // 1. Clinic Settings
  await prisma.clinicSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      clinicName: 'SREE PRIYA CLINIC',
      tagline: 'Traditional Ayurveda, Holistic Healing.',
      address: '108 Dhanvantari Road, Indiranagar, Bengaluru, Karnataka 560038',
      phone: '+91 80 4123 7890',
      email: 'care@sreepriyaclinic.com',
      website: 'https://sreepriyaclinic.com',
      currencyCode: 'INR',
      currencySymbol: '₹',
      invoicePrefix: 'SPC-INV',
      taxRatePercent: 0,
    },
  });

  // 2. Roles
  const roleDefs: Array<{ name: RoleName; displayName: string; description: string; permissions: string[] }> = [
    {
      name: 'ADMIN',
      displayName: 'Clinic Administrator',
      description: 'Full administrative control over clinic operations, staff, settings, and reports.',
      permissions: ['ALL'],
    },
    {
      name: 'RECEPTIONIST',
      displayName: 'Front Desk Receptionist',
      description: 'Patient registration, appointment booking, queue check-in, and billing.',
      permissions: ['PATIENTS_RW', 'APPOINTMENTS_RW', 'QUEUE_RW', 'BILLING_RW', 'TREATMENTS_BOOK'],
    },
    {
      name: 'DOCTOR',
      displayName: 'Ayurvedic Physician',
      description: 'Consultations, clinical notes, Ayurvedic prescriptions, treatment plans, and follow-ups.',
      permissions: ['PATIENTS_CLINICAL', 'CONSULTATIONS_RW', 'PRESCRIPTIONS_RW', 'TREATMENTS_PLAN'],
    },
    {
      name: 'PHARMACIST',
      displayName: 'Ayurvedic Pharmacist',
      description: 'Medicine inventory, stock batches, and dispensing.',
      permissions: ['INVENTORY_RW'],
    },
    {
      name: 'THERAPIST',
      displayName: 'Panchakarma Therapist',
      description: 'Therapy session execution and outcome updates.',
      permissions: ['TREATMENT_SESSIONS_RW'],
    },
  ];

  const roles: Record<string, string> = {};
  for (const rd of roleDefs) {
    const r = await prisma.role.upsert({
      where: { name: rd.name },
      update: { displayName: rd.displayName, description: rd.description, permissions: rd.permissions },
      create: rd,
    });
    roles[rd.name] = r.id;
  }

  const adminPass = process.env.SEED_ADMIN_PASSWORD || 'Admin@Clinic2026!';
  const receptionPass = process.env.SEED_RECEPTION_PASSWORD || 'Reception@Clinic2026!';
  const doctorPass = process.env.SEED_DOCTOR_PASSWORD || 'Doctor@Clinic2026!';
  const staffPass = process.env.SEED_DEFAULT_STAFF_PASSWORD || 'Staff@Clinic2026!';

  const [adminHash, receptionHash, doctorHash, staffHash] = await Promise.all([
    bcrypt.hash(adminPass, 10),
    bcrypt.hash(receptionPass, 10),
    bcrypt.hash(doctorPass, 10),
    bcrypt.hash(staffPass, 10),
  ]);

  // 3. Users (Admin, 2 Receptionists, 2 Doctors, 1 Therapist, 1 Pharmacist)
  const adminUser = await prisma.user.upsert({
    where: { email: process.env.SEED_ADMIN_EMAIL || 'admin@sreepriyaclinic.com' },
    update: {},
    create: {
      username: 'admin',
      email: process.env.SEED_ADMIN_EMAIL || 'admin@sreepriyaclinic.com',
      passwordHash: adminHash,
      fullName: 'Sree Priya Admin',
      phone: '+91 98450 11001',
      roleId: roles.ADMIN,
      isDemo: true,
      staffProfile: {
        create: {
          staffCode: 'SPC-STF-001',
          department: 'Administration',
          designation: 'Clinic Director',
          qualification: 'MHA',
          experienceYears: 10,
          phone: '+91 98450 11001',
          isDemo: true,
        },
      },
    },
  });

  const reception1 = await prisma.user.upsert({
    where: { email: process.env.SEED_RECEPTION_EMAIL || 'reception@sreepriyaclinic.com' },
    update: {},
    create: {
      username: 'reception1',
      email: process.env.SEED_RECEPTION_EMAIL || 'reception@sreepriyaclinic.com',
      passwordHash: receptionHash,
      fullName: 'Ananya Krishnan',
      phone: '+91 98450 22001',
      roleId: roles.RECEPTIONIST,
      isDemo: true,
      staffProfile: {
        create: {
          staffCode: 'SPC-STF-002',
          department: 'Front Desk',
          designation: 'Senior Receptionist',
          qualification: 'B.Com',
          experienceYears: 5,
          phone: '+91 98450 22001',
          isDemo: true,
        },
      },
    },
  });

  await prisma.user.upsert({
    where: { email: 'reception2@sreepriyaclinic.com' },
    update: {},
    create: {
      username: 'reception2',
      email: 'reception2@sreepriyaclinic.com',
      passwordHash: receptionHash,
      fullName: 'Deepak Menon',
      phone: '+91 98450 22002',
      roleId: roles.RECEPTIONIST,
      isDemo: true,
      staffProfile: {
        create: {
          staffCode: 'SPC-STF-003',
          department: 'Front Desk',
          designation: 'Receptionist & Billing Executive',
          qualification: 'BBA',
          experienceYears: 3,
          phone: '+91 98450 22002',
          isDemo: true,
        },
      },
    },
  });

  const doc1User = await prisma.user.upsert({
    where: { email: process.env.SEED_DOCTOR_EMAIL || 'doctor@sreepriyaclinic.com' },
    update: {},
    create: {
      username: 'drpriya',
      email: process.env.SEED_DOCTOR_EMAIL || 'doctor@sreepriyaclinic.com',
      passwordHash: doctorHash,
      fullName: 'Dr. Priya Nair',
      phone: '+91 98450 33001',
      roleId: roles.DOCTOR,
      isDemo: true,
      staffProfile: {
        create: {
          staffCode: 'SPC-STF-004',
          department: 'Kayachikitsa',
          designation: 'Chief Ayurvedic Physician',
          qualification: 'BAMS, MD (Ayurveda)',
          experienceYears: 12,
          phone: '+91 98450 33001',
          isDemo: true,
        },
      },
    },
  });

  const doc2User = await prisma.user.upsert({
    where: { email: 'doctor2@sreepriyaclinic.com' },
    update: {},
    create: {
      username: 'drkarthik',
      email: 'doctor2@sreepriyaclinic.com',
      passwordHash: doctorHash,
      fullName: 'Dr. Karthik Sharma',
      phone: '+91 98450 33002',
      roleId: roles.DOCTOR,
      isDemo: true,
      staffProfile: {
        create: {
          staffCode: 'SPC-STF-005',
          department: 'Panchakarma',
          designation: 'Senior Panchakarma Specialist',
          qualification: 'BAMS, PG Dip Panchakarma',
          experienceYears: 9,
          phone: '+91 98450 33002',
          isDemo: true,
        },
      },
    },
  });

  const therapistUser = await prisma.user.upsert({
    where: { email: 'therapist@sreepriyaclinic.com' },
    update: {},
    create: {
      username: 'therapist1',
      email: 'therapist@sreepriyaclinic.com',
      passwordHash: staffHash,
      fullName: 'Lakshmi Devi',
      phone: '+91 98450 44001',
      roleId: roles.THERAPIST,
      isDemo: true,
      staffProfile: {
        create: {
          staffCode: 'SPC-STF-006',
          department: 'Panchakarma Therapy',
          designation: 'Senior Ayurveda Therapist',
          experienceYears: 7,
          phone: '+91 98450 44001',
          isDemo: true,
        },
      },
    },
  });

  await prisma.user.upsert({
    where: { email: 'pharmacist@sreepriyaclinic.com' },
    update: {},
    create: {
      username: 'pharmacist1',
      email: 'pharmacist@sreepriyaclinic.com',
      passwordHash: staffHash,
      fullName: 'Raghavendra Rao',
      phone: '+91 98450 55001',
      roleId: roles.PHARMACIST,
      isDemo: true,
      staffProfile: {
        create: {
          staffCode: 'SPC-STF-007',
          department: 'Ayurvedic Pharmacy',
          designation: 'Chief Pharmacist',
          experienceYears: 6,
          phone: '+91 98450 55001',
          isDemo: true,
        },
      },
    },
  });

  const doctor1 = await prisma.doctor.upsert({
    where: { userId: doc1User.id },
    update: {},
    create: {
      doctorCode: 'SPC-D-001',
      userId: doc1User.id,
      fullName: 'Dr. Priya Nair',
      qualification: 'BAMS, MD (Ayurveda)',
      specialization: 'Kayachikitsa & Chronic Lifestyle Disorders',
      experienceYears: 12,
      registrationNumber: 'KA-AYU-14820',
      phone: '+91 98450 33001',
      email: doc1User.email,
      address: 'Indiranagar, Bengaluru',
      consultationFee: 600,
      workingDays: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
      workingHoursStart: '09:00',
      workingHoursEnd: '18:00',
      breakStart: '13:00',
      breakEnd: '14:00',
      appointmentDuration: 20,
      isDemo: true,
    },
  });

  const doctor2 = await prisma.doctor.upsert({
    where: { userId: doc2User.id },
    update: {},
    create: {
      doctorCode: 'SPC-D-002',
      userId: doc2User.id,
      fullName: 'Dr. Karthik Sharma',
      qualification: 'BAMS, MS (Ayurveda)',
      specialization: 'Panchakarma & Joint Care',
      experienceYears: 9,
      registrationNumber: 'KA-AYU-19344',
      phone: '+91 98450 33002',
      email: doc2User.email,
      address: 'Koramangala, Bengaluru',
      consultationFee: 500,
      workingDays: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
      workingHoursStart: '09:30',
      workingHoursEnd: '17:30',
      breakStart: '13:00',
      breakEnd: '14:00',
      appointmentDuration: 30,
      isDemo: true,
    },
  });

  // 4. Suppliers & 5 Ayurvedic Medicines
  const supplier1 = await prisma.supplier.upsert({
    where: { supplierCode: 'SPC-SUP-001' },
    update: {},
    create: {
      supplierCode: 'SPC-SUP-001',
      name: 'Kottakkal Arya Vaidya Sala Distributors',
      contactPerson: 'Suresh Warrier',
      phone: '+91 94470 88100',
      email: 'orders@kottakkaldist.in',
      address: 'Malappuram / Bengaluru Depot',
      gstNumber: '29AABCK1234F1Z5',
      isDemo: true,
    },
  });

  const supplier2 = await prisma.supplier.upsert({
    where: { supplierCode: 'SPC-SUP-002' },
    update: {},
    create: {
      supplierCode: 'SPC-SUP-002',
      name: 'SDM Ayurveda Pharmacy Supply',
      contactPerson: 'Mohan Hegde',
      phone: '+91 94481 77200',
      email: 'supply@sdmayurveda.in',
      address: 'Udupi, Karnataka',
      gstNumber: '29AADCS9876K1Z1',
      isDemo: true,
    },
  });

  const medicineSeeds = [
    {
      code: 'SPC-MED-001',
      name: 'Ashwagandha Churna (100g)',
      cat: 'Churna',
      mfg: 'Kottakkal AVS',
      unit: 'Jar',
      reorder: 10,
      batch: 'ASH-26A',
      buy: 160,
      sell: 240,
      qty: 45,
      expiryDays: 360,
      sup: supplier1.id,
    },
    {
      code: 'SPC-MED-002',
      name: 'Dhanwantharam Tailam (200ml)',
      cat: 'Tailam',
      mfg: 'Kottakkal AVS',
      unit: 'Bottle',
      reorder: 8,
      batch: 'DHN-26B',
      buy: 220,
      sell: 340,
      qty: 30,
      expiryDays: 290,
      sup: supplier1.id,
    },
    {
      code: 'SPC-MED-003',
      name: 'Dashamoolarishtam (450ml)',
      cat: 'Arishta',
      mfg: 'SDM Ayurveda',
      unit: 'Bottle',
      reorder: 12,
      batch: 'DAS-26C',
      buy: 185,
      sell: 280,
      qty: 9, // low stock alert demo
      expiryDays: 420,
      sup: supplier2.id,
    },
    {
      code: 'SPC-MED-004',
      name: 'Triphala Guggulu Vati (60 Tabs)',
      cat: 'Vati',
      mfg: 'SDM Ayurveda',
      unit: 'Bottle',
      reorder: 10,
      batch: 'TRI-26D',
      buy: 110,
      sell: 180,
      qty: 52,
      expiryDays: 45, // expiring soon alert demo
      sup: supplier2.id,
    },
    {
      code: 'SPC-MED-005',
      name: 'Brahmi Ghrita (150g)',
      cat: 'Ghrita',
      mfg: 'Kottakkal AVS',
      unit: 'Jar',
      reorder: 6,
      batch: 'BRH-26E',
      buy: 260,
      sell: 390,
      qty: 22,
      expiryDays: 310,
      sup: supplier1.id,
    },
  ];

  const medicines: Array<{ id: string; name: string; price: number }> = [];
  for (const ms of medicineSeeds) {
    const med = await prisma.medicine.upsert({
      where: { medicineCode: ms.code },
      update: {},
      create: {
        medicineCode: ms.code,
        name: ms.name,
        ayurvedicCategory: ms.cat,
        manufacturer: ms.mfg,
        unit: ms.unit,
        reorderLevel: ms.reorder,
        isDemo: true,
      },
    });
    const expDate = new Date(Date.now() + ms.expiryDays * 24 * 60 * 60 * 1000);
    await prisma.medicineBatch.upsert({
      where: { medicineId_batchNumber: { medicineId: med.id, batchNumber: ms.batch } },
      update: {},
      create: {
        medicineId: med.id,
        supplierId: ms.sup,
        batchNumber: ms.batch,
        purchasePrice: ms.buy,
        sellingPrice: ms.sell,
        initialQuantity: ms.qty,
        availableQuantity: ms.qty,
        expiryDate: expDate,
      },
    });
    medicines.push({ id: med.id, name: med.name, price: ms.sell });
  }

  // 5. Treatment Catalog
  const treatmentSeeds = [
    { code: 'SPC-TRT-001', name: 'Abhyanga (Full Body Herbal Oil Massage)', cat: 'Abhyanga', desc: 'Synchronized warm medicated oil massage to balance Vata and nourish tissues.', dur: 60, price: 1500 },
    { code: 'SPC-TRT-002', name: 'Shirodhara (Medicated Oil Stream)', cat: 'Shirodhara', desc: 'Continuous warm herbal oil flow over the forehead for deep nervous system relaxation.', dur: 45, price: 2200 },
    { code: 'SPC-TRT-003', name: 'Swedana (Herbal Steam Therapy)', cat: 'Swedana', desc: 'Dashamoola steam chamber therapy to open channels and relieve stiffness.', dur: 30, price: 850 },
    { code: 'SPC-TRT-004', name: 'Matra Basti (Nourishing Oil Enema)', cat: 'Basti', desc: 'Specialized Vata-pacifying Panchakarma therapy for lumbar and digestive wellness.', dur: 45, price: 1800 },
    { code: 'SPC-TRT-005', name: 'Nasya Karma (Nasal Detox Therapy)', cat: 'Nasya', desc: 'Herbal nasal instillation for sinus clarity, migraine relief, and sensory balance.', dur: 30, price: 950 },
    { code: 'SPC-TRT-006', name: '7-Day Holistic Panchakarma Detox Package', cat: 'Panchakarma', desc: 'Complete Abhyanga, Swedana, and tailored detoxification protocol.', dur: 90, price: 12500 },
  ];

  const treatments = [];
  for (const ts of treatmentSeeds) {
    const tr = await prisma.treatment.upsert({
      where: { treatmentCode: ts.code },
      update: {},
      create: {
        treatmentCode: ts.code,
        name: ts.name,
        category: ts.cat,
        description: ts.desc,
        durationMinutes: ts.dur,
        price: ts.price,
        isDemo: true,
      },
    });
    treatments.push(tr);
  }

  // 6. 10 Demo Patients
  const year = new Date().getFullYear();
  const patientSeeds = [
    { code: `SPC-P-${year}-0001`, name: 'Aarav Kulkarni', age: 36, gender: 'MALE' as const, phone: '9845110001', bg: 'B+', addr: 'HAL 2nd Stage, Bengaluru', allergies: 'None known', hist: 'Mild cervical stiffness, stress-related insomnia', daysAgo: 25 },
    { code: `SPC-P-${year}-0002`, name: 'Meera Deshmukh', age: 42, gender: 'FEMALE' as const, phone: '9845110002', bg: 'O+', addr: 'Jayanagar 4th Block, Bengaluru', allergies: 'Sulfa drugs', hist: 'Migraine episodes, Pitta aggravation', daysAgo: 20 },
    { code: `SPC-P-${year}-0003`, name: 'Rohan Subramanian', age: 51, gender: 'MALE' as const, phone: '9845110003', bg: 'A+', addr: 'Malleshwaram, Bengaluru', allergies: 'None', hist: 'Osteoarthritis knee pain', daysAgo: 15 },
    { code: `SPC-P-${year}-0004`, name: 'Kavya Venkatesh', age: 29, gender: 'FEMALE' as const, phone: '9845110004', bg: 'AB+', addr: 'Indiranagar, Bengaluru', allergies: 'Peanuts', hist: 'PCOS & digestive irregularity', daysAgo: 12 },
    { code: `SPC-P-${year}-0005`, name: 'Siddharth Hegde', age: 47, gender: 'MALE' as const, phone: '9845110005', bg: 'O-', addr: 'Koramangala, Bengaluru', allergies: 'None', hist: 'Lower back lumbar spondylosis', daysAgo: 9 },
    { code: `SPC-P-${year}-0006`, name: 'Nandini Iyer', age: 34, gender: 'FEMALE' as const, phone: '9845110006', bg: 'A-', addr: 'Sadashivanagar, Bengaluru', allergies: 'Dust allergy', hist: 'Allergic rhinitis & sinusitis', daysAgo: 6 },
    { code: `SPC-P-${year}-0007`, name: 'Prakash Gowda', age: 58, gender: 'MALE' as const, phone: '9845110007', bg: 'B+', addr: 'Rajajinagar, Bengaluru', allergies: 'None', hist: 'Type 2 diabetes & neuropathy', daysAgo: 4 },
    { code: `SPC-P-${year}-0008`, name: 'Divya Shenoy', age: 31, gender: 'FEMALE' as const, phone: '9845110008', bg: 'O+', addr: 'HSR Layout, Bengaluru', allergies: 'None', hist: 'Post-viral fatigue & hair fall', daysAgo: 2 },
    { code: `SPC-P-${year}-0009`, name: 'Vikramaditya Rao', age: 39, gender: 'MALE' as const, phone: '9845110009', bg: 'A+', addr: 'Whitefield, Bengaluru', allergies: 'None', hist: 'Hyperacidity & GERD', daysAgo: 1 },
    { code: `SPC-P-${year}-0010`, name: 'Shruti Bhat', age: 27, gender: 'FEMALE' as const, phone: '9845110010', bg: 'B-', addr: 'Basavanagudi, Bengaluru', allergies: 'None', hist: 'Anxiety & irregular sleep cycle', daysAgo: 0 },
  ];

  const patients = [];
  for (const ps of patientSeeds) {
    const regDate = new Date(Date.now() - ps.daysAgo * 24 * 60 * 60 * 1000);
    const p = await prisma.patient.upsert({
      where: { patientCode: ps.code },
      update: {},
      create: {
        patientCode: ps.code,
        fullName: ps.name,
        age: ps.age,
        gender: ps.gender,
        phone: ps.phone,
        address: ps.addr,
        emergencyContact: `Family (+91 ${ps.phone})`,
        bloodGroup: ps.bg,
        registrationDate: regDate,
        knownAllergies: ps.allergies,
        medicalHistory: ps.hist,
        registeredById: reception1.id,
        isDemo: true,
      },
    });
    patients.push(p);
  }

  // 7. 8 Demo Appointments (today + upcoming + recent)
  const todayStr = new Date().toISOString().slice(0, 10);
  const tomorrowStr = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const yesterdayStr = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const apptSeeds = [
    { code: `SPC-APT-${year}-0001`, token: 1, p: patients[0], d: doctor1, date: yesterdayStr, slot: '09:20', type: 'NEW_CONSULTATION' as const, reason: 'Insomnia and neck stiffness', status: 'COMPLETED' as const },
    { code: `SPC-APT-${year}-0002`, token: 2, p: patients[1], d: doctor1, date: yesterdayStr, slot: '10:00', type: 'FOLLOW_UP' as const, reason: 'Migraine follow-up', status: 'COMPLETED' as const },
    { code: `SPC-APT-${year}-0003`, token: 3, p: patients[2], d: doctor2, date: yesterdayStr, slot: '10:30', type: 'PANCHAKARMA' as const, reason: 'Knee arthritis Panchakarma assessment', status: 'COMPLETED' as const },
    { code: `SPC-APT-${year}-0004`, token: 4, p: patients[3], d: doctor1, date: yesterdayStr, slot: '11:00', type: 'GENERAL' as const, reason: 'Digestive wellness & cycle balance', status: 'COMPLETED' as const },
    { code: `SPC-APT-${year}-0005`, token: 1, p: patients[4], d: doctor2, date: todayStr, slot: '09:30', type: 'PANCHAKARMA' as const, reason: 'Lumbar stiffness & Basti evaluation', status: 'COMPLETED' as const },
    { code: `SPC-APT-${year}-0006`, token: 2, p: patients[5], d: doctor1, date: todayStr, slot: '10:20', type: 'NEW_CONSULTATION' as const, reason: 'Chronic sinus congestion', status: 'WAITING' as const },
    { code: `SPC-APT-${year}-0007`, token: 3, p: patients[6], d: doctor1, date: todayStr, slot: '11:00', type: 'FOLLOW_UP' as const, reason: 'Blood sugar & Rasayana review', status: 'CONFIRMED' as const },
    { code: `SPC-APT-${year}-0008`, token: 1, p: patients[7], d: doctor2, date: tomorrowStr, slot: '10:00', type: 'NEW_CONSULTATION' as const, reason: 'Post-viral fatigue & hair health', status: 'SCHEDULED' as const },
  ];

  const appointments = [];
  for (const as of apptSeeds) {
    const slotKey = `${as.d.id}_${as.date}_${as.slot}`;
    const apt = await prisma.appointment.upsert({
      where: { appointmentCode: as.code },
      update: {},
      create: {
        appointmentCode: as.code,
        tokenNumber: as.token,
        patientId: as.p.id,
        doctorId: as.d.id,
        appointmentDate: new Date(`${as.date}T00:00:00.000Z`),
        timeSlot: as.slot,
        durationMinutes: as.d.appointmentDuration,
        appointmentType: as.type,
        reasonForVisit: as.reason,
        status: as.status,
        activeSlotKey: slotKey,
        checkedInAt: ['WAITING', 'COMPLETED'].includes(as.status) ? new Date() : null,
        completedAt: as.status === 'COMPLETED' ? new Date() : null,
        createdById: reception1.id,
        isDemo: true,
      },
    });
    appointments.push(apt);
  }

  // 8. 5 Consultation Records + Prescriptions
  const consultSeeds = [
    {
      code: `SPC-CON-${year}-0001`,
      rxCode: `SPC-RX-${year}-0001`,
      apt: appointments[0],
      p: patients[0],
      d: doctor1,
      chief: 'Difficulty falling asleep and cervical stiffness for 3 weeks',
      symp: 'Restless sleep, dry skin, neck muscle tightness',
      prakriti: 'Vata-Pitta',
      vata: 'Elevated (Ruksha, Chala)',
      pitta: 'Moderate',
      kapha: 'Balanced',
      diag: 'Anidra & Manyastambha (Vata-predominant stress insomnia)',
      diet: 'Warm ghee with milk at bedtime, avoid cold salads after sunset.',
      life: 'Abhyanga twice weekly, digital detox 1 hour before sleep.',
      medIndex: 0,
      dosage: '1 tsp (5g)',
      freq: 'Twice daily after meals with warm milk',
      dur: '30 days',
    },
    {
      code: `SPC-CON-${year}-0002`,
      rxCode: `SPC-RX-${year}-0002`,
      apt: appointments[1],
      p: patients[1],
      d: doctor1,
      chief: 'Throbbing unilateral headache and acidity',
      symp: 'Photophobia, sour belching, afternoon fatigue',
      prakriti: 'Pitta-Vata',
      vata: 'Normal',
      pitta: 'Aggravated (Ushna, Tikshna)',
      kapha: 'Low',
      diag: 'Ardhavabhedaka (Pitta-dominant migraine)',
      diet: 'Cooling foods: soaked raisins, coriander water, avoid fermented spicy food.',
      life: 'Shirodhara course recommended; avoid midday sun exposure.',
      medIndex: 4,
      dosage: '1 tsp',
      freq: 'Morning empty stomach with lukewarm water',
      dur: '21 days',
    },
    {
      code: `SPC-CON-${year}-0003`,
      rxCode: `SPC-RX-${year}-0003`,
      apt: appointments[2],
      p: patients[2],
      d: doctor2,
      chief: 'Bilateral knee joint pain and morning crepitus',
      symp: 'Pain while climbing stairs, stiffness lasting 20 mins',
      prakriti: 'Vata-Kapha',
      vata: 'Aggravated in Sandhi',
      pitta: 'Normal',
      kapha: 'Mild depletion',
      diag: 'Sandhigata Vata (Osteoarthritis)',
      diet: 'Warm cooked meals with sesame oil, ginger-turmeric decoction.',
      life: '7-day Abhyanga + Swedana therapy; avoid strenuous squats.',
      medIndex: 1,
      dosage: 'External application',
      freq: 'Daily morning warm oil massage before bath',
      dur: '30 days',
    },
    {
      code: `SPC-CON-${year}-0004`,
      rxCode: `SPC-RX-${year}-0004`,
      apt: appointments[3],
      p: patients[3],
      d: doctor1,
      chief: 'Bloating and irregular menstrual cycle',
      symp: 'Post-meal heaviness, sluggish morning bowel',
      prakriti: 'Kapha-Vata',
      vata: 'Apana Vata vitiated',
      pitta: 'Mild',
      kapha: 'Elevated',
      diag: 'Agnimandya & Artava Dushti',
      diet: 'Light warm mung dal soup, cumin-fennel tea after meals.',
      life: '30 min brisk morning walk and Surya Namaskar.',
      medIndex: 2,
      dosage: '15 ml',
      freq: 'Twice daily with equal water after food',
      dur: '45 days',
    },
    {
      code: `SPC-CON-${year}-0005`,
      rxCode: `SPC-RX-${year}-0005`,
      apt: appointments[4],
      p: patients[4],
      d: doctor2,
      chief: 'Lower back radiating stiffness',
      symp: 'Dull ache after prolonged sitting',
      prakriti: 'Vata',
      vata: 'Vyana & Apana aggravated',
      pitta: 'Normal',
      kapha: 'Normal',
      diag: 'Katigraha (Lumbar Vata disorder)',
      diet: 'Nourishing soups, soaked almonds, warm water.',
      life: 'Matra Basti 7-day protocol + ergonomic posture.',
      medIndex: 3,
      dosage: '2 tablets',
      freq: 'Twice daily after meals with warm water',
      dur: '30 days',
    },
  ];

  for (let i = 0; i < consultSeeds.length; i++) {
    const cs = consultSeeds[i];
    const followUp = new Date(Date.now() + (10 + i * 3) * 24 * 60 * 60 * 1000);
    const consult = await prisma.consultation.upsert({
      where: { consultationCode: cs.code },
      update: {},
      create: {
        consultationCode: cs.code,
        patientId: cs.p.id,
        doctorId: cs.d.id,
        appointmentId: cs.apt.id,
        consultationDate: cs.apt.appointmentDate,
        chiefComplaints: cs.chief,
        symptoms: cs.symp,
        symptomDuration: '3-4 weeks',
        relevantMedicalHistory: cs.p.medicalHistory,
        examinationFindings: 'Nadi Pariksha completed; systemic vitals stable.',
        prakritiAssessment: cs.prakriti,
        vataAssessment: cs.vata,
        pittaAssessment: cs.pitta,
        kaphaAssessment: cs.kapha,
        diagnosis: cs.diag,
        clinicalNotes: 'Patient counseled on Ayurvedic regimen and therapy compliance.',
        dietaryAdvice: cs.diet,
        lifestyleRecommendations: cs.life,
        followUpInstructions: 'Review after completing initial medicine course.',
        followUpDate: followUp,
        status: 'FINALIZED',
        finalizedAt: new Date(),
        isDemo: true,
      },
    });

    await prisma.prescription.upsert({
      where: { prescriptionCode: cs.rxCode },
      update: {},
      create: {
        prescriptionCode: cs.rxCode,
        consultationId: consult.id,
        patientId: cs.p.id,
        doctorId: cs.d.id,
        prescriptionDate: cs.apt.appointmentDate,
        diagnosis: cs.diag,
        dietaryRecommendations: cs.diet,
        lifestyleInstructions: cs.life,
        followUpDate: followUp,
        status: 'FINALIZED',
        finalizedAt: new Date(),
        isDemo: true,
        medicines: {
          create: [
            {
              medicineId: medicines[cs.medIndex].id,
              medicineName: medicines[cs.medIndex].name,
              ayurvedicFormulation: 'Classical Ayurvedic Preparation',
              dosage: cs.dosage,
              frequency: cs.freq,
              duration: cs.dur,
              route: cs.medIndex === 1 ? 'External' : 'Oral',
              instructions: 'Follow prescribed diet & dinacharya.',
              sortOrder: 0,
            },
          ],
        },
      },
    });
  }

  // 9. Sample Treatment Plans
  await prisma.treatmentPlan.upsert({
    where: { planCode: `SPC-TP-${year}-0001` },
    update: {},
    create: {
      planCode: `SPC-TP-${year}-0001`,
      patientId: patients[2].id,
      doctorId: doctor2.id,
      treatmentId: treatments[0].id,
      treatmentName: treatments[0].name,
      treatmentDescription: '7-day Abhyanga & Swedana for Sandhigata Vata knee recovery.',
      numberOfSessions: 3,
      sessionFrequency: 'Alternate Days',
      startDate: new Date(),
      expectedEndDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      instructions: 'Warm herbal bath 30 minutes post session.',
      assignedTherapistId: therapistUser.id,
      status: 'IN_PROGRESS',
      isDemo: true,
      sessions: {
        create: [
          {
            sessionNumber: 1,
            scheduledDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
            scheduledTime: '10:30',
            therapistId: therapistUser.id,
            therapistName: therapistUser.fullName,
            status: 'COMPLETED',
            outcomeNotes: 'Patient tolerated warm Dhanwantharam oil massage well.',
            completedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          },
          {
            sessionNumber: 2,
            scheduledDate: new Date(),
            scheduledTime: '10:30',
            therapistId: therapistUser.id,
            therapistName: therapistUser.fullName,
            status: 'SCHEDULED',
          },
          {
            sessionNumber: 3,
            scheduledDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
            scheduledTime: '10:30',
            therapistId: therapistUser.id,
            therapistName: therapistUser.fullName,
            status: 'SCHEDULED',
          },
        ],
      },
    },
  });

  // 10. 5 Invoices & Payments
  const invoiceSeeds = [
    { num: `SPC-INV-${year}-0001`, rcpt: `SPC-RCPT-${year}-0001`, p: patients[0], apt: appointments[0], cFee: 600, tFee: 0, mFee: 240, paid: 840, method: 'UPI' as const, status: 'PAID' as const },
    { num: `SPC-INV-${year}-0002`, rcpt: `SPC-RCPT-${year}-0002`, p: patients[1], apt: appointments[1], cFee: 600, tFee: 2200, mFee: 390, paid: 3190, method: 'CARD' as const, status: 'PAID' as const },
    { num: `SPC-INV-${year}-0003`, rcpt: `SPC-RCPT-${year}-0003`, p: patients[2], apt: appointments[2], cFee: 500, tFee: 1500, mFee: 340, paid: 1500, method: 'CASH' as const, status: 'PARTIAL' as const },
    { num: `SPC-INV-${year}-0004`, rcpt: `SPC-RCPT-${year}-0004`, p: patients[3], apt: appointments[3], cFee: 600, tFee: 0, mFee: 280, paid: 880, method: 'UPI' as const, status: 'PAID' as const },
    { num: `SPC-INV-${year}-0005`, rcpt: null, p: patients[4], apt: appointments[4], cFee: 500, tFee: 1800, mFee: 180, paid: 0, method: 'CASH' as const, status: 'UNPAID' as const },
  ];

  for (const inv of invoiceSeeds) {
    const subtotal = inv.cFee + inv.tFee + inv.mFee;
    const balance = subtotal - inv.paid;
    await prisma.invoice.upsert({
      where: { invoiceNumber: inv.num },
      update: {},
      create: {
        invoiceNumber: inv.num,
        patientId: inv.p.id,
        appointmentId: inv.apt.id,
        consultationFee: inv.cFee,
        treatmentCharges: inv.tFee,
        medicineCharges: inv.mFee,
        subtotal,
        totalAmount: subtotal,
        paidAmount: inv.paid,
        balanceAmount: balance,
        status: inv.status,
        createdById: reception1.id,
        isDemo: true,
        items: {
          create: [
            { itemType: 'CONSULTATION', description: 'Ayurveda Consultation Fee', quantity: 1, unitPrice: inv.cFee, totalPrice: inv.cFee },
            ...(inv.tFee > 0
              ? [{ itemType: 'TREATMENT' as const, description: 'Panchakarma Therapy Charge', quantity: 1, unitPrice: inv.tFee, totalPrice: inv.tFee }]
              : []),
            ...(inv.mFee > 0
              ? [{ itemType: 'MEDICINE' as const, description: 'Ayurvedic Prescribed Medicines', quantity: 1, unitPrice: inv.mFee, totalPrice: inv.mFee }]
              : []),
          ],
        },
        ...(inv.paid > 0 && inv.rcpt
          ? {
              payments: {
                create: {
                  receiptNumber: inv.rcpt,
                  patientId: inv.p.id,
                  amount: inv.paid,
                  paymentMethod: inv.method,
                  receivedById: reception1.id,
                  isDemo: true,
                },
              },
            }
          : {}),
      },
    });
  }

  // 11. Initial Notifications & Audit Log
  const existingNotifs = await prisma.notification.count();
  if (existingNotifs === 0) {
    await prisma.notification.createMany({
      data: [
        {
          recipientUserId: doc1User.id,
          title: 'Patient Waiting in Queue',
          message: `Token #2 — ${patients[5].fullName} (${patients[5].patientCode}) is waiting for consultation.`,
          category: 'QUEUE',
        },
        {
          recipientRole: 'ADMIN',
          title: 'Low Stock Alert',
          message: 'Dashamoolarishtam (450ml) has 9 bottles left (reorder level: 12).',
          category: 'INVENTORY',
        },
        {
          recipientRole: 'RECEPTIONIST',
          title: 'Pending Balance Follow-up',
          message: `${patients[4].fullName} has an unpaid invoice (${`SPC-INV-${year}-0005`}).`,
          category: 'PAYMENT',
        },
      ],
    });
  }

  await prisma.auditLog.create({
    data: {
      actorUserId: adminUser.id,
      actorEmail: adminUser.email,
      actorRole: 'ADMIN',
      action: 'DEMO_DATA_SEEDED',
      entityType: 'System',
      summary: 'Initialized Sree Priya Clinic database with demo data',
    },
  });

  console.log('Database seeded successfully.');
}

const isDirect =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop() || '');

if (isDirect) {
  seedDatabase()
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
