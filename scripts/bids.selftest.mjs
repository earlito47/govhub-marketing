// Selftest for the public bid pages' text and category rules.
//
//   node --experimental-strip-types scripts/bids.selftest.mjs   (Node 22+)
//
// Pins src/lib/bids/text.ts (titles, slugs, the em-dash rule) and
// src/lib/bids/categories.ts (which hub a bid lands in) against cases seen in
// the real data on 2026-10-31.
import { BID_REF_SHARDS, bidRefShard, cleanTitle, descriptionParagraphs, nearDuplicate, noEmDash, overlap, slugify, textPrint } from '../src/lib/bids/text.ts';
import { agencyKey, awardsKey } from './bids/awards-key.mjs';
import { CATEGORIES, categorize } from '../src/lib/bids/categories.ts';
import { bidDocuments, classifyDocument, cleanDocumentName } from '../src/lib/bids/documents.ts';
import { dlaOffice, nsnOf, setAsideShort } from '../src/lib/bids/dla.ts';
import { buyerSummary, buyerType } from '../src/lib/bids/buyers.ts';
import { PHASE2_HUBS } from '../src/data/bids/phase2-hubs.ts';
import { STATES } from './insights/lib/slugs.mjs';

let pass = 0;
const fails = [];
const eq = (got, want, msg) =>
  JSON.stringify(got) === JSON.stringify(want) ? pass++ : fails.push(`${msg}\n    got  ${JSON.stringify(got)}\n    want ${JSON.stringify(want)}`);

// ── cleanTitle ───────────────────────────────────────────────────────────
eq(cleanTitle('53--BRACKET,MOUNTING'), 'Bracket, Mounting', 'SAM.gov PSC prefix goes, all caps is recased, comma gets its space');
eq(cleanTitle('6515--Anesthesia Units Amendment 4'), 'Anesthesia Units Amendment 4', 'a four-digit PSC prefix goes too');
eq(cleanTitle('NAVSEA RF AMPLIFIER REPAIR'), 'NAVSEA RF Amplifier Repair', 'known acronyms stay upper case');
eq(cleanTitle('VETERANS AFFAIRS, DEPARTMENT OF / DEPT OF THE NAVY'), 'Veterans Affairs, Department of / Dept of the Navy', 'small words stay lower case inside a recased title');
eq(cleanTitle('Microwave RF Amplifiers'), 'Microwave RF Amplifiers', 'a mixed-case title is left alone');
eq(cleanTitle('Lubbock Isd: E-Rate services requested'), 'Lubbock ISD: E-Rate services requested', 'school district abbreviations are fixed');
eq(cleanTitle('SH 16, Palo Pinto County: Seal Coat'), 'SH 16, Palo Pinto County: Seal Coat', 'a normal state title is untouched');
eq(cleanTitle('Paving project -'), 'Paving project', 'trailing punctuation goes');

// ── slugify ──────────────────────────────────────────────────────────────
eq(slugify('Hays Street Bridge Connections & Eastside (2022 Bond)'), 'hays-street-bridge-connections-and-eastside-2022-bond', 'ampersand becomes "and", punctuation collapses');
eq(slugify('Café Équipement'), 'cafe-equipement', 'accents are folded');

// ── noEmDash ─────────────────────────────────────────────────────────────
eq(noEmDash('systems—one medium-scale'), 'systems, one medium-scale', 'an em dash becomes a comma (check-emdash.mjs fails the build on one)');
eq(noEmDash('dates 2026–2027'), 'dates 2026–2027', 'en dashes in ranges are allowed');
eq(noEmDash(null), null, 'null passes through');

// ── categorize ───────────────────────────────────────────────────────────
eq(categorize('Lubbock ISD: E-Rate services requested (FCC Form 470 no. 270000990)', ['238210', '517111']), ['telecom'], 'E-Rate is telecom whatever its codes say');
eq(categorize('Janitorial Services for City Hall', []), ['janitorial'], 'a title keyword alone places a bid');
eq(categorize('Roof Replacement at Fire Station 3', ['238160']), ['roofing', 'construction'], 'a roofing code is roofing first, then construction');
eq(categorize('Mini split install', ['238220']), ['hvac', 'plumbing', 'construction'], '238220 is both HVAC and plumbing');
eq(categorize('Consulting services', ['541611', '237310']), ['consulting'], 'only the primary code counts; a runner-up guess does not add construction');
eq(categorize('Snowmobile purchase', []), [], '"snow" needs a word boundary');
eq(categorize('Bracket, Mounting', ['332510']), ['metal-products'], 'federal parts land in their manufacturing category');

