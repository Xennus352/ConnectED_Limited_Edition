import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Authentic, natural Burmese male given names (without honorific)
const MALE_GIVEN_NAMES = [
  "ကျော်ဇေယျ", "အောင်မင်းထက်", "ဇော်မျိုးထွန်း", "သန့်ဇင်ဦး", "ရဲဝင်းထွန်း",
  "မျိုးမင်းသိန်း", "နိုင်လင်းအောင်", "ထွန်းထွန်းဝင်း", "စိုးမင်းထိုက်", "ပြည့်ဖြိုးအောင်",
  "မင်းခန့်ကျော်", "ကောင်းမြတ်သူ", "သက်ပိုင်ဦး", "ဟိန်းထက်အောင်", "စွမ်းထက်နိုင်",
  "ရဲရင့်အောင်", "ခန့်ညားဟိန်း", "သီဟဇော်", "ဝေယံထွန်း", "ဖြိုးဝေအောင်",
  "အောင်သူရ", "ကျော်စွာလင်း", "နေလင်းထွန်း", "ဇင်မင်းထက်", "လင်းထက်အောင်",
  "ထက်အောင်လင်း", "မြတ်မင်းခန့်", "ကျော်မင်းဦး", "သက်နိုင်စိုး", "ဝင်းနိုင်ထွန်း",
  "စည်သူအောင်", "ဘုန်းမြတ်ကျော်", "ရန်နိုင်ထွန်း", "တင်မောင်ဝင်း", "သန်းထွန်းအောင်",
  "အောင်ကျော်မိုး", "ကျော်သူရ", "မင်းသန့်ဇင်", "ထွန်းလင်းအောင်", "ဇော်လင်းထက်",
  "ချမ်းမြေ့အောင်", "ပြည့်စုံထွန်း", "ကောင်းထက်ဇော်", "ဟိန်းမင်းသူ", "သူရိန်ထွန်း",
  "ဉာဏ်လင်းထက်", "ရဲထက်အောင်", "ဝေဖြိုးအောင်", "စိုးထက်နိုင်", "သန်းဇော်ဦး",
  "မြင့်မိုရ်အောင်", "အောင်ပြည့်စုံ", "ကျော်ဇင်ထက်", "မင်းထက်ကျော်", "သက်ထွန်းအောင်",
  "နေမျိုးထွန်း", "ဇော်ထက်အောင်", "လင်းမြတ်သူ", "ထက်မြတ်အောင်", "ရဲမင်းထွန်း",
  "စိုးရာဇာ", "တင်ထွန်းအောင်", "အောင်နိုင်ဝင်း", "ကျော်သီဟ", "မင်းအောင်ထက်",
  "ဝင်းမြင့်ဦး", "သန်းနိုင်ဦး", "ထွန်းမင်းလတ်", "ဇော်ဝင်းထွန်း", "ပြည့်ဖြိုးမောင်",
  "ကောင်းစည်သူ", "ဟိန်းဇော်ထက်", "သူရအောင်", "ဉာဏ်ထက်အောင်", "ရဲလင်းထွန်း",
  "ဝေလင်းအောင်", "စိုးသီဟ", "သန်းထိုက်အောင်", "မြင့်သူရ", "အောင်ခန့်ကျော်",
  "ကျော်မင်းထွန်း", "မင်းသူရိန်", "သက်ဇော်ဦး", "နေထက်လင်း", "ဇော်မင်းဦး",
  "လင်းဇော်ထက်", "ထက်ဝေယံ", "ရဲသူရအောင်", "စိုးဝင်းထွန်း", "တင်ဇော်ဦး",
  "အောင်မျိုးထွန်း", "ကျော်လင်းဦး", "မင်းမြတ်သူ", "ဝင်းထွန်းအောင်", "သန်းအောင်စိုး",
  "ထွန်းဇော်ဦး", "ဇော်သူရ", "ပြည့်စုံအောင်", "ကောင်းမြတ်ကျော်", "ဟိန်းထက်ဇော်",
  "သူရိန်အောင်", "ဉာဏ်ဝင်းထက်", "ရဲမြတ်သူ", "ဝေယံမိုး", "စိုးလင်းထွန်း",
];

