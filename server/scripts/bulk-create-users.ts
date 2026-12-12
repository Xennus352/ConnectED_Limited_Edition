#!/usr/bin/env tsx
// Bulk user creation script for ConnectED
// Creates ~100 users per role with Burmese data

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Burmese name components
const BURMESE_GIVEN_NAMES = [
  'အောင်', 'ကျော်', 'လွင်', 'မြင့်', 'နိုင်', 'စိုး', 'ထိုး', 'ဝင်း', 'စစ်', 'တန်',
  'ထွန်းအောင်', 'စင်လвин', 'မောင်မောင်', 'စုစု', 'သီရိ', 'နော်ကလزار', 'အေးမုန်း',
  'ချစ်သူ', 'မေတ္တာ', 'ပျင်းစား', 'လှစwei', 'မြတ်မောင်', 'ကျော်ဇင်လှ', 'နန်းနမ်း',
  'သဇင်ဖြူ', 'စတင်မြတ်', 'မြနandar', 'အေမာဉ်', 'နန်းမောင်', 'စိုးစိုး',
  'ထန်းထန်းလှိုင်', 'ချစ်ဆူ', 'မင်းစုကို', 'နေဦးစိုး', 'တင်ထိုင်း',
  'ချစ်တွေ', 'မော်လမိုး', 'စိုးမြင့်', 'နိုင်လင်း', 'မြတ်ဇာ',
  'အိုးအောင်', 'ကျော်သူရ', 'လှရည်', 'မြနံ့', 'နေနိုး',
  'စန်းဆွေ', 'ထုပ်ဆန်း', 'မင်းလ ريتش', 'နန်းမြင့်', 'တာတာအောင်'
];

const BURMESE_SURNAMES = [
  'ဦးနေဝင်း', 'ဒေါ်စုစု', 'ဦးရဟန်း', 'ဒေါ်ပြပျပြ', 'ဦးထွန်း',
  'ဒေါ်လှလှ', 'ဦးမောင်မောင်', 'ဒေါ်သီရိ', 'ဦးစိုးစိုး', 'ဒေါ်မြတ်မြတ်',
  'ဦးကျော်ကျော်', 'ဒေါ်နိုင်နိုင်', 'ဦးသန့်', 'ဒေါ်အေးအေး', 'ဦးထက်ထက်',
  'ဒေါ်နှလိုင်', 'ဦးသစ်သစ်', 'ဒေါ်ပြည်ပြည်', 'ဦးမြင့်မြင့်', 'ဒေါ်ချစ်ချစ်'
];

const BURMESE_FIRST_NAMES_MALE = [
  'မောင်မောင်', 'ကိုးကိုး', 'သူရာဦး', 'စင်စင်', 'ထွန်းထွန်းအောင်',
  'မြင့်မြင့်', 'နိုင်နိုင်', 'စိုးစိုးချစ်', 'အောင်', 'လှလှ'
];

const BURMESE_FIRST_NAMES_FEMALE = [
  'စုစုလွင်', 'မေမက်မက်လျှံ', 'နန်းနမ်း', 'သီရိသူ', 'အေးမုန်း',
  'ချစ်သူ', 'မေတ္တာလှ', 'ပျင်းစားသူ', 'လှလှ', 'မြတ်မောင်'
];

const BURMESE_VILLAGES = [
  'တောင်ငူမြို့', 'ပဲခူးတိုင်း', 'ဗniိုတိုင်', 'ရှစ်ထိုင်း', 'မော်လမြိုင်မြို့',
  'သန္တာမြို့', 'ဖိုးလို့မြို့', 'ထက်မassauမြို့', 'ပျင်မနာမြို့', 'ဟomalင်း'
];

const BURMESE_TOWNSHIPS = [
  'တောင်ငူမြို့နယ်', 'ဖျားဂွင်မြို့နယ်', 'သာထheasternမြို့နယ်', 'လယ်မျိုးမြို့နယ်',
  'အောက်ကရိုက်မြို့နယ်', 'ဗီဂူမြို့နယ်', 'သံမြို့နယ်', 'ချောက်မြို့နယ်'
];