// ── category slugs ───────────────────────────────────────────────────────
eq(new Set(CATEGORIES.map((c) => c.slug)).size, CATEGORIES.length, 'category slugs are unique');
eq(CATEGORIES.filter((c) => !/^[a-z]+(-[a-z]+)*$/.test(c.slug)).map((c) => c.slug), [], 'category slugs are lowercase-hyphen');

// ── documents ────────────────────────────────────────────────────────────
// Real file names from public_bid_listings().attachment_names, 2026-11-09.
const tagOf = (n) => classifyDocument(n);
eq(cleanDocumentName('Solicitation%20-%20N6893627Q0023.pdf'), 'Solicitation - N6893627Q0023.pdf', 'names are percent-decoded');
eq(cleanDocumentName('100%25 Design.pdf'), '100% Design.pdf', 'an encoded % decodes');
eq(cleanDocumentName('Budget 100% final.pdf'), 'Budget 100% final.pdf', 'a stray % is kept as stored');
eq(cleanDocumentName('Scope — Phase 2.pdf'), 'Scope - Phase 2.pdf', 'no em dash reaches the page');
eq(tagOf('SF30_SPE60827R02010001.PDF'), { tag: 'SF 30', form: true }, 'SF 30 run into the number');
eq(tagOf('C04 SF1442 - 1240LT27Q0025 - Combined SS.pdf'), { tag: 'SF 1442', form: true }, 'SF 1442');
eq(tagOf('A0003 Attachment 12_ SFLLL.pdf'), { tag: 'SF LLL', form: true }, 'SF LLL, the lobbying disclosure');
eq(tagOf('Attachment 4 - Draft DD254.pdf'), { tag: 'DD 254', form: false }, 'DD 254 is the agency\'s form: named, not flagged');
eq(tagOf('Notice of 30 day extension.pdf'), { tag: null, form: false }, 'lower-case "of 30" is not Optional Form 30');
eq(tagOf('2.02c Attachment III - Pricing Worksheet.xlsx'), { tag: 'Pricing sheet', form: true }, 'pricing worksheet');
eq(tagOf('Attachment 1_ScheduleOfServices_HAMMER_DD_FY27.xls'), { tag: 'Pricing sheet', form: true }, 'camel-case schedule of services');
eq(tagOf('Attachment 3 - Past Performance Questionnaire .docx'), { tag: 'Past performance form', form: true }, 'past performance questionnaire');
eq(tagOf('3B.J(2026.11.05)FAR 52.204-24 Representation (Nov. 2021)-4UT0216.pdf'), { tag: 'Reps and certs', form: true }, 'FAR 52.204-24 representation');
eq(tagOf('NSF-XLabsOTASO-AttachmentA-WrittenProposalTemplate.pdf'), { tag: 'Response form', form: true }, 'camel-case proposal template');
eq(tagOf('C04 Attachment 5 WD NM20260028.pdf'), { tag: 'Wage determination', form: false }, 'WD with a state code');
eq(tagOf('PWS Refinishing Floor Services.pdf'), { tag: 'Statement of work', form: false }, 'PWS');
eq(tagOf('1.06 QASP_Microchip IDIQ.pdf'), { tag: null, form: false }, 'a quality assurance plan is not specifications');
eq(tagOf('RPP_Scanner Ultrasonic Ocular_17Oct26 Ammendment 1.pdf'), { tag: 'Amendment', form: false }, 'misspelt amendment');
eq(tagOf('22794379-USAC_FCC_FORM_470_APPLICATION_270000738_CERTIFIED.pdf'), { tag: null, form: false }, 'an E-Rate FCC Form 470 is the applicant\'s, not a vendor form');
eq(bidDocuments(['A.pdf%', 'Wage%20Determination.pdf', 'wage determination.pdf', '']).map((d) => d.name), ['A.pdf%', 'Wage Determination.pdf'], 'decoded duplicates and empty names go');

