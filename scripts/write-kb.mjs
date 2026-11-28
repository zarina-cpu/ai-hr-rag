import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const files = [
  {
    id: "01-reglament",
    category: "reglament",
    titles: {
      ru: "Внутренний регламент",
      uz: "Ichki reglament",
      en: "Internal regulations",
    },
    body: {
      ru: `# Внутренний регламент ООО «Сафлор»

Документ действует для офиса (Ташкент, Яккасарай, ул. Шахрисабз, 18) и цеха (Ташкент, Яшнабад, ул. Ферганское шоссе, 7). Кабинет сотрудника: hr.saflor.uz.

## График работы

Офис работает с понедельника по пятницу с 09:00 до 18:00. Обед с 13:00 до 14:00.

Цех, смена A: с 08:00 до 17:00. Обеденный перерыв 60 минут внутри смены, время назначает мастер смены.

Цех, смена B: с 17:00 до 02:00. Обеденный перерыв 60 минут внутри смены, время назначает мастер смены.

## Испытательный срок

Испытательный срок составляет 3 месяца. В период испытания удалённая работа не предоставляется.

## Удалённая работа

После окончания испытания сотрудник офиса может взять 1 удалённый день в неделю. Заявку нужно отправить руководителю до четверга 16:00 на ту неделю. Сотрудникам цеха удалённая работа не предусмотрена.

## Опоздания

Об опоздании нужно предупредить руководителя до начала смены. Если в календарном месяце больше 3 опозданий, кадры проводят разговор. Денежных штрафов за опоздание нет.
`,
      uz: `# MChJ «Saflor» ichki reglamenti

Hujjat ofis (Toshkent, Yakkasaroy, Shahrisabz ko‘chasi, 18) va sex (Toshkent, Yashnobod, Farg‘ona yo‘li, 7) uchun amal qiladi. Xodim kabineti: hr.saflor.uz.

## Ish grafigi

Ofis dushanbadan jumagacha 09:00–18:00 ishlaydi. Tushlik 13:00–14:00.

Sex, A smenasi: 08:00–17:00. Tushlik tanaffusi smena ichida 60 daqiqa, vaqtni smena ustasi belgilaydi.

Sex, B smenasi: 17:00–02:00. Tushlik tanaffusi smena ichida 60 daqiqa, vaqtni smena ustasi belgilaydi.

## Sinov muddati

Sinov muddati 3 oy. Sinov davrida masofaviy ish berilmaydi.

## Masofaviy ish

Sinov tugagach ofis xodimi haftada 1 masofaviy kun olishi mumkin. Ariza shu hafta uchun payshanba 16:00 gacha rahbarga yuboriladi. Sex xodimlariga masofaviy ish ko‘zda tutilmagan.

## Kechikish

Kechikish haqida smena boshlanishidan oldin rahbarga xabar beriladi. Kalendar oyida 3 martadan ko‘p kechikish bo‘lsa, kadrlar suhbat o‘tkazadi. Kechikish uchun pul jarimasi yo‘q.
`,
      en: `# Internal regulations of Saflor LLC

This document covers the office (Tashkent, Yakkasaray, Shakhrisabz Street 18) and the mill (Tashkent, Yashnabad, Fergana Highway 7). Employee cabinet: hr.saflor.uz.

## Working hours

The office is open Monday to Friday, 09:00–18:00. Lunch is 13:00–14:00.

Mill shift A: 08:00–17:00. A 60-minute lunch break is taken during the shift; the shift master sets the time.

Mill shift B: 17:00–02:00. A 60-minute lunch break is taken during the shift; the shift master sets the time.

## Probation

Probation lasts 3 months. Remote work is not available during probation.

## Remote work

After probation, an office employee may take 1 remote day per week. The request must be sent to the manager by Thursday 16:00 for that week. Mill staff do not have remote work.

## Lateness

Notify the manager of lateness before the shift starts. More than 3 late arrivals in a calendar month lead to a conversation with HR. There are no cash fines for lateness.
`,
    },
  },
  {
    id: "02-otpusk",
    category: "otpusk",
    titles: {
      ru: "Правила оформления отпуска",
      uz: "Ta’tilni rasmiylashtirish qoidalari",
      en: "Leave request rules",
    },
    body: {
      ru: `# Правила оформления отпуска

Ежегодный оплачиваемый отпуск в ООО «Сафлор» — 21 календарный день в году.

Право на отпуск появляется после 6 месяцев работы. Заявление подаётся за 14 календарных дней до начала отпуска.

Отпуск можно делить на части. Одна часть не короче 14 календарных дней.

Порядок: подпись руководителя, затем кадры оформляют приказ за 3 рабочих дня.

До 10 неиспользованных дней можно перенести заявлением до 31 марта следующего года.

Отпуск без сохранения заработной платы — до 14 календарных дней в году по согласованию с руководителем.

Учебного отпуска в правилах компании нет.
`,
      uz: `# Ta’tilni rasmiylashtirish qoidalari

MChJ «Saflor»da yillik haq to‘lanadigan ta’til — yiliga 21 kalendar kun.

Ta’til huquqi 6 oylik ishdan keyin paydo bo‘ladi. Ariza ta’til boshlanishidan 14 kalendar kun oldin beriladi.

Ta’tilni qismlarga bo‘lish mumkin. Bir qism 14 kalendar kundan qisqa bo‘lmaydi.

Tartib: rahbar imzosi, so‘ng kadrlar 3 ish kuni ichida buyruq rasmiylashtiradi.

Foydalanilmagan kunlardan 10 tasigacha keyingi yil 31 martgacha ariza bilan ko‘chiriladi.

Ish haqi saqlanmaydigan ta’til — yiliga 14 kalendar kungacha, rahbar bilan kelishilganda.

Kompaniya qoidalarida o‘quv ta’tili yo‘q.
`,
      en: `# Leave request rules

Paid annual leave at Saflor LLC is 21 calendar days per year.

Leave entitlement starts after 6 months of work. The application is submitted 14 calendar days before leave starts.

Leave may be split. One part must be at least 14 calendar days.

Order: manager signature, then HR issues the order within 3 working days.

Up to 10 unused days may be carried over by an application filed by 31 March of the following year.

Unpaid leave is up to 14 calendar days per year with manager agreement.

Study leave is not in the company rules.
`,
    },
  },
  {
    id: "03-bolnichny",
    category: "bolnichny",
    titles: {
      ru: "Правила оформления больничного",
      uz: "Kasallik varaqasini rasmiylashtirish",
      en: "Sick leave rules",
    },
    body: {
      ru: `# Правила оформления больничного

О болезни нужно сообщить руководителю и кадрам до 10:00 того же дня.

Листок нетрудоспособности сдаётся в кадры в течение 3 рабочих дней после выхода на работу.

Первые 3 календарных дня компания платит 80% среднего дневного заработка. Дальше бухгалтерия считает выплату по среднему за 12 месяцев.

Без листка нетрудоспособности день идёт как неявка, если день заранее не согласован с руководителем.

Уход за ребёнком оформляется по листку нетрудоспособности. Срок уведомления тот же: до 10:00 того же дня.
`,
      uz: `# Kasallik varaqasini rasmiylashtirish

Kasallik haqida o‘sha kun 10:00 gacha rahbar va kadrlarga xabar beriladi.

Mehnatga layoqatsizlik varaqasi ishga chiqqandan keyin 3 ish kuni ichida kadrlarga topshiriladi.

Dastlabki 3 kalendar kun kompaniya o‘rtacha kunlik ish haqining 80 foizini to‘laydi. Keyingi kunlarni buxgalteriya 12 oylik o‘rtacha asosida hisoblaydi.

Varaqasiz kun, agar rahbar bilan oldindan kelishilmagan bo‘lsa, ishga chiqmaslik hisoblanadi.

Bolaga qarash mehnatga layoqatsizlik varaqasi bo‘yicha rasmiylashtiriladi. Xabar berish muddati xuddi shu: o‘sha kun 10:00 gacha.
`,
      en: `# Sick leave rules

Report illness to the manager and HR by 10:00 the same day.

Submit the incapacity certificate to HR within 3 working days after returning to work.

The company pays 80% of average daily pay for the first 3 calendar days. After that payroll calculates pay from the 12-month average.

Without a certificate the day is an absence unless it was agreed with the manager in advance.

Care for a child is processed with an incapacity certificate. The notice deadline is the same: by 10:00 the same day.
`,
    },
  },
  {
    id: "04-zarplata",
    category: "zarplata",
    titles: {
      ru: "График выплаты зарплаты",
      uz: "Ish haqi to‘lash grafigi",
      en: "Payroll calendar",
    },
    body: {
      ru: `# График выплаты зарплаты

Аванс выплачивается 20-го числа. Зарплата выплачивается 5-го числа.

Если день выплаты выпадает на выходной, деньги перечисляют в предыдущий рабочий день.

Расчётный листок появляется в кабинете hr.saflor.uz в день выплаты.

Сумму выплаты меняет только бухгалтерия.

Ночная надбавка смены B — 20% к часовой ставке с 22:00 до 02:00.

Удержание за форму возможно только по письменному заявлению сотрудника.
`,
      uz: `# Ish haqi to‘lash grafigi

Avans 20-sanasida to‘lanadi. Ish haqi 5-sanasida to‘lanadi.

To‘lov kuni dam olish kuniga to‘g‘ri kelsa, pul oldingi ish kunida o‘tkaziladi.

Hisob-kitob varaqasi to‘lov kuni hr.saflor.uz kabinetida chiqadi.

To‘lov summasini faqat buxgalteriya o‘zgartiradi.

B smenasining tungi ustamasi — soatlik stavkaga 20% (22:00 dan 02:00 gacha).

Forma uchun ushlab qolish faqat xodimning yozma arizasi bilan mumkin.
`,
      en: `# Payroll calendar

The advance is paid on the 20th. Salary is paid on the 5th.

If a payday falls on a rest day, the transfer is made on the previous working day.

The payslip appears in the hr.saflor.uz cabinet on payday.

Only payroll can change the paid amount.

The night premium for shift B is 20% of the hourly rate from 22:00 to 02:00.

A uniform deduction is allowed only with a written employee request.
`,
    },
  },
  {
    id: "05-dress-code",
    category: "dress-code",
    titles: {
      ru: "Дресс-код",
      uz: "Kiyinish tartibi",
      en: "Dress code",
    },
    body: {
      ru: `# Дресс-код ООО «Сафлор»

## Офис

В офисе деловой повседневный вид и закрытая обувь. Спортивные костюмы и шлёпанцы не допускаются.

По пятницам в офисе можно джинсы. Спортивную одежду в пятницу тоже нельзя.

## Цех

В цехе нужна закрытая обувь с жёстким мыском. Волосы собраны. У станков нельзя работать со свободными рукавами и шарфами.

Фартук выдаёт мастер смены.

Пятница правила цеха не смягчает.
`,
      uz: `# MChJ «Saflor» kiyinish tartibi

## Ofis

Ofisda ish kunlik rasmiy kiyim va yopiq poyabzal. Sport kostyumi va shlepantslar mumkin emas.

Juma kunlari ofisda jinsi kiyish mumkin. Sport kiyimi jumada ham mumkin emas.

## Sex

Sexda qattiq burni bo‘lgan yopiq poyabzal kerak. Soch yig‘ilgan bo‘ladi. Dastgoh yonida keng yeng va sharf bilan ishlash mumkin emas.

Fartukni smena ustasi beradi.

Juma sex qoidalarini yumshatmaydi.
`,
      en: `# Saflor LLC dress code

## Office

Office dress is business casual with closed shoes. Tracksuits and flip-flops are not allowed.

On Fridays jeans are allowed in the office. Sportswear is still not allowed on Friday.

## Mill

The mill requires closed shoes with a hard toe. Hair must be tied back. Loose sleeves and scarves are not allowed at the machines.

The shift master issues the apron.

Friday does not relax mill rules.
`,
    },
  },
  {
    id: "06-kontakty",
    category: "kontakty",
    titles: {
      ru: "Контакты отделов",
      uz: "Bo‘limlar kontaktlari",
      en: "Department contacts",
    },
    body: {
      ru: `# Контакты отделов ООО «Сафлор»

Офис: Ташкент, Яккасарай, ул. Шахрисабз, 18.

Кадры: Дилноза Каримова, hr@saflor.uz, +998 71 200 14 21, кабинет 204.

Бухгалтерия: Жасур Рахимов, pay@saflor.uz, +998 71 200 14 22, кабинет 210.

IT: it@saflor.uz, +998 71 200 14 23, кабинет 105.

Охрана: +998 71 200 14 00, пост на входе.

Мастер смены A: Ботир Юлдашев, внутренний 301.

Мастер смены B: Малика Тошпулатова, внутренний 301.

Приёмная: office@saflor.uz, +998 71 200 14 10.
`,
      uz: `# MChJ «Saflor» bo‘limlar kontaktlari

Ofis: Toshkent, Yakkasaroy, Shahrisabz ko‘chasi, 18.

Kadrlar: Dilnoza Karimova, hr@saflor.uz, +998 71 200 14 21, 204-xona.

Buxgalteriya: Jasur Rahimov, pay@saflor.uz, +998 71 200 14 22, 210-xona.

IT: it@saflor.uz, +998 71 200 14 23, 105-xona.

Qo‘riqlash: +998 71 200 14 00, kirishdagi post.

A smenasi ustasi: Botir Yo‘ldoshev, ichki 301.

B smenasi ustasi: Malika Toshpo‘latova, ichki 301.

Qabulxona: office@saflor.uz, +998 71 200 14 10.
`,
      en: `# Saflor LLC department contacts

Office: Tashkent, Yakkasaray, Shakhrisabz Street 18.

HR: Dilnoza Karimova, hr@saflor.uz, +998 71 200 14 21, room 204.

Payroll: Jasur Rakhimov, pay@saflor.uz, +998 71 200 14 22, room 210.

IT: it@saflor.uz, +998 71 200 14 23, room 105.

Security: +998 71 200 14 00, entrance post.

Shift A master: Botir Yuldashev, ext. 301.

Shift B master: Malika Toshpulatova, ext. 301.

Reception: office@saflor.uz, +998 71 200 14 10.
`,
    },
  },
  {
    id: "07-instrukciya-otpusk",
    category: "instrukciya",
    titles: {
      ru: "Инструкция: заявка на отпуск",
      uz: "Yo‘riqnoma: ta’til arizasi",
      en: "Guide: leave request",
    },
    body: {
      ru: `# Инструкция: заявка на отпуск

Заявка оформляется только в кабинете hr.saflor.uz.

1. Войдите в кабинет.
2. Откройте раздел «Отпуск».
3. Укажите даты.
4. Скачайте шаблон заявления и отправьте его на согласование.

Статусы заявки: «у руководителя», «в кадрах», «утверждён».

Если заявка отклонена, причина появляется в карточке заявки. Повторно подать можно через 2 рабочих дня.
`,
      uz: `# Yo‘riqnoma: ta’til arizasi

Ariza faqat hr.saflor.uz kabinetida rasmiylashtiriladi.

1. Kabinetga kiring.
2. «Ta’til» bo‘limini oching.
3. Sanalarni kiriting.
4. Ariza shablonini yuklab oling va kelishuvga yuboring.

Ariza holatlari: «rahbarda», «kadrlarda», «tasdiqlangan».

Ariza rad etilsa, sabab ariza kartochkasida ko‘rinadi. Qayta topshirish 2 ish kunidan keyin mumkin.
`,
      en: `# Guide: leave request

Requests are filed only in the hr.saflor.uz cabinet.

1. Sign in to the cabinet.
2. Open the Leave section.
3. Enter the dates.
4. Download the application template and send it for approval.

Request statuses: “with manager”, “with HR”, “approved”.

If the request is refused, the reason appears on the request card. You may submit again after 2 working days.
`,
    },
  },
  {
    id: "08-instrukciya-spravka",
    category: "instrukciya",
    titles: {
      ru: "Инструкция: справка с места работы",
      uz: "Yo‘riqnoma: ish joyidan ma’lumotnoma",
      en: "Guide: employment certificate",
    },
    body: {
      ru: `# Инструкция: справка с места работы

Справка с места работы готовится за 1 рабочий день.

Справка о доходах готовится за 3 рабочих дня.

Готовый документ можно забрать в кабинете 204 с 15:00 до 17:00 или получить PDF на рабочую почту.

Справку о доходах выдают лично при предъявлении паспорта.
`,
      uz: `# Yo‘riqnoma: ish joyidan ma’lumotnoma

Ish joyidan ma’lumotnoma 1 ish kunida tayyorlanadi.

Daromad to‘g‘risidagi ma’lumotnoma 3 ish kunida tayyorlanadi.

Tayyor hujjatni 204-xonadan 15:00–17:00 oralig‘ida olish yoki ish pochtasiga PDF qilib yuborish mumkin.

Daromad ma’lumotnomasi pasport ko‘rsatilganda shaxsan beriladi.
`,
      en: `# Guide: employment certificate

An employment certificate is ready in 1 working day.

An income certificate is ready in 3 working days.

Collect the document in room 204 from 15:00 to 17:00 or receive a PDF by work email.

An income certificate is issued in person on presentation of a passport.
`,
    },
  },
  {
    id: "09-price-tkani",
    category: "price",
    titles: {
      ru: "Прайс тканей",
      uz: "Mato narxlari",
      en: "Fabric price list",
    },
    body: {
      ru: `# Прайс тканей ООО «Сафлор»

Сатин «Нури», ширина 150 см — 42 000 сум за метр.

Бязь «Пахта», ширина 150 см — 28 000 сум за метр.

Лён «Сафлор», ширина 140 см — 67 000 сум за метр.

Штапель «Роза», ширина 145 см — 31 000 сум за метр.

Отрез продаётся от 1 метра. Опт — от 30 метров, скидка 8%.

Цены с НДС действуют с 1 марта 2026 года до публикации нового прайса.

Сотрудникам скидка 15% в магазине по бейджу. Скидка сотрудника с оптовой скидкой не складывается.
`,
      uz: `# MChJ «Saflor» mato narxlari

Satin «Nuri», kengligi 150 sm — metriga 42 000 so‘m.

Byaz «Paxta», kengligi 150 sm — metriga 28 000 so‘m.

Zig‘ir «Saflor», kengligi 140 sm — metriga 67 000 so‘m.

Shtapel «Roza», kengligi 145 sm — metriga 31 000 so‘m.

Kesma 1 metrdan sotiladi. Opt — 30 metrdan, chegirma 8%.

QQS bilan narxlar 2026-yil 1-martdan yangi prays chiqquncha amal qiladi.

Xodimlarga do‘konda beyj bo‘yicha 15% chegirma. Xodim chegirmasi opt chegirmasi bilan qo‘shilmaydi.
`,
      en: `# Saflor LLC fabric price list

Satin “Nuri”, width 150 cm — 42,000 som per metre.

Calico “Pakhta”, width 150 cm — 28,000 som per metre.

Linen “Saflor”, width 140 cm — 67,000 som per metre.

Staple “Roza”, width 145 cm — 31,000 som per metre.

Cuts are sold from 1 metre. Wholesale starts at 30 metres with an 8% discount.

Prices include VAT and apply from 1 March 2026 until a new price list is published.

Employees get 15% off in the shop with a badge. The employee discount does not stack with the wholesale discount.
`,
    },
  },
  {
    id: "10-price-forma",
    category: "price",
    titles: {
      ru: "Прайс замены формы",
      uz: "Forma almashtirish narxlari",
      en: "Uniform replacement prices",
    },
    body: {
      ru: `# Прайс замены формы

Первый фартук выдаётся бесплатно. Замена фартука — 45 000 сум.

Жилет — 120 000 сум.

Кепка цеха — 25 000 сум.

Удержание стоимости из зарплаты возможно только по письменному заявлению сотрудника.
`,
      uz: `# Forma almashtirish narxlari

Birinchi fartuk bepul beriladi. Fartukni almashtirish — 45 000 so‘m.

Jilet — 120 000 so‘m.

Sex kepkasi — 25 000 so‘m.

Narxni ish haqidan ushlab qolish faqat xodimning yozma arizasi bilan mumkin.
`,
      en: `# Uniform replacement prices

The first apron is issued free. An apron replacement costs 45,000 som.

Vest — 120,000 som.

Mill cap — 25,000 som.

Deducting the cost from salary is allowed only with a written employee request.
`,
    },
  },
  {
    id: "11-pervyy-den",
    category: "onboarding",
    titles: {
      ru: "Первый день",
      uz: "Birinchi kun",
      en: "First day",
    },
    body: {
      ru: `# Первый день в ООО «Сафлор»

К 09:00 придите на ресепшен офиса с паспортом. Адрес офиса: Ташкент, Яккасарай, ул. Шахрисабз, 18.

На ресепшене выдают пропуск и бейдж. Обход офиса или цеха занимает 30 минут.

Встречает Дилноза Каримова, кадры.

Офисным сотрудникам ноутбук выдаёт IT в кабинете 105 до 12:00.

Цеховым сотрудникам спецодежду выдаёт мастер смены. Инструктаж проходит в тот же день. К станку нельзя приступать до подписи в журнале инструктажа.
`,
      uz: `# MChJ «Saflor»da birinchi kun

09:00 ga ofis qabulxonasiga pasport bilan keling. Ofis manzili: Toshkent, Yakkasaroy, Shahrisabz ko‘chasi, 18.

Qabulxonada ruxsatnoma va beyj beriladi. Ofis yoki sex bo‘ylab yurish 30 daqiqa davom etadi.

Kutib oluvchi — Dilnoza Karimova, kadrlar.

Ofis xodimlariga noutbukni IT 105-xonada 12:00 gacha beradi.

Sex xodimlariga maxsus kiyimni smena ustasi beradi. Yo‘riqnoma o‘sha kuni o‘tkaziladi. Yo‘riqnoma jurnaliga imzo qo‘yilmaguncha dastgohga yaqinlashish mumkin emas.
`,
      en: `# First day at Saflor LLC

Arrive at office reception by 09:00 with a passport. Office address: Tashkent, Yakkasaray, Shakhrisabz Street 18.

Reception issues a pass and a badge. The office or mill walkthrough takes 30 minutes.

Dilnoza Karimova from HR meets you.

Office staff receive a laptop from IT in room 105 by 12:00.

Mill staff receive workwear from the shift master. The briefing is the same day. You may not start at a machine until you sign the briefing log.
`,
    },
  },
  {
    id: "12-propusk",
    category: "onboarding",
    titles: {
      ru: "Пропуск",
      uz: "Ruxsatnoma",
      en: "Access pass",
    },
    body: {
      ru: `# Пропуск сотрудника и гостя

Об утере пропуска нужно сообщить охране в тот же день: +998 71 200 14 00, пост на входе.

Новый пропуск сотрудника готовят за 2 рабочих дня.

Если пропуск утерян по вине сотрудника, плата составляет 30 000 сум.

Гостевой пропуск действует 1 день. Руководитель подаёт заявку за 1 рабочий день до визита.
`,
      uz: `# Xodim va mehmon ruxsatnomasi

Ruxsatnoma yo‘qolsa, o‘sha kun qo‘riqlashga xabar beriladi: +998 71 200 14 00, kirishdagi post.

Xodimning yangi ruxsatnomasi 2 ish kunida tayyorlanadi.

Ruxsatnoma xodim aybi bilan yo‘qolsa, to‘lov 30 000 so‘m.

Mehmon ruxsatnomasi 1 kun amal qiladi. Rahbar tashrifdan 1 ish kun oldin ariza beradi.
`,
      en: `# Staff and guest pass

Report a lost pass to security the same day: +998 71 200 14 00, entrance post.

A replacement staff pass is ready in 2 working days.

If the employee caused the loss, the fee is 30,000 som.

A guest pass is valid for 1 day. The manager files a request 1 working day before the visit.
`,
    },
  },
  {
    id: "13-voprosy-po-zarplate",
    category: "zarplata",
    titles: {
      ru: "Вопросы по зарплате",
      uz: "Ish haqi bo‘yicha savollar",
      en: "Pay questions",
    },
    body: {
      ru: `# К кому идти по зарплате

Если в расчётном листке ошибка, напишите на pay@saflor.uz в течение 5 рабочих дней после выплаты.

Руководитель сумму выплаты не меняет.

Кадры правят только табель. Вопросы по сумме и перечислению решает бухгалтерия: Жасур Рахимов, кабинет 210, +998 71 200 14 22.
`,
      uz: `# Ish haqi bo‘yicha kimga murojaat qilish

Hisob-kitob varaqasida xato bo‘lsa, to‘lovdan keyin 5 ish kuni ichida pay@saflor.uz manziliga yozing.

Rahbar to‘lov summasini o‘zgartirmaydi.

Kadrlar faqat tabelni tuzatadi. Summa va o‘tkazma bo‘yicha buxgalteriya javob beradi: Jasur Rahimov, 210-xona, +998 71 200 14 22.
`,
      en: `# Who to contact about pay

If the payslip is wrong, email pay@saflor.uz within 5 working days after payment.

Managers do not change the paid amount.

HR only corrects the timesheet. Amounts and transfers are handled by payroll: Jasur Rakhimov, room 210, +998 71 200 14 22.
`,
    },
  },
];

const root = path.resolve("data/kb");

for (const locale of ["ru", "uz", "en"]) {
  await mkdir(path.join(root, locale), { recursive: true });
  for (const file of files) {
    const fm = [
      "---",
      `title: ${file.titles[locale]}`,
      `category: ${file.category}`,
      `locale: ${locale}`,
      "---",
      "",
      file.body[locale].trim(),
      "",
    ].join("\n");
    await writeFile(path.join(root, locale, `${file.id}.md`), fm, "utf8");
  }
}

console.log(`Wrote ${files.length * 3} knowledge files`);