// Authentic, natural Burmese female given names (without honorific)
const FEMALE_GIVEN_NAMES = [
  "ခင်စန္ဒာ", "သီတာအေး", "မေသဇင်", "အေးအေးမွန်", "သန္တာစိုး",
  "နှင်းဝတ်ရည်", "ဖြူဖြူသင်း", "စုမြတ်နိုး", "ဝင်းဝင်းမော်", "ခိုင်ဇာလင်း",
  "သင်းသင်းမိုး", "ဆုမြတ်နိုး", "နှင်းပွင့်ဖြူ", "မေမြတ်နိုး", "အေးချမ်းမေ",
  "သဲစုလှိုင်", "ရွှေရည်ဝင်း", "ဖူးပွင့်ဝေ", "ခင်မေသက်", "နွယ်နီဝင်း",
  "ယဉ်မွန်အေး", "ချိုချိုဝင်း", "ဇင်မာထွန်း", "လှိုင်မြတ်မွန်", "ထက်ထက်အောင်",
  "မြတ်နိုးခင်", "ကြည်ပြာဝင်း", "သီရိမောင်", "ဝတ်ရည်ထွန်း", "နန်းခင်မွှေး",
  "အိအိဖြိုး", "စန္ဒာဝင်း", "မေဇင်ထွန်း", "အေးမြတ်သူ", "သဉ္ဇာဝင်း",
  "နှင်းနုဝေ", "ဖြူသင်းခိုင်", "စုစုလှိုင်", "ဝင်းမာလာ", "ခိုင်သဇင်",
  "သင်းရနံ့", "ဆုရည်မွန်", "နှင်းအိဖြူ", "မေဖူးငုံ", "အေးသီတာ",
  "သဲနုဝေ", "ရွှေစင်ဦး", "ဖူးသစ်စံ", "ခင်သီတာ", "နွယ်သာကီ",
  "ယဉ်ယဉ်ထွေး", "ချိုဇင်မာ", "ဇင်သူဇာ", "လှိုင်သဇင်", "ထက်ရည်မွန်",
  "မြတ်သီရိ", "ကြည်ကြည်ဝင်း", "သီရိရတနာ", "ဝတ်မှုန်ရွှေရည်", "နန်းမေသူ",
  "အိမွန်ကျော်", "စန္ဒီထွန်း", "မေသူဇာ", "အေးသန္တာ", "သဉ္ဇာနွယ်",
  "နှင်းယုဝေ", "ဖြူစင်ဝင်း", "စုလတ်ရည်", "ဝင်းပပ", "ခိုင်မာလာ",
  "သင်းမြတ်နိုး", "ဆုပန်ထွာ", "နှင်းသဇင်", "မေရတနာ", "အေးငြိမ်းသူ",
  "သဲသဲမွန်", "ရွှေယမင်း", "ဖူးမြတ်နိုး", "ခင်နှင်းဝေ", "နွယ်နီအေး",
  "ယဉ်မေသူ", "ချိုသဲမွန်", "ဇင်မာလွင်", "လှိုင်ဖူးဝေ", "ထက်အိန္ဒြာ",
  "မြတ်ကေသီ", "ကြည်သာအေး", "သီရိခင်", "ဝတ်ရည်မွန်", "နန်းသီတာ",
  "အိသန္တာ", "စန္ဒာအေး", "မေလှိုင်ဦး", "အေးမွန်သက်", "သဉ္ဇာအေး",
  "နှင်းရည်မွန်", "ဖြူဝင်းလဲ့", "စုမြတ်မွန်", "ဝင်းသီတာ", "ခိုင်နှင်းဝေ",
  "သင်းသင်းအေး", "ဆုမြတ်မွန်", "နှင်းပွင့်ဝေ", "မေသန္တာ", "အေးသက်မွန်",
];

