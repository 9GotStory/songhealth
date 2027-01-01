// Screenshot content for Feature 012's pages (spec #365; #366's before screenshots), the cases the
// demo dataset lacks. CASE names one, since each needs the runtime in its own state:
//
// - plans-full: the demo dataset's Documents returned to draft and twenty-one synthetic plans in
//   their place, so /about/plans shows a full first page and a second page; the second has a long
//   title, every fifth is superseded, every fourth has no summary and every third no fiscal year.
//   Captured as plans-full-<width> and plans-full-page-2-<width>.
// - people: the demo dataset's Personnel returned to draft and twenty-eight synthetic people in
//   their place: six Leadership, the second and fifth without a picture, and the others in five
//   units, three of them without a unit. Captured as leadership-six-<width> and
//   personnel-many-<width>.
// - leadership-one: one Leadership with a picture and a public contact, and two staff. Captured as
//   leadership-one-<width>.
// - people-long: a first leader without a picture and a second with one, each with a long name,
//   position and unit. Captured as leadership-long-<width> and personnel-long-<width>.
// - people-none: the demo dataset's Personnel returned to draft, so both pages show their empty
//   states. Captured as leadership-none-<width> and personnel-none-<width>.
// - pages: three Basic Pages, one without a summary, one with a title alone and one with related
//   Documents, the second of them superseded; and the demo dataset's `about` returned to draft, so
//   /about shows its sub-pages without its Basic Page. Captured as page-no-summary-<width>,
//   page-title-only-<width>, page-related-<width> and about-no-page-<width>.
// - no-organization (Feature 014 #418): the demo dataset's `organization` Basic Page returned to
//   draft, so /about shows โครงสร้างองค์กร without its page's summary. Captured as
//   about-no-organization-<width>.
// - contact-empty: Office Contact with nothing set and no official channel. Captured as
//   contact-empty-<width>.
// - contact-no-channels: every detail of Office Contact and no official channel. Captured as
//   contact-no-channels-<width>.
// - contact-full (Feature 021 #714): every detail and the three official channels. Captured as
//   contact-full-<width>.
// - contact-telephone (#714): the telephone number alone. Captured as contact-telephone-<width>.
// - contact-no-telephone (#714): every detail and channel but the telephone number. Captured as
//   contact-no-telephone-<width>.
// - contact-long (#714): two telephone numbers, one with an extension, a long address and a long
//   email address without a break. Captured as contact-long-<width>.
//
//   CASE=people scripts/dev-runtime-env.sh node scripts/capture-with-fixtures.ts \
//     scripts/screenshot-fixtures/about-contact-cases.ts <out-dir>

import type { Capture, Fixtures, FixtureKit } from "../capture-with-fixtures.ts";
import { atWidths, caseOf } from "./homepage-widths.ts";

const CASES = [
	"plans-full",
	"people",
	"leadership-one",
	"people-long",
	"people-none",
	"pages",
	"no-organization",
	"contact-empty",
	"contact-no-channels",
	"contact-full",
	"contact-telephone",
	"contact-no-telephone",
	"contact-long",
] as const;

type Case = (typeof CASES)[number];

const which = caseOf(CASES);

const DAY = 24 * 60 * 60 * 1000;

/** The instant `days` days before now. */
const daysAgo = (days: number) => new Date(Date.now() - days * DAY).toISOString();

/** Create an entry of `collection` and publish it, at `publishedAt` when given; returns its id. */
async function published(
	{ admin, helpers }: FixtureKit,
	collection: string,
	input: Parameters<FixtureKit["helpers"]["createSyntheticEntry"]>[2],
	publishedAt?: string,
): Promise<string> {
	const entry = await helpers.createSyntheticEntry(admin, collection, input);
	if (!entry.result.ok) throw new Error(`${collection}: ${helpers.nativeRefusalOf(entry.result)}`);
	await helpers.publishEntryAt(admin, collection, entry.entryId!, publishedAt);
	return entry.entryId!;
}

