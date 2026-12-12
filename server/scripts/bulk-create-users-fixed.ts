#!/usr/bin/env tsx
// Bulk user creation script for ConnectED - Fixed version matching Prisma schema
// Creates ~100 users per role with Burmese data

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Realistic single Burmese names (no Western first+last concatenation)
const BURMESE_MALE_GIVEN = [
  'ကျော်ဇေယျ', 'အောင်မင်းထက်', 'ဇော်မျိုးထွန်း', 'သန့်ဇင်ဦး', 'ရဲဝင်းထွန်း',
  'မျိုးမင်းသိန်း', 'နိုင်လင်းအောင်', 'ထွန်းထွန်းဝင်း', 'စိုးမင်းထိုက်', 'ပြည့်ဖြိုးအောင်',
  'မင်းခန့်ကျော်', 'ကောင်းမြတ်သူ', 'သက်ပိုင်ဦး', 'ဟိန်းထက်အောင်', 'စွမ်းထက်နိုင်',
  'ရဲရင့်အောင်', 'ခန့်ညားဟိန်း', 'သီဟဇော်', 'ဝေယံထွန်း', 'ဖြိုးဝေအောင်',
];

const BURMESE_FEMALE_GIVEN = [
  'ခင်စန္ဒာ', 'သီတာအေး', 'မေသဇင်', 'အေးအေးမွန်', 'သန္တာစိုး',
  'နှင်းဝတ်ရည်', 'ဖြူဖြူသင်း', 'စုမြတ်နိုး', 'ဝင်းဝင်းမော်', 'ခိုင်ဇာလင်း',
  'သင်းသင်းမိုး', 'ဆုမြတ်နိုး', 'နှင်းပွင့်ဖြူ', 'မေမြတ်နိုး', 'အေးချမ်းမေ',
  'သဲစုလှိုင်', 'ရွှေရည်ဝင်း', 'ဖူးပွင့်ဝေ', 'ခင်မေသက်', 'နွယ်နီဝင်း',
];

const BURMESE_ADDRESSES = [
  'အမှတ် (၁၂)၊ ဗိုလ်ချုပ်လမ်း၊ မြို့မရပ်ကွက်၊ တောင်ငူမြို့၊ ပဲခူးတိုင်းဒေသကြီး',
  'အမှတ် (၂၅)၊ ကန်တော်ကြီးလမ်း၊ ရွှေစံတော်ရပ်ကွက်၊ တောင်ငူမြို့၊ ပဲခူးတိုင်းဒေသကြီး',
  'အမှတ် (၈)၊ အောင်မင်္ဂလာလမ်း၊ ဇေယျာသီရိရပ်ကွက်၊ တောင်ငူမြို့၊ ပဲခူးတိုင်းဒေသကြီး',
  'အမှတ် (၁၉)၊ ဘုရင့်နောင်လမ်း၊ မင်းကြီးညိုရပ်ကွက်၊ တောင်ငူမြို့',
  'အမှတ် (၄၁)၊ သီရိမင်္ဂလာလမ်း၊ ဆံတော်ရပ်ကွက်၊ တောင်ငူမြို့',
];

const OCCUPATIONS = [
  'ကျောင်းဆရာ/ဆရာမ', 'အင်ဂျင်နီယာ', 'ဆရာဝန်', 'ကုန်သည်',
  'စီးပွားရေးလုပ်ငန်းရှင်', 'ဘဏ်ဝန်ထမ်း', 'အစိုးရဝန်ထမ်း', 'စာရင်းကိုင်',
];

function getRandomElement<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