// ── DLA parts page ───────────────────────────────────────────────────────
eq(nsnOf('The Defense Logistics Agency seeks three cowling units, NSN 1560004897584, for delivery.'), '1560-00-489-7584', 'a 13-digit NSN in the summary is formatted 4-2-3-4');
eq(nsnOf('1630-01-087-0430 (27-R-A942)', 'no NSN here'), '1630-01-087-0430', 'an NSN as the title');
eq(nsnOf('Solicitation SPE7M127Q0182, phone 804-279-3765.'), null, 'a solicitation or phone number is not an NSN');
eq(dlaOffice('Dept of Defense / Defense Logistics Agency / DLA Aviation at Philadelphia, PA / DLA Aviation'), 'DLA Aviation', 'aviation sites group under DLA Aviation');
eq(dlaOffice('Dept of Defense / Defense Logistics Agency / Troop Support Construction & Equipment / DLA Troop Support'), 'DLA Troop Support', 'troop support divisions group');
eq(dlaOffice('Dept of Defense / Defense Logistics Agency / DLA Land and Maritime / x'), 'DLA Land and Maritime', 'land and maritime is not land or maritime');
eq(dlaOffice('Dept of Defense / Defense Logistics Agency / SPRMM1 DLA Mechanicsburg / x'), 'Other DLA offices', 'unknown offices are grouped');
eq(setAsideShort('Small Business Set Aside - Total'), 'Small business', 'total small business');
eq(setAsideShort('Service-Disabled Veteran-Owned Small Business (SDVOSB) Set-Aside (FAR 19.14)'), 'SDVOSB', 'SDVOSB before small business');
eq(setAsideShort('May be set aside for small businesses'), '', '"may be" is not a set-aside');
eq(setAsideShort('No Set aside used'), '', 'none');

// ── Buyer types (hub facts summary, ChatGPT playbook Phase 2) ───────────
// Agency names and jurisdiction values as they were in the data on 2026-12-08.
eq(buyerType('school_district', 'Darlington County Schools'), 'school', 'a school district');
eq(buyerType('school_district', 'Achievement Charter Academy'), 'school', 'charter schools are filed as school districts');
eq(buyerType('municipal', 'Town of Hilton Head Island'), 'city', 'a town');
eq(buyerType('county', 'Lexington County'), 'county', 'a county');
eq(buyerType('state', 'Clemson University'), 'college', '"state" holds universities');
eq(buyerType('state', 'Greenville Technical College'), 'college', 'and colleges');
eq(buyerType('state', 'Department of Public Safety'), 'state-agency', 'the rest of "state" is state agencies');
eq(buyerType('state', 'Chemung County'), null, 'a county the field calls "state" is left out, not guessed');
eq(buyerType('state', 'Florida School for the Deaf and the Blind (FSDB)'), null, 'a school the field calls "state" is left out');
eq(buyerType('state', null), null, 'no agency name: cannot tell a college from an agency');
eq(buyerType('municipal', 'City and County of Denver'), null, 'a city-county is left out');
eq(buyerType('special_district', 'Anoka County Library'), 'library', 'libraries are named');
eq(buyerType('special_district', 'State Fiscal Accountability Authority'), null, 'other special districts are left out (this one is a state agency)');
eq(buyerType('special_district', 'Boston Housing Authority'), null, 'housing authorities are left out');
eq(buyerType('federal', 'Dept of Defense / Dept of the Navy'), 'federal', 'federal');
eq(buyerType('tribal', 'Navajo Nation'), 'tribal', 'tribal');
eq(buyerType(null, 'Los Angeles County'), null, 'no field, no type');