async function plansFull(kit: FixtureKit): Promise<Capture[]> {
	await kit.borrow("documents");
	const file = await kit.helpers.uploadSyntheticPdf(kit.admin);
	const topics = [
		"แผนปฏิบัติการด้านสาธารณสุขประจำปี",
		"แผนพัฒนาระบบบริการสุขภาพปฐมภูมิ",
		"แผนป้องกันและควบคุมโรคติดต่อในชุมชน",
		"แผนส่งเสริมสุขภาพผู้สูงอายุในพื้นที่",
	];
	for (let index = 0; index < 21; index += 1) {
		const title =
			index === 1
				? "[ตัวอย่าง] แผนยุทธศาสตร์การพัฒนางานสาธารณสุขของเครือข่ายบริการสุขภาพอำเภอสองร่วมกับองค์กรปกครองส่วนท้องถิ่นและภาคประชาชนทุกตำบลระยะห้าปี"
				: `[ตัวอย่าง] ${topics[index % topics.length]} ลำดับที่ ${21 - index}`;
		await published(
			kit,
			"documents",
			{
				slug: kit.helpers.syntheticSlug("shot"),
				data: {
					title,
					file: file.value,
					...(index % 4 === 3
						? {}
						: { summary: "แผนงานและโครงการด้านสุขภาพของเครือข่ายบริการสุขภาพอำเภอสอง" }),
					document_at: daysAgo(index + 2),
					...(index % 3 === 2 ? {} : { fiscal_year: index < 10 ? 2570 : 2569 }),
					...(index % 5 === 4 ? { domain_status: "superseded" } : {}),
				},
				taxonomies: { document_type: ["plan"] },
			},
			daysAgo(index + 1),
		);
	}
	return [
		...atWidths("plans-full", "/about/plans"),
		...atWidths("plans-full-page-2", "/about/plans?page=2"),
	];
}

/** A person's own fields; `picture` names the two colours of a portrait. */
interface Person {
	name: string;
	prefix: string;
	assignment: string;
	unit?: string;
	contact?: string;
	picture?: [from: string, to: string];
	leadership?: number;
}

async function publishPeople(kit: FixtureKit, people: Person[]): Promise<void> {
	await kit.borrow("personnel");
	for (const person of people) {
		await published(kit, "personnel", {
			slug: kit.helpers.syntheticSlug("shot"),
			data: {
				title: person.name,
				prefix: person.prefix,
				current_assignment: person.assignment,
				public_visible: true,
				...(person.unit ? { organizational_unit: person.unit } : {}),
				...(person.contact ? { public_contact: person.contact } : {}),
				...(person.picture
					? { profile_image: { id: await kit.picture(`ภาพ ${person.name}`, ...person.picture) } }
					: {}),
				...(person.leadership ? { leadership_order: person.leadership } : {}),
			},
		});
	}
}

const UNITS = [
	"กลุ่มงานบริหารทั่วไป",
	"กลุ่มงานส่งเสริมสุขภาพและป้องกันควบคุมโรค",
	"กลุ่มงานคุ้มครองผู้บริโภคและเภสัชสาธารณสุข",
	"กลุ่มงานพัฒนาระบบบริการสุขภาพปฐมภูมิ",
	"กลุ่มงานควบคุมโรคไม่ติดต่อและสุขภาพจิต",
];

const GIVEN = ["อรุณี", "ประเสริฐ", "สุนันทา", "วีระพงษ์", "จันทร์เพ็ญ", "ณัฐวุฒิ", "พรทิพย์"];
const FAMILY = ["ศรีสุข", "บุญมา", "แก้วใส", "ทองดี", "สายบัว"];

const PICTURES: Array<[string, string]> = [
	["#bae0cf", "#0b6b57"],
	["#f2d17a", "#bfdcce"],
	["#d1ebde", "#123c33"],
];

async function people(kit: FixtureKit): Promise<Capture[]> {
	const leaders: Person[] = [
		"สาธารณสุขอำเภอสอง",
		"ผู้ช่วยสาธารณสุขอำเภอสอง",
		"ผู้ช่วยสาธารณสุขอำเภอสอง",
		"หัวหน้ากลุ่มงานส่งเสริมสุขภาพและป้องกันควบคุมโรค",
		"หัวหน้ากลุ่มงานคุ้มครองผู้บริโภคและเภสัชสาธารณสุข",
		"หัวหน้ากลุ่มงานบริหารทั่วไป",
	].map((assignment, index) => ({
		name: `[ตัวอย่าง] ${GIVEN[index]} ${FAMILY[index % FAMILY.length]}`,
		prefix: index % 2 === 0 ? "นาย" : "นาง",
		assignment,
		unit: UNITS[index % UNITS.length],
		...(index % 3 === 1 ? {} : { picture: PICTURES[index % PICTURES.length] }),
		...(index % 2 === 0 ? { contact: `โทร 000-000-0000 ต่อ ${101 + index}` } : {}),
		leadership: index + 1,
	}));
	const staff: Person[] = Array.from({ length: 22 }, (_, index) => ({
		name: `[ตัวอย่าง] ${GIVEN[(index + 3) % GIVEN.length]} ${FAMILY[(index + 2) % FAMILY.length]} ${index + 1}`,
		prefix: index % 3 === 0 ? "นางสาว" : index % 3 === 1 ? "นาย" : "นาง",
		assignment: index % 2 === 0 ? "นักวิชาการสาธารณสุขปฏิบัติการ" : "เจ้าพนักงานสาธารณสุขชำนาญงาน",
		// The last three have no unit.
		...(index < 19 ? { unit: UNITS[index % UNITS.length] } : {}),
		...(index % 4 === 0 ? { picture: PICTURES[index % PICTURES.length] } : {}),
		...(index % 5 === 0 ? { contact: `โทร 000-000-0000 ต่อ ${200 + index}` } : {}),
	}));
	await publishPeople(kit, [...leaders, ...staff]);
	return [
		...atWidths("leadership-six", "/about/leadership"),
		...atWidths("personnel-many", "/about/personnel"),
	];
}