const BURMESE_ADDRESSES = [
  'တောင်ငူမြို့၊ ပဲခူးတိုင်း၊ ဗniိုတိုင်း၊ ရှစ်ထိုင်း',
  'မော်လမြိုင်မြို့၊ သန္တာမြို့၊ ဖိုးလို့မြို့',
  'ထက်မassauမြို့၊ ပျင်မနာမြို့၊ ဟomalင်း',
  'ဖျားဂွင်မြို့နယ်၊ သာထheasternမြို့နယ်',
  'လယ်မျိုးမြို့နယ်၊ အောက်ကရိုက်မြို့နယ်'
];

function getRandomElement<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

function getRandomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateBurmeseFullName(gender: 'male' | 'female' = 'male'): string {
  const firstName = gender === 'male' 
    ? getRandomElement(BURMESE_FIRST_NAMES_MALE)
    : getRandomElement(BURMESE_FIRST_NAMES_FEMALE);
  const surname = getRandomElement(BURMESE_SURNAMES);
  return `${firstName} ${surname}`;
}

function generateUsername(base: string, index: number): string {
  return `${base}${index}`;
}

function generatePhone(): string {
  const prefixes = ['09', '097', '096', '095', '094'];
  const prefix = getRandomElement(prefixes);
  const remaining = 10 - prefix.length;
  let number = '';
  for (let i = 0; i < remaining; i++) {
    number += Math.floor(Math.random() * 10);
  }
  return prefix + number;
}

function generateEmail(username: string): string {
  const domains = ['gmail.com', 'yahoo.com', 'outlook.com', 'proton.me'];
  return `${username.toLowerCase().replace(/[^a-z0-9]/g, '')}@${getRandomElement(domains)}`;
}

function generateRandomDate(startYear: number, endYear: number): Date {
  const start = new Date(startYear, 0, 1).getTime();
  const end = new Date(endYear, 11, 31).getTime();
  return new Date(start + Math.random() * (end - start));
}

async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

async function createAdmins(count: number) {
  console.log(`Creating ${count} admins...`);
  const created = [];
  
  for (let i = 1; i <= count; i++) {
    const username = generateUsername('admin', i);
    const email = generateEmail(username);
    const password = await hashPassword('Admin@123');
    const fullName = generateBurmeseFullName(i % 2 === 0 ? 'female' : 'male');
    const phone = generatePhone();
    const address = getRandomElement(BURMESE_ADDRESSES);
    const birthday = generateRandomDate(1970, 1995);
    
    try {
      const admin = await prisma.admin.create({
        data: {
          username,
          email,
          password,
          fullName,
          phoneNumber: phone,
          address,
          birthday,
          gender: i % 2 === 0 ? 'female' : 'male',
          role: i === 1 ? 'SUPER_ADMIN' : 'ADMIN',
          isActive: true,
          isBanned: false,
          status: 'active',
          bio: `System administrator for ConnectED platform. ${fullName}`,
        }
      });
      created.push({ username, password: 'Admin@123', role: i === 1 ? 'SUPER_ADMIN' : 'ADMIN', fullName });
      if (i % 10 === 0) console.log(`  Created ${i}/${count} admins...`);
    } catch (e) {
      // Skip if already exists
    }
  }
  return created;
}

async function createTeachers(count: number) {
  console.log(`Creating ${count} teachers...`);
  const created = [];
  
  // Get existing classes to assign as primary class
  const classes = await prisma.class.findMany({ take: 20 });
  
  for (let i = 1; i <= count; i++) {
    const username = generateUsername('teacher', i);
    const email = generateEmail(username);
    const password = await hashPassword('Teacher@123');
    const fullName = generateBurmeseFullName(i % 2 === 0 ? 'female' : 'male');
    const phone = generatePhone();
    const address = getRandomElement(BURMESE_ADDRESSES);
    const birthday = generateRandomDate(1975, 2000);
    const employeeId = `EMP${String(i).padStart(4, '0')}`;
    const primaryClassId = classes.length > 0 ? classes[(i - 1) % classes.length].id : undefined;
    
    try {
      const teacher = await prisma.teacher.create({
        data: {
          username,
          email,
          password,
          fullName,
          phoneNumber: phone,
          address,
          birthday,
          gender: i % 2 === 0 ? 'female' : 'male',
          employeeId,
          primaryClassId,
          isActive: true,
          isBanned: false,
          status: 'active',
          bio: `Teacher at Taungoo Education Complex. ${fullName} teaches various subjects.`,
        }
      });
      created.push({ username, password: 'Teacher@123', fullName });
      if (i % 10 === 0) console.log(`  Created ${i}/${count} teachers...`);
    } catch (e) {
      // Skip if already exists
    }
  }
  return created;
}

