import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Document, Packer, Paragraph, TextRun } from "docx";
import * as XLSX from "xlsx";

const kb = path.join(process.cwd(), "data", "kb");
const out = path.join(process.cwd(), "data", "templates");

const policy = [
  ["01-reglament.md", "reglament"],
  ["02-otpusk.md", "otpusk"],
  ["03-bolnichny.md", "bolnichny"],
  ["04-zarplata.md", "zarplata"],
  ["05-dress-code.md", "dress-code"],
  ["07-instrukciya-otpusk.md", "instrukciya-otpusk"],
  ["08-instrukciya-spravka.md", "instrukciya-spravka"],
  ["09-price-tkani.md", "price-tkani"],
  ["10-price-forma.md", "price-forma"],
];

function stripFrontmatter(raw) {
  return raw.replace(/^---[\s\S]*?---\s*/, "").trim();
}

async function toDocx(text) {
  const paragraphs = text.split(/\n+/).map(
    (line) =>
      new Paragraph({
        children: [new TextRun({ text: line.replace(/^#+\s*/, ""), size: 24 })],
        spacing: { after: 160 },
      })
  );
  const doc = new Document({ sections: [{ children: paragraphs }] });
  return Packer.toBuffer(doc);
}

await mkdir(out, { recursive: true });

for (const locale of ["ru", "uz", "en"]) {
  for (const [file, slug] of policy) {
    const raw = await readFile(path.join(kb, locale, file), "utf8");
    const buffer = await toDocx(stripFrontmatter(raw));
    await writeFile(path.join(out, `${slug}-${locale}.docx`), buffer);
  }
}

const schedule = [
  { locale: "ru", department: "Офис", shift: "день", days: "пн–пт", start: "09:00", end: "18:00", lunch: "13:00–14:00", notes: "Яккасарай, ул. Шахрисабз, 18" },
  { locale: "ru", department: "Цех", shift: "A", days: "по графику смены", start: "08:00", end: "17:00", lunch: "60 мин внутри смены", notes: "Яшнабад, Ферганское шоссе, 7; время обеда назначает мастер" },
  { locale: "ru", department: "Цех", shift: "B", days: "по графику смены", start: "17:00", end: "02:00", lunch: "60 мин внутри смены", notes: "ночная надбавка 20% с 22:00 до 02:00" },
  { locale: "ru", department: "Кадры", shift: "день", days: "пн–пт", start: "09:00", end: "18:00", lunch: "13:00–14:00", notes: "каб. 204" },
  { locale: "ru", department: "Бухгалтерия", shift: "день", days: "пн–пт", start: "09:00", end: "18:00", lunch: "13:00–14:00", notes: "каб. 210; выплата аванса 20-го, зарплаты 5-го" },
  { locale: "ru", department: "IT", shift: "день", days: "пн–пт", start: "09:00", end: "18:00", lunch: "13:00–14:00", notes: "каб. 105" },
  { locale: "uz", department: "Ofis", shift: "kun", days: "du–ju", start: "09:00", end: "18:00", lunch: "13:00–14:00", notes: "Yakkasaroy, Shahrisabz 18" },
  { locale: "uz", department: "Sex", shift: "A", days: "smena grafigi", start: "08:00", end: "17:00", lunch: "smena ichida 60 daqiqa", notes: "Yashnobod, Farg‘ona yo‘li, 7" },
  { locale: "uz", department: "Sex", shift: "B", days: "smena grafigi", start: "17:00", end: "02:00", lunch: "smena ichida 60 daqiqa", notes: "tungi ustama 20% 22:00–02:00" },
  { locale: "uz", department: "Kadrlar", shift: "kun", days: "du–ju", start: "09:00", end: "18:00", lunch: "13:00–14:00", notes: "204-xona" },
  { locale: "uz", department: "Buxgalteriya", shift: "kun", days: "du–ju", start: "09:00", end: "18:00", lunch: "13:00–14:00", notes: "210-xona" },
  { locale: "uz", department: "IT", shift: "kun", days: "du–ju", start: "09:00", end: "18:00", lunch: "13:00–14:00", notes: "105-xona" },
  { locale: "en", department: "Office", shift: "day", days: "Mon–Fri", start: "09:00", end: "18:00", lunch: "13:00–14:00", notes: "Yakkasaray, Shakhrisabz 18" },
  { locale: "en", department: "Mill", shift: "A", days: "shift roster", start: "08:00", end: "17:00", lunch: "60 min during shift", notes: "Yashnabad, Fergana Highway 7" },
  { locale: "en", department: "Mill", shift: "B", days: "shift roster", start: "17:00", end: "02:00", lunch: "60 min during shift", notes: "night premium 20% 22:00–02:00" },
  { locale: "en", department: "HR", shift: "day", days: "Mon–Fri", start: "09:00", end: "18:00", lunch: "13:00–14:00", notes: "room 204" },
  { locale: "en", department: "Payroll", shift: "day", days: "Mon–Fri", start: "09:00", end: "18:00", lunch: "13:00–14:00", notes: "room 210; advance on the 20th, salary on the 5th" },
  { locale: "en", department: "IT", shift: "day", days: "Mon–Fri", start: "09:00", end: "18:00", lunch: "13:00–14:00", notes: "room 105" },
];

const staff = [
  { locale: "ru", fullName: "Дилноза Каримова", position: "Специалист по кадрам", department: "Кадры", responsibility: "Отпуска, больничные, справки, пропуска, онбординг", phone: "+998 71 200 14 21", email: "hr@saflor.uz", room: "204" },
  { locale: "ru", fullName: "Жасур Рахимов", position: "Бухгалтер по зарплате", department: "Бухгалтерия", responsibility: "Аванс, зарплата, расчётные листки", phone: "+998 71 200 14 22", email: "pay@saflor.uz", room: "210" },
  { locale: "ru", fullName: "IT-поддержка", position: "Администратор", department: "IT", responsibility: "Доступы и техника в будни", phone: "+998 71 200 14 23", email: "it@saflor.uz", room: "105" },
  { locale: "ru", fullName: "Ботир Юлдашев", position: "Мастер смены A", department: "Цех", responsibility: "Смена A, выдача формы, инструктаж", phone: "внутр. 301", email: "office@saflor.uz", room: "цех" },
  { locale: "ru", fullName: "Малика Тошпулатова", position: "Мастер смены B", department: "Цех", responsibility: "Смена B, выдача формы", phone: "внутр. 301", email: "office@saflor.uz", room: "цех" },
  { locale: "ru", fullName: "Охрана", position: "Пост на входе", department: "Охрана", responsibility: "Пропуска, гостевой доступ", phone: "+998 71 200 14 00", email: "office@saflor.uz", room: "вход" },
  { locale: "uz", fullName: "Dilnoza Karimova", position: "Kadrlar mutaxassisi", department: "Kadrlar", responsibility: "Ta’til, kasallik varaqasi, ma’lumotnoma, ruxsatnoma", phone: "+998 71 200 14 21", email: "hr@saflor.uz", room: "204" },
  { locale: "uz", fullName: "Jasur Rahimov", position: "Ish haqi buxgalteri", department: "Buxgalteriya", responsibility: "Avans, ish haqi, hisob-kitob varaqasi", phone: "+998 71 200 14 22", email: "pay@saflor.uz", room: "210" },
  { locale: "uz", fullName: "IT qo‘llab-quvvatlash", position: "Administrator", department: "IT", responsibility: "Kirish va texnika ish kunlari", phone: "+998 71 200 14 23", email: "it@saflor.uz", room: "105" },
  { locale: "uz", fullName: "Botir Yo‘ldoshev", position: "A smenasi ustasi", department: "Sex", responsibility: "A smenasi, forma, yo‘riqnoma", phone: "ichki 301", email: "office@saflor.uz", room: "sex" },
  { locale: "uz", fullName: "Malika Toshpo‘latova", position: "B smenasi ustasi", department: "Sex", responsibility: "B smenasi, forma", phone: "ichki 301", email: "office@saflor.uz", room: "sex" },
  { locale: "uz", fullName: "Qo‘riqlash", position: "Kirish posti", department: "Qo‘riqlash", responsibility: "Ruxsatnomalar", phone: "+998 71 200 14 00", email: "office@saflor.uz", room: "kirish" },
  { locale: "en", fullName: "Dilnoza Karimova", position: "HR specialist", department: "HR", responsibility: "Leave, sick leave, certificates, passes, onboarding", phone: "+998 71 200 14 21", email: "hr@saflor.uz", room: "204" },
  { locale: "en", fullName: "Jasur Rakhimov", position: "Payroll accountant", department: "Payroll", responsibility: "Advance, salary, payslips", phone: "+998 71 200 14 22", email: "pay@saflor.uz", room: "210" },
  { locale: "en", fullName: "IT support", position: "Administrator", department: "IT", responsibility: "Access and hardware on weekdays", phone: "+998 71 200 14 23", email: "it@saflor.uz", room: "105" },
  { locale: "en", fullName: "Botir Yuldashev", position: "Shift A master", department: "Mill", responsibility: "Shift A, uniforms, briefing", phone: "ext. 301", email: "office@saflor.uz", room: "mill" },
  { locale: "en", fullName: "Malika Toshpulatova", position: "Shift B master", department: "Mill", responsibility: "Shift B, uniforms", phone: "ext. 301", email: "office@saflor.uz", room: "mill" },
  { locale: "en", fullName: "Security", position: "Entrance post", department: "Security", responsibility: "Passes and guest access", phone: "+998 71 200 14 00", email: "office@saflor.uz", room: "entrance" },
];

const book = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(schedule), "schedule");
XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(staff), "staff");
XLSX.writeFile(book, path.join(out, "sotrudniki-i-grafik.xlsx"));

console.log(`Templates written to ${out}`);