async function leadershipOne(kit: FixtureKit): Promise<Capture[]> {
	await publishPeople(kit, [
		{
			name: "[ตัวอย่าง] อรุณี ศรีสุข",
			prefix: "นาง",
			assignment: "สาธารณสุขอำเภอสอง",
			unit: UNITS[0],
			contact: "โทร 000-000-0000 ต่อ 101\nอีเมล director@example.invalid",
			picture: PICTURES[0],
			leadership: 1,
		},
		{
			name: "[ตัวอย่าง] ประเสริฐ บุญมา",
			prefix: "นาย",
			assignment: "นักจัดการงานทั่วไป",
			unit: UNITS[0],
		},
		{
			name: "[ตัวอย่าง] สุนันทา แก้วใส",
			prefix: "นาง",
			assignment: "เภสัชกรชำนาญการ",
			unit: UNITS[2],
		},
	]);
	return atWidths("leadership-one", "/about/leadership");
}

async function peopleLong(kit: FixtureKit): Promise<Capture[]> {
	const long = {
		prefix: "ว่าที่ร้อยตรีหญิง",
		assignment: "นักวิชาการสาธารณสุขชำนาญการพิเศษ รักษาราชการแทนสาธารณสุขอำเภอสอง",
		unit: "กลุ่มงานส่งเสริมสุขภาพ ควบคุมโรค และพัฒนาระบบบริการปฐมภูมิของเครือข่ายสุขภาพอำเภอสอง",
	};
	await publishPeople(kit, [
		{ ...long, name: "[ตัวอย่าง] พรรณพิลาสลักษณ์ วัฒนกุลประเสริฐศักดิ์", leadership: 1 },
		{
			...long,
			name: "[ตัวอย่าง] กัลยาณีรัตนาภรณ์ ศรีสุวรรณพงศ์ไพบูลย์",
			picture: PICTURES[1],
			leadership: 2,
		},
	]);
	return [
		...atWidths("leadership-long", "/about/leadership"),
		...atWidths("personnel-long", "/about/personnel"),
	];
}

async function peopleNone(kit: FixtureKit): Promise<Capture[]> {
	await publishPeople(kit, []);
	return [
		...atWidths("leadership-none", "/about/leadership"),
		...atWidths("personnel-none", "/about/personnel"),
	];
}