async function createStudents(count: number) {
  console.log(`Creating ${count} students...`);
  const created = [];
  
  // Get existing classes to assign students
  const classes = await prisma.class.findMany({ take: 10 });
  if (classes.length === 0) {
    console.log('No classes found');
    return created;
  }
  
  for (let i = 1; i <= count; i++) {
    const username = generateUsername('student', i);
    const email = generateEmail(username);
    const password = await hashPassword('Student@123');
    const fullName = generateBurmeseFullName(i % 2 === 0 ? 'female' : 'male');
    const phone = generatePhone();
    const address = getRandomElement(BURMESE_ADDRESSES);
    const birthday = generateRandomDate(2005, 2015);
    const rollNumber = String(i).padStart(3, '0');
    const studentId = `STU${String(i).padStart(5, '0')}`;
    const assignedClass = classes[Math.floor(Math.random() * classes.length)];
    
    try {
      const student = await prisma.student.create({
        data: {
          username,
          email,
          password,
          fullName,
          phoneNumber: phone,
          address,
          birthday,
          gender: i % 2 === 0 ? 'FEMALE' : 'MALE',
          rollNumber,
          studentId,
          classId: assignedClass.id,
          isActive: true,
          isBanned: false,
          status: 'enrolled',
          bio: `Student at ${assignedClass.name}. ${fullName} is a diligent learner.`,
        }
      });
      created.push({ username, password: 'Student@123', fullName, class: assignedClass.name });
      if (i % 10 === 0) console.log(`  Created ${i}/${count} students...`);
    } catch (e) {
      // Skip if already exists
    }
  }
  return created;
}

async function createParents(count: number) {
  console.log(`Creating ${count} parents...`);
  const created = [];
  
  // Get existing students to link parents
  const students = await prisma.student.findMany({ take: count });
  if (students.length === 0) {
    console.log('No students found to link parents');
    return created;
  }
  
  for (let i = 1; i <= count; i++) {
    const username = generateUsername('parent', i);
    const email = generateEmail(username);
    const password = await hashPassword('Parent@123');
    const fullName = generateBurmeseFullName(i % 2 === 0 ? 'female' : 'male');
    const phone = generatePhone();
    const address = getRandomElement(BURMESE_ADDRESSES);
    const birthday = generateRandomDate(1970, 1995);
    const occupation = getRandomElement(['ဆရာမ', 'ဘwehr', 'လုပ်ဘိန်း', 'ရာထူးကျွမ်းကျင်သူ', 'သင်ကြားသူ', 'ငန်ကြီး', 'လက်ရည်']);
    const assignedStudent = students[(i - 1) % students.length];
    
    try {
      const parent = await prisma.parent.create({
        data: {
          username,
          email,
          password,
          fullName,
          phoneNumber: phone,
          address,
          birthday,
          gender: i % 2 === 0 ? 'female' : 'male',
          isActive: true,
          isBanned: false,
          status: 'active',
          bio: `Parent of ${assignedStudent.fullName}. ${fullName} works as ${occupation}.`,
        }
      });
      
      // Link parent to student
      await prisma.student.update({
        where: { id: assignedStudent.id },
        data: { parentId: parent.id }
      });
      
      created.push({ username, password: 'Parent@123', fullName, child: assignedStudent.fullName });
      if (i % 10 === 0) console.log(`  Created ${i}/${count} parents...`);
    } catch (e) {
      // Skip if already exists
    }
  }
  return created;
}