// The 28 open bids on /bids/it-services/south-carolina/ on 2026-12-07, one row per bid.
const sc = [
  ...Array(2).fill(['school_district', 'Horry County Schools']), ...Array(2).fill(['school_district', 'Spartanburg School District Five']), ['school_district', 'Darlington County Schools'],
  ['municipal', 'Town of Hilton Head Island'], ['municipal', 'City of Rock Hill'], ['county', 'Lexington County'],
  ...Array(2).fill(['state', 'University of South Carolina']), ...Array(2).fill(['state', 'Clemson University']), ['state', 'Medical University of South Carolina'],
  ['state', 'Winthrop University'], ['state', 'Coastal Carolina University'], ['state', 'York Technical College'], ['state', 'Greenville Technical College'],
  ['state', 'Trident Technical College'], ['state', 'Horry Georgetown Technical College'],
  ['state', 'Department of Health and Human Services'], ['state', 'Department of Behavioral Health and Developmental Disabilities'], ['state', 'Department of Public Safety'],
  ['state', 'Office of the Adjutant General'], ['state', 'South Carolina Human Affairs Commission'], ['state', 'The Citadel'],
  ...Array(3).fill(['special_district', 'State Fiscal Accountability Authority']),
].map(([jurisdiction, agency]) => ({ jurisdiction, agency }));
eq(sc.length, 28, 'the South Carolina fixture has the hub\'s 28 bids');
eq(buyerSummary(sc), 'Of the 28 open bids, 11 are from colleges and universities, 6 from state agencies, 5 from schools and school districts, 2 from cities and towns, and 1 from a county.', 'the South Carolina IT hub sentence; the 3 mistyped bids are left out');
eq(buyerSummary([{ jurisdiction: 'county', agency: 'Orange County' }, { jurisdiction: 'federal', agency: 'GSA' }]), 'Of the 2 open bids, 1 is from a federal agency and 1 from a county.', 'two kinds: no comma, singular forms, ties in a fixed order');
eq(buyerSummary([{ jurisdiction: 'federal', agency: 'GSA' }, { jurisdiction: 'federal', agency: 'Navy' }]), 'All 2 open bids are from federal agencies.', 'one kind covering every bid');
eq(buyerSummary([{ jurisdiction: 'county', agency: 'Orange County' }]), 'The open bid is from a county.', 'one bid');
eq(buyerSummary([{ jurisdiction: 'county', agency: 'Orange County' }, { jurisdiction: null, agency: 'Clinic' }, { jurisdiction: null, agency: 'Clinic' }]), null, 'under half the bids typed: no sentence');
eq(buyerSummary([]), null, 'no bids: no sentence');

// ── Phase 2 hub list ─────────────────────────────────────────────────────
eq(PHASE2_HUBS.size, 20, 'twenty hubs on the Phase 2 template');
for (const path of PHASE2_HUBS) {
  const [, bids, cat, state, rest] = path.split('/');
  eq(
    bids === 'bids' && CATEGORIES.some((c) => c.slug === cat) && (state === '' || (state in STATES && rest === '')),
    true,
    `${path} is a category or category-in-state hub path`,
  );
}

// ── bidRefShard ──────────────────────────────────────────────────────────
// Pinned: src/pages/404.astro has a copy of this hash. If these change, change
// the copy there too, or the 404 page looks in the wrong file.
eq(BID_REF_SHARDS, 128, '128 bid-refs files');
eq(bidRefShard('270004605'), 47, 'shard of an E-Rate form number');
eq(bidRefShard('36c10f27r0003'), 32, 'shard of a VA solicitation number');
eq(bidRefShard('6895'), 27, 'shard of a short number');