async function pages(kit: FixtureKit): Promise<Capture[]> {
	const { helpers, admin, block } = kit;
	const file = await helpers.uploadSyntheticPdf(admin);
	const document = (title: string, extra: Record<string, unknown> = {}) =>
		published(kit, "documents", {
			slug: helpers.syntheticSlug("shot"),
			data: { title, file: file.value, document_at: daysAgo(30), fiscal_year: 2570, ...extra },
			taxonomies: { document_type: ["plan"] },
		});
	const related = [
		await document("[ตัวอย่าง] แผนปฏิบัติการด้านสาธารณสุข ปีงบประมาณ 2570", {
			summary: "แผนงานและโครงการด้านสุขภาพของเครือข่ายบริการสุขภาพอำเภอสอง",
		}),
		await document("[ตัวอย่าง] แผนปฏิบัติการด้านสาธารณสุข ปีงบประมาณ 2569", {
			domain_status: "superseded",
		}),
	];
	const body = [
		block("หลักการ", "h2"),
		block(
			"สำนักงานสาธารณสุขอำเภอสองเผยแพร่ข้อมูลนี้เพื่อให้ประชาชนเข้าใจขั้นตอนการรับบริการและช่องทางการติดต่อ",
		),
	];
	const slugs = {
		"page-no-summary": helpers.syntheticSlug("shot"),
		"page-title-only": helpers.syntheticSlug("shot"),
		"page-related": helpers.syntheticSlug("shot"),
	};
	await published(kit, "pages", {
		slug: slugs["page-no-summary"],
		data: { title: "[ตัวอย่าง] แนวทางการให้บริการประชาชน", body },
	});
	await published(kit, "pages", {
		slug: slugs["page-title-only"],
		data: { title: "[ตัวอย่าง] หน้าที่มีเพียงชื่อเรื่อง" },
	});
	await published(kit, "pages", {
		slug: slugs["page-related"],
		data: {
			title: "[ตัวอย่าง] แผนงานประจำปีของสำนักงาน",
			summary: "สรุปแผนงานประจำปีและเอกสารที่เกี่ยวข้องสำหรับประชาชน",
			body,
		},
		references: { documents: related },
	});
	await kit.borrow("pages", ["about"]);
	return [
		...Object.entries(slugs).flatMap(([name, slug]) => atWidths(name, `/pages/${slug}`)),
		...atWidths("about-no-page", "/about"),
	];
}

async function noOrganization(kit: FixtureKit): Promise<Capture[]> {
	await kit.borrow("pages", ["organization"]);
	return atWidths("about-no-organization", "/about");
}

async function contactEmpty(kit: FixtureKit): Promise<Capture[]> {
	await kit.officeContact({}, {});
	return atWidths("contact-empty", "/contact");
}

const TELEPHONE = { telephone: "054 000 000" };

const OTHER_DETAILS = {
	address: "[ตัวอย่าง] 99 หมู่ 1 ตำบลบ้านกลาง\nอำเภอสอง จังหวัดแพร่ 54120",
	email: "contact@example.invalid",
	opening_hours: "จันทร์–ศุกร์ 08:30–16:30 น.\nเว้นวันหยุดราชการ",
	coordinates: "18.4686, 100.1834",
};

const LINE = { line_url: "https://lin.ee/example" };

const SOCIAL = { facebook: "example.songhealth", youtube: "@example-songhealth" };

async function contactNoChannels(kit: FixtureKit): Promise<Capture[]> {
	await kit.officeContact({ ...TELEPHONE, ...OTHER_DETAILS }, {});
	return atWidths("contact-no-channels", "/contact");
}

async function contactFull(kit: FixtureKit): Promise<Capture[]> {
	await kit.officeContact({ ...TELEPHONE, ...OTHER_DETAILS, ...LINE }, SOCIAL);
	return atWidths("contact-full", "/contact");
}

async function contactTelephone(kit: FixtureKit): Promise<Capture[]> {
	await kit.officeContact(TELEPHONE, {});
	return atWidths("contact-telephone", "/contact");
}

async function contactNoTelephone(kit: FixtureKit): Promise<Capture[]> {
	await kit.officeContact({ ...OTHER_DETAILS, ...LINE }, SOCIAL);
	return atWidths("contact-no-telephone", "/contact");
}

async function contactLong(kit: FixtureKit): Promise<Capture[]> {
	await kit.officeContact(
		{
			...OTHER_DETAILS,
			...LINE,
			telephone: "054 000 000 ต่อ 101, 000 000 0000",
			address:
				"[ตัวอย่าง] อาคารศูนย์ราชการประจำอำเภอ ชั้นที่สอง เลขที่ 999/99 หมู่ที่ 11 ถนนยันตรกิจโกศล ตำบลบ้านกลาง\nอำเภอสอง จังหวัดแพร่ 54120",
			email: "prachasamphan.songhealth.district.office@example-subdomain.example.invalid",
		},
		SOCIAL,
	);
	return atWidths("contact-long", "/contact");
}

const RUNS: Record<Case, (kit: FixtureKit) => Promise<Capture[]>> = {
	"plans-full": plansFull,
	people,
	"leadership-one": leadershipOne,
	"people-long": peopleLong,
	"people-none": peopleNone,
	pages,
	"no-organization": noOrganization,
	"contact-empty": contactEmpty,
	"contact-no-channels": contactNoChannels,
	"contact-full": contactFull,
	"contact-telephone": contactTelephone,
	"contact-no-telephone": contactNoTelephone,
	"contact-long": contactLong,
};

const fixtures: Fixtures = (kit) => RUNS[which](kit);

export default fixtures;