function isMalformedBurmeseName(name: string): boolean {
  const trimmed = (name || "").trim();
  if (!trimmed) return true;
  // Contains whitespace (concatenated two names like "သူရာဦး ဒေါ်ပြည်ပြည်")
  if (/\s/.test(trimmed)) return true;
  // Contains non-Myanmar characters (e.g. Cyrillic "вин" or Latin)
  if (/[^\u1000-\u109F\uAA60-\uAA7F]/.test(trimmed)) return true;
  // Contains honorific in the middle of the string
  if (/.+(ဦး|ဒေါ်|မောင်|ကို)/.test(trimmed) && /(ဒေါ်|မောင်)/.test(trimmed.slice(1))) {
    return true;
  }
  return false;
}

function makeRealisticName(role: "adult" | "student", gender: string | null | undefined, idx: number): string {
  const isFemale = (gender || "").toLowerCase() === "female";
  if (isFemale) {
    const base = FEMALE_GIVEN_NAMES[idx % FEMALE_GIVEN_NAMES.length];
    return role === "student" ? `မ${base}` : `ဒေါ်${base}`;
  }
  const base = MALE_GIVEN_NAMES[idx % MALE_GIVEN_NAMES.length];
  return role === "student" ? `မောင်${base}` : `ဦး${base}`;
}

const CLEAN_ADDRESSES = [
  "အမှတ် (၁၂)၊ ဗိုလ်ချုပ်လမ်း၊ မြို့မရပ်ကွက်၊ တောင်ငူမြို့၊ ပဲခူးတိုင်းဒေသကြီး",
  "အမှတ် (၂၅)၊ ကန်တော်ကြီးလမ်း၊ ရွှေစံတော်ရပ်ကွက်၊ တောင်ငူမြို့၊ ပဲခူးတိုင်းဒေသကြီး",
  "အမှတ် (၈)၊ အောင်မင်္ဂလာလမ်း၊ ဇေယျာသီရိရပ်ကွက်၊ တောင်ငူမြို့၊ ပဲခူးတိုင်းဒေသကြီး",
  "အမှတ် (၃၄)၊ ရန်ကုန်-မန္တလေးလမ်းမကြီး၊ အုတ်တွင်းလမ်းဆုံ၊ တောင်ငူမြို့",
  "အမှတ် (၁၉)၊ ဘုရင့်နောင်လမ်း၊ မင်းကြီးညိုရပ်ကွက်၊ တောင်ငူမြို့",
  "အမှတ် (၄၁)၊ သီရိမင်္ဂလာလမ်း၊ ဆံတော်ရပ်ကွက်၊ တောင်ငူမြို့",
  "အမှတ် (၇)၊ ကျောင်းကြီးလမ်း၊ အမှတ် (၁၅) ရပ်ကွက်၊ တောင်ငူမြို့",
  "အမှတ် (၅၂)၊ ရေတာရှည်လမ်း၊ မြောက်ပိုင်းရပ်ကွက်၊ တောင်ငူမြို့",
];

const CLEAN_OCCUPATIONS = [
  "ကျောင်းဆရာ/ဆရာမ", "အင်ဂျင်နီယာ", "ဆရာဝန်", "ကုန်သည်",
  "စီးပွားရေးလုပ်ငန်းရှင်", "ဘဏ်ဝန်ထမ်း", "အစိုးရဝန်ထမ်း",
  "စာရင်းကိုင်", "စိုက်ပျိုးရေးလုပ်ငန်းရှင်", "ကွန်ပျူတာပညာရှင်",
];

function hasCorruptedText(text: string | null | undefined): boolean {
  if (!text) return false;
  // Mixed Latin/Cyrillic/Arabic inside Myanmar text or known corrupted patterns
  return /[a-zA-Z\u0400-\u04FF\u0600-\u06FF]/.test(text) && /[\u1000-\u109F]/.test(text);
}