async function createDrivers(count: number) {
  console.log(`Creating ${count} drivers...`);
  const created = [];
  
  // Get existing buses to assign drivers
  const buses = await prisma.bus.findMany({ take: count });
  if (buses.length === 0) {
    console.log('No buses found, creating default buses');
    for (let b = 1; b <= 10; b++) {
      try {
        await prisma.bus.create({
          data: {
            registrationNumber: `TKG-${String(b).padStart(3, '0')}`,
            busNumber: `BUS-${String(b).padStart(3, '0')}`,
            name: `Bus ${b}`,
            capacity: 40,
            model: 'Toyota Coaster',
            year: 2020 + Math.floor(Math.random() * 4),
            status: 'OFFLINE',
            isActive: true,
            make: 'Toyota',
            fuelType: 'Diesel',
            color: 'White',
            vehicleType: 'Minibus',
          }
        });
      } catch (e) {
        // Skip if exists
      }
    }
    const newBuses = await prisma.bus.findMany({ take: count });
    buses.push(...newBuses);
  }
  
  if (buses.length === 0) {
    console.log('Still no buses available');
    return created;
  }
  
  for (let i = 1; i <= count; i++) {
    const username = generateUsername('driver', i);
    const email = generateEmail(username);
    const password = await hashPassword('Driver@123');
    const fullName = generateBurmeseFullName('male');
    const phone = generatePhone();
    const address = getRandomElement(BURMESE_ADDRESSES);
    const birthday = generateRandomDate(1970, 1995);
    const licenseNumber = `DL${String(100000 + i).padStart(6, '0')}`;
    const assignedBus = buses[(i - 1) % buses.length];
    
    try {
      const driver = await prisma.driver.create({
        data: {
          username,
          email,
          password,
          fullName,
          phoneNumber: phone,
          address,
          birthday,
          gender: 'male',
          licenseNumber,
          busId: assignedBus.id,
          isActive: true,
          isBanned: false,
          status: 'active',
          bio: `Driver for ${assignedBus.registrationNumber}. ${fullName} has years of experience.`,
        }
      });
      created.push({ username, password: 'Driver@123', fullName, bus: assignedBus.registrationNumber });
      if (i % 10 === 0) console.log(`  Created ${i}/${count} drivers...`);
    } catch (e) {
      // Skip if already exists
    }
  }
  return created;
}

async function main() {
  const COUNTS = {
    admins: 100,
    teachers: 100,
    students: 100,
    parents: 100,
    drivers: 100,
  };
  
  console.log('Starting bulk user creation with Burmese data...');
  console.log('============================================');
  
  const allUsers = {
    admins: await createAdmins(COUNTS.admins),
    teachers: await createTeachers(COUNTS.teachers),
    students: await createStudents(COUNTS.students),
    parents: await createParents(COUNTS.parents),
    drivers: await createDrivers(COUNTS.drivers),
  };
  
  console.log('\n============================================');
  console.log('BULK USER CREATION COMPLETE');
  console.log('============================================');
  console.log(`Admins created: ${allUsers.admins.length}`);
  console.log(`Teachers created: ${allUsers.teachers.length}`);
  console.log(`Students created: ${allUsers.students.length}`);
  console.log(`Parents created: ${allUsers.parents.length}`);
  console.log(`Drivers created: ${allUsers.drivers.length}`);
  
  // Write credentials to file
  const fs = await import('fs');
  const credentials = {
    generatedAt: new Date().toISOString(),
    counts: COUNTS,
    passwords: {
      admin: 'Admin@123',
      teacher: 'Teacher@123',
      student: 'Student@123',
      parent: 'Parent@123',
      driver: 'Driver@123',
    },
    users: allUsers,
  };
  
  fs.writeFileSync(
    '/home/kazue/Projects/Personal/connect-ed/BULK_USER_CREDENTIALS.json',
    JSON.stringify(credentials, null, 2)
  );
  
  console.log('\nCredentials saved to BULK_USER_CREDENTIALS.json');
  console.log('\nDEFAULT PASSWORDS:');
  console.log('  Admin:     Admin@123');
  console.log('  Teacher:   Teacher@123');
  console.log('  Student:   Student@123');
  console.log('  Parent:    Parent@123');
  console.log('  Driver:    Driver@123');
  
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error('Error:', e);
  await prisma.$disconnect();
  process.exit(1);
});