// ── nearDuplicate ('similar-summary') ───────────────────────────────────
// Pairs from one agency in the live data of 2026-12-17. Titles go through
// cleanTitle as on the pages.
const print = (title, summary) => textPrint(cleanTitle(title), summary);
const dup = (a, b) => nearDuplicate(print(...a), print(...b));
eq(
  dup(
    ['BJC Health Care: Rural Health Care services requested (RHC46100025971)', 'BJC Health Care seeks rural health care services in Saint Louis, Missouri, through the Healthcare Connect Fund, for a requested contract period of up to three years.'],
    ['BJC Health Care: Rural Health Care services requested (RHC46100025960)', 'BJC Health Care seeks rural health care services in Saint Louis, Missouri, under the Healthcare Connect Fund, for a requested contract period of up to three years.'],
  ),
  true,
  'a Rural Health Care request per form, reworded: one page',
);
eq(
  dup(
    ['Term Agreement for Individual Lead Service Line Replacement: District 7', 'The City of Chicago seeks a term agreement for individual lead service line replacement in District 7, Chicago.'],
    ['Term Agreement for Individual Lead Service Line Replacement: District 1', 'The City of Chicago seeks a term agreement for individual lead service line replacement in District 1, Chicago.'],
  ),
  true,
  'one contract per district: one page',
);
eq(
  dup(
    ['Prequalification - Annual Contract HVAC Services', 'Palm Beach County Facilities Development & Operations seeks prequalification for annual HVAC services in Palm Beach County, Florida.'],
    ['Prequalification Annual Contract Plumbing Services', 'Palm Beach County Facilities Development & Operations seeks prequalification for annual plumbing services in Palm Beach County, Florida.'],
  ),
  false,
  'HVAC and plumbing prequalifications stay apart',
);
eq(
  dup(
    ['16--FUEL CELL,AIRCRAFT,, IN REPAIR/MODIFICATION OF', 'The Department of the Navy seeks repair or modification of 55 aircraft fuel cells, delivered FOB origin. The flight-critical item requires prior Government source approval, and only previously approved sources have been solicited.'],
    ['61--MOTOR-TACHOMETER GE, IN REPAIR/MODIFICATION OF', 'The Department of the Navy seeks repair or modification of nine GE motor-tachometers, delivered FOB origin. The flight-critical item requires prior government source approval, and only previously approved sources have been solicited.'],
  ),
  false,
  'Navy repairs of different parts stay apart despite the shared boilerplate',
);
eq(
  dup(
    ['Equipment Maintenance and Repair (EMARS) - Mammography (RFR)', 'Los Angeles County Health Services seeks maintenance and repair services for mammography equipment in Los Angeles County, California.'],
    ['Equipment Maintenance and Repair (EMARS) - Dialysis Equipment (RFR)', 'Los Angeles County Health Services seeks maintenance and repair services for dialysis equipment in Los Angeles County, California.'],
  ),
  false,
  'mammography and dialysis equipment repair stay apart',
);
eq(overlap(new Set(['a', 'b']), new Set(['b', 'c'])), 1 / 3, 'overlap is shared over either');
eq(overlap(new Set(), new Set()), 0, 'two empty sets do not match');
eq([...textPrint('X', 'Too short here').phrases], ['too short here'], 'a summary under four words is one phrase');

// The agency's description (descriptionParagraphs) and the past-awards key.
eq(
  descriptionParagraphs('12/10/2026: Site Visit held on 12/8/2026 attendee list posted. ________ 12/7/2026: Solicitation Amendment 0001 posted, revised technical specifications included.').description,
  ['12/10/2026: Site Visit held on 12/8/2026 attendee list posted.', '12/7/2026: Solicitation Amendment 0001 posted, revised technical specifications included.'],
  'a SAM.gov amendment log splits at its underscore rules',
);
eq(descriptionParagraphs('See attached.').description, null, 'a one-line description is left out');
eq(descriptionParagraphs('https://sam.gov/opp/0123456789abcdef0123456789abcdef/view?keywords=a-long-enough-link-to-pass-eighty-chars').description, null, 'a description that is only a link is left out');
eq(descriptionParagraphs('x'.repeat(7995)).descriptionCut, true, 'a description at the source cap is marked as cut');
eq(descriptionParagraphs('The work \u2014 roofing and gutters \u2014 runs ninety days from notice to proceed, with a site visit before bids are due.').description?.[0].includes('\u2014'), false, 'no em dash in a description');
eq(
  descriptionParagraphs('Offers are due 12/21/2026 for solicitation 36C26127Q0197. Contact person is A. Officer, a.officer@va.gov, 650-622-7345 or (509) 527-7230 ext. 12.').description,
  ['Offers are due 12/21/2026 for solicitation 36C26127Q0197. Contact person is A. Officer, (email on the official notice), (phone on the official notice) or (phone on the official notice).'],
  'emails and phone numbers in a description point to the official notice; dates and notice numbers stay',
);
eq(agencyKey('DEPT OF DEFENSE / DEPT OF THE ARMY / US ARMY ENGINEER DISTRICT WALLA WAL'), 'dept of defense / dept of the army', 'the awards key keeps the department and sub-agency');
eq(awardsKey('VETERANS AFFAIRS, DEPARTMENT OF / VETERANS AFFAIRS, DEPARTMENT OF / 248-NETWORK CONTRACT OFFICE 8', '238160'), 'veterans affairs department of / veterans affairs department of|238160', 'the awards key adds a six-digit NAICS code');
eq(awardsKey('DEPT OF DEFENSE / DEPT OF THE ARMY', '2381'), null, 'no awards key without a six-digit NAICS code');

if (fails.length) {
  console.error(`bids selftest: ${fails.length} failed, ${pass} passed\n  - ${fails.join('\n  - ')}`);
  process.exit(1);
}
console.log(`bids selftest: ${pass} passed`);