async function fixCollection(
  label: string,
  roleType: "adult" | "student",
  findMany: () => Promise<Array<{ id: string; fullName: string; gender: string | null; bio: string | null; address?: string | null }>>,
  updateOne: (id: string, data: { fullName?: string; bio?: string | null; address?: string | null }) => Promise<unknown>,
  offset: number
) {
  const rows = await findMany();
  let fixed = 0;
  let fixedAddr = 0;
  let maleIdx = offset;
  let femaleIdx = offset;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const patch: { fullName?: string; bio?: string | null; address?: string | null } = {};
    if (isMalformedBurmeseName(row.fullName)) {
      const isFemale = (row.gender || "").toLowerCase() === "female";
      const newName = makeRealisticName(roleType, row.gender, isFemale ? femaleIdx++ : maleIdx++);
      patch.fullName = newName;
      if (row.bio) patch.bio = row.bio.replace(row.fullName, newName);
      fixed++;
    }
    if (hasCorruptedText(row.address)) {
      patch.address = CLEAN_ADDRESSES[(i + offset) % CLEAN_ADDRESSES.length];
      fixedAddr++;
    }
    if (Object.keys(patch).length > 0) {
      await updateOne(row.id, patch);
    }
  }
  console.log(`${label}: checked ${rows.length}, fixed ${fixed} names, ${fixedAddr} addresses`);
}

async function main() {
  await fixCollection(
    "Admins",
    "adult",
    () => prisma.admin.findMany({ select: { id: true, fullName: true, gender: true, bio: true, address: true }, orderBy: { createdAt: "asc" } }),
    (id, data) => prisma.admin.update({ where: { id }, data }),
    0
  );

  await fixCollection(
    "Teachers",
    "adult",
    () => prisma.teacher.findMany({ select: { id: true, fullName: true, gender: true, bio: true, address: true }, orderBy: { createdAt: "asc" } }),
    (id, data) => prisma.teacher.update({ where: { id }, data }),
    17
  );

  await fixCollection(
    "Students",
    "student",
    () => prisma.student.findMany({ select: { id: true, fullName: true, gender: true, bio: true, address: true }, orderBy: { createdAt: "asc" } }),
    (id, data) => prisma.student.update({ where: { id }, data }),
    33
  );

  await fixCollection(
    "Parents",
    "adult",
    () => prisma.parent.findMany({ select: { id: true, fullName: true, gender: true, bio: true, address: true }, orderBy: { createdAt: "asc" } }),
    (id, data) => prisma.parent.update({ where: { id }, data }),
    51
  );

  await fixCollection(
    "Drivers",
    "adult",
    () => prisma.driver.findMany({ select: { id: true, fullName: true, gender: true, bio: true, address: true }, orderBy: { createdAt: "asc" } }),
    (id, data) => prisma.driver.update({ where: { id }, data }),
    67
  );

  // Also refresh parent bios that have corrupted occupation text
  const parents = await prisma.parent.findMany({
    select: { id: true, fullName: true, bio: true, children: { select: { fullName: true }, take: 1 } },
  });
  let bioUpdated = 0;
  for (let i = 0; i < parents.length; i++) {
    const parent = parents[i];
    if (parent.bio && (parent.bio.includes("works as") || hasCorruptedText(parent.bio))) {
      const occ = CLEAN_OCCUPATIONS[i % CLEAN_OCCUPATIONS.length];
      const childPart = parent.children[0] ? `Parent of ${parent.children[0].fullName}. ` : "";
      const cleanBio = `${childPart}${parent.fullName} (${occ})`;
      await prisma.parent.update({ where: { id: parent.id }, data: { bio: cleanBio } });
      bioUpdated++;
    }
  }
  console.log(`Updated ${bioUpdated} parent bios with clean Myanmar occupations.`);
}

main()
  .catch((err) => {
    console.error("Failed to fix Burmese names:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
