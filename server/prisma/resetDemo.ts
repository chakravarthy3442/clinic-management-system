import { PrismaClient } from '@prisma/client';
import { seedDatabase } from './seed.js';

const prisma = new PrismaClient();

/**
 * Resets ONLY demo records (isDemo = true) without deleting real patient, clinical, or financial records.
 */
async function resetDemoData() {
  console.log('Resetting demo records (preserving real clinic records)...');

  await prisma.$transaction([
    prisma.payment.deleteMany({ where: { isDemo: true } }),
    prisma.invoice.deleteMany({ where: { isDemo: true } }),
    prisma.treatmentPlan.deleteMany({ where: { isDemo: true } }),
    prisma.prescription.deleteMany({ where: { isDemo: true } }),
    prisma.consultation.deleteMany({ where: { isDemo: true } }),
    prisma.appointment.deleteMany({ where: { isDemo: true } }),
    prisma.patient.deleteMany({ where: { isDemo: true } }),
    prisma.treatment.deleteMany({ where: { isDemo: true } }),
  ]);

  await seedDatabase();
  console.log('Demo data reset complete.');
}

resetDemoData()
  .catch((err) => {
    console.error('Failed to reset demo data:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