function generateBurmeseFullName(gender: 'male' | 'female' = 'male', isStudent = false): string {
  if (gender === 'female') {
    return `${isStudent ? 'မ' : 'ဒေါ်'}${getRandomElement(BURMESE_FEMALE_GIVEN)}`;
  }
  return `${isStudent ? 'မောင်' : 'ဦး'}${getRandomElement(BURMESE_MALE_GIVEN)}`;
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
    const phoneNumber = generatePhone();
    const address = getRandomElement(BURMESE_ADDRESSES);
    const birthday = generateRandomDate(1970, 1995);
    
    try {
      const admin = await prisma.admin.create({
        data: {
          username,
          email,
          password,
          fullName,
          phoneNumber,
          address,
          birthday,
          gender: i % 2 === 0 ? 'female' : 'male',
          role: i === 1 ? 'SUPER_ADMIN' : 'ADMIN',
          isActive: true,
          isBanned: false,
          status: 'active',
          bio: `System administrator for ConnectED platform. ${fullName}`,
          profilePhoto: '',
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
    const phoneNumber = generatePhone();
    const address = getRandomElement(BURMESE_ADDRESSES);
    const birthday = generateRandomDate(1975, 2000);
    const primaryClassId = classes.length > 0 ? classes[(i - 1) % classes.length].id : undefined;
    
    try {
      const teacher = await prisma.teacher.create({
        data: {
          username,
          email,
          password,
          fullName,
          phoneNumber,
          address,
          birthday,
          gender: i % 2 === 0 ? 'female' : 'male',
          primaryClassId,
          isActive: true,
          isBanned: false,
          status: 'active',
          bio: `Teacher at Taungoo Education Complex. ${fullName} teaches various subjects.`,
          profilePhoto: '',
          subjectIds: [],
          assignedClassIds: [],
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
    const phoneNumber = generatePhone();
    const address = getRandomElement(BURMESE_ADDRESSES);
    const birthday = generateRandomDate(2005, 2015);
    const assignedClass = classes[Math.floor(Math.random() * classes.length)];
    
    try {
      const student = await prisma.student.create({
        data: {
          username,
          email,
          password,
          fullName,
          phoneNumber,
          address,
          birthday,
          gender: i % 2 === 0 ? 'FEMALE' : 'MALE',
          classId: assignedClass.id,
          isActive: true,
          isBanned: false,
          status: 'enrolled',
          bio: `Student at ${assignedClass.name}. ${fullName} is a diligent learner.`,
          profilePhoto: '',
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
    const phoneNumber = generatePhone();
    const address = getRandomElement(BURMESE_ADDRESSES);
    const birthday = generateRandomDate(1970, 1995);
    const occupation = getRandomElement(OCCUPATIONS);
    const assignedStudent = students[(i - 1) % students.length];
    
    try {
      const parent = await prisma.parent.create({
        data: {
          username,
          email,
          password,
          fullName,
          phoneNumber,
          address,
          birthday,
          gender: i % 2 === 0 ? 'female' : 'male',
          isActive: true,
          isBanned: false,
          status: 'active',
          bio: `Parent of ${assignedStudent.fullName}. ${fullName} works as ${occupation}.`,
          profilePhoto: '',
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
  
  // Get existing buses to assign drivers - need buses without drivers
  let buses = await prisma.bus.findMany({ 
    where: { driverId: null },
    take: count 
  });
  
  // If not enough buses without drivers, create more buses
  if (buses.length < count) {
    console.log(`Only ${buses.length} buses available without drivers, creating more...`);
    const needed = count - buses.length;
    for (let b = 1; b <= needed; b++) {
      try {
        const bus = await prisma.bus.create({
          data: {
            registrationNumber: `TKG-${String(100 + b).padStart(3, '0')}`,
            busNumber: `BUS-${String(100 + b).padStart(3, '0')}`,
            name: `Bus ${100 + b}`,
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
        buses.push(bus);
      } catch (e) {
        // Skip if registration number exists
      }
    }
  }
  
  if (buses.length === 0) {
    console.log('No buses available');
    return created;
  }
  
  for (let i = 1; i <= count; i++) {
    const username = generateUsername('driver', i);
    const email = generateEmail(username);
    const password = await hashPassword('Driver@123');
    const fullName = generateBurmeseFullName('male');
    const phoneNumber = generatePhone();
    const address = getRandomElement(BURMESE_ADDRESSES);
    const birthday = generateRandomDate(1970, 1995);
    const assignedBus = buses[(i - 1) % buses.length];
    
    try {
      const driver = await prisma.driver.create({
        data: {
          username,
          email,
          password,
          fullName,
          phoneNumber,
          address,
          birthday,
          gender: 'male',
          busId: assignedBus.id,
          isActive: true,
          isBanned: false,
          status: 'active',
          bio: `Driver for ${assignedBus.registrationNumber}. ${fullName} has years of experience.`,
          profilePhoto: '',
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