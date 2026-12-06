import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import {
  parseCsv,
  parseMarketResearchBundleText,
  splitMasterCrmSections,
} from './csvParser.ts';
import {
  cleanPersonName,
  cleanStrictEmail,
  extractMarketingLeads,
  formatReadablePhone,
  leadsToCsv,
  leadsToXlsxBuffer,
} from './leadMarketingSheet.ts';
import {
  buildIntlContentIntelligencePack,
  intlContentPackToCsv,
  intlContentPackToMarkdown,
  intlContentPackToXlsxBuffer,
  sanitizeContentQuote,
} from './intlContentIntelligence.ts';
import {
  createPersonIdentity,
  DEFAULT_SCHEMA_MAPPING,
  normalizeAllSources,
  parseCsvSource,
  parseFlexibleDate,
  scrubPii,
} from './normalizer.ts';
import {
  applyGlobalFilters,
  buildTrackComparison,
  computeKpis,
  computePeriodBreakdown,
  computePersonProfiles,
  DEFAULT_FILTERS,
  DEFAULT_OPPORTUNITY_WEIGHTS,
  evaluateOpportunityWtpAndConfidence,
  scoreOpportunityWithWeights,
} from './metricsEngine.ts';

test('parseCsv handles multi-line quoted cells and escaped double quotes', () => {
  const sample = 'col1,col2,col3\n"line1\n""quoted"" line2",b,c\n1,2,3';
  const rows = parseCsv(sample);
  assert.equal(rows.length, 3);
  assert.equal(rows[1][0], 'line1\n"quoted" line2');
  assert.equal(rows[2][2], '3');
});

test('parseFlexibleDate converts Jalali, Excel serial, and mixed Gregorian dates while preserving source format confidence', () => {
  // 1402/08/17 Jalali -> 2023-11-08
  const j = parseFlexibleDate('۱۴۰۲/۰۸/۱۷ در ۱۱:۰۵ ق٫ظ');
  assert.equal(j.validity, 'valid');
  assert.equal(j.iso, '2023-11-08');
  assert.equal(j.confidence, 'verified');

  // Excel serial 46318 -> 2026-10-23
  const ex = parseFlexibleDate('46318');
  assert.equal(ex.validity, 'valid');
  assert.match(ex.iso ?? '', /^2026-10-/);

  // DD/MM/YYYY
  const eu = parseFlexibleDate('18/10/2026 10:59:18');
  assert.equal(eu.validity, 'valid');
  assert.equal(eu.iso, '2026-10-18');
  assert.equal(eu.confidence, 'verified');

  // Ambiguous CRM_2_MID MDY vs DMY
  const md1 = parseFlexibleDate('2/12/2026 15:13:40', { preferMonthFirst: true });
  assert.equal(md1.iso, '2026-02-12');
  assert.equal(md1.confidence, 'inferred_source_format');
  const md2 = parseFlexibleDate('7/12/2026 20:35:17', { preferMonthFirst: true });
  assert.equal(md2.iso, '2026-07-12');
  assert.equal(md2.confidence, 'inferred_source_format');

  // MM/DD/YY
  const us = parseFlexibleDate('10/31/26');
  assert.equal(us.validity, 'valid');
  assert.equal(us.iso, '2026-10-31');

  // Missing and invalid
  assert.equal(parseFlexibleDate('').validity, 'missing');
  assert.equal(parseFlexibleDate('#ERROR!').validity, 'missing');
  assert.equal(parseFlexibleDate('متن نامعتبر').validity, 'invalid');
});

test('scrubPii redacts emails, phones, and LinkedIn URLs while keeping meaning', () => {
  const text = 'لطفا با test.user@example.com یا ۰۹۱۲۳۴۵۶۷۸۹ تماس بگیرید https://linkedin.com/in/example-user';
  const scrubbed = scrubPii(text);
  assert.equal(scrubbed.includes('test.user@example.com'), false);
  assert.equal(scrubbed.includes('۰۹۱۲۳۴۵۶۷۸۹'), false);
  assert.equal(scrubbed.includes('linkedin.com/in/example-user'), false);
  assert.match(scrubbed, /\[ایمیل-محافظت‌شده\]/);
  assert.match(scrubbed, /\[تلفن-محافظت‌شده\]/);
});

test('createPersonIdentity matches cross-source records with same normalized email or phone without exposing PII', () => {
  const id1 = createPersonIdentity('User@Test.com', '', 'Ali', 'CRM_1_NEW', 5);
  const id2 = createPersonIdentity(' user@test.com ', '09121112233', 'Ali R.', 'CRM_3_OLD', 19);
  assert.equal(id1.personKey, id2.personKey);
  assert.equal(id1.personKey.includes('user@test.com'), false);

  const p1 = createPersonIdentity('', '09121234567', '', 'CRM_1_NEW', 2);
  const p2 = createPersonIdentity('', '+98 912 123 4567', '', 'CRM_2_MID', 8);
  assert.equal(p1.personKey, p2.personKey);
});

test('normalizeAllSources never treats blank payment fields as 0, isolates sparse rows to PERSONA_UNCLASSIFIED, and separates comments', () => {
  const csv = [
    'email,Date,Source,Name,Phone,Subject,Description,Status,User Detail-After call,Total payment,Prepay,Date-pay',
    'a@b.com,2024-05-01,website,Sara,09120001122,جاب آفر,نیاز به مهاجرت کاری,Completed,توضیح مشاور,,,',
    'c@d.com,,website,Reza,,مشاوره مسیر شغلی,سردرگم هستم,,,,,',
    'e@f.com,2024-06-01,website,Nima,,,,,,',
  ].join('\n');

  const input = parseCsvSource(csv, {
    sourceId: 'CRM_3_OLD',
    sourceLabel: 'CRM 3',
    spreadsheetName: 'User-flow',
    sourceUrl: 'snapshot://crm3',
    tabName: 'Main',
    sheetId: '0',
    dataOrigin: 'snapshot',
    retrievedAt: '2026-11-16T00:00:00Z',
    comments: [
      {
        commentId: 'c1',
        sourceId: 'CRM_3_OLD',
        spreadsheetName: 'User-flow',
        tabName: 'Main',
        rowNumber: 2,
        cellRef: 'H2',
        linkedRecordId: null,
        isLinked: false,
        author: 'Fereshteh',
        createdTime: '2024-05-02T10:00:00Z',
        resolved: false,
        content: 'پروپوزال آماده شود',
        replies: [],
        textCategory: 'internal_team_comment',
      },
      {
        commentId: 'c2',
        sourceId: 'CRM_3_OLD',
        spreadsheetName: 'User-flow',
        tabName: 'OtherTab',
        rowNumber: null,
        cellRef: null,
        linkedRecordId: null,
        isLinked: false,
        author: 'Farshad',
        createdTime: '2024-05-03T10:00:00Z',
        resolved: false,
        content: 'کامنت کلی بدون ردیف مشخص',
        replies: [],
        textCategory: 'internal_team_comment',
      },
    ],
  });

  const result = normalizeAllSources([input], DEFAULT_SCHEMA_MAPPING);
  assert.equal(result.records.length, 3);
  // Blank payment stays 'unknown', NOT 'unpaid_or_not_converted' or 0
  assert.equal(result.records[0].paymentStatus, 'unknown');
  assert.equal(result.records[0].paymentAmountNumeric, null);
  assert.equal(result.records[0].linkedComments.length, 1);
  // Missing date stays UNKNOWN period
  assert.equal(result.records[1].dateValidity, 'missing');
  assert.equal(result.records[1].periodId, 'UNKNOWN');
  assert.equal(result.records[1].personaId, 'PERSONA_CAREER_EXPLORER');
  // Sparse record without career-counseling evidence goes to PERSONA_UNCLASSIFIED
  assert.equal(result.records[2].personaId, 'PERSONA_UNCLASSIFIED');
  // Unlinked comment placed in unlinkedComments
  assert.equal(result.unlinkedComments.length, 1);
  assert.equal(result.unlinkedComments[0].commentId, 'c2');
});

test('Real attached CRM CSVs and Market Research bundle validate dates, dedup shifted emails, person profiles, and WTP evidence', () => {
  const root = process.cwd();
  const masterCsv = fs.readFileSync(path.join(root, 'public/assets/aistudio/Master_CRM_415411c5'), 'utf8');
  const midCsv = fs.readFileSync(path.join(root, 'public/assets/aistudio/GoalEarn_User_Data-GoalEarn_de3ef18c.ir'), 'utf8');
  const oldCsv = fs.readFileSync(path.join(root, 'public/assets/aistudio/User-flow-Goalearn_bc82f0d1'), 'utf8');
  const marketText = fs.readFileSync(
    path.join(root, 'public/assets/aistudio/Response___________________________________________________________GoalEarn__00b9d413'),
    'utf8'
  );

  const masterSections = splitMasterCrmSections(parseCsv(masterCsv));
  assert.ok(masterSections.sections.length >= 9, `Expected >=9 sections in Master CRM, got ${masterSections.sections.length}`);

  const normalized = normalizeAllSources([
    parseCsvSource(masterCsv, {
      sourceId: 'CRM_1_NEW',
      sourceLabel: 'CRM 1 (سال اخیر)',
      spreadsheetName: 'Master CRM',
      sourceUrl: 'snapshot://Master_CRM',
      tabName: 'Master',
      sheetId: '0',
      dataOrigin: 'snapshot',
      retrievedAt: '2026-11-16T00:00:00Z',
    }),
    parseCsvSource(midCsv, {
      sourceId: 'CRM_2_MID',
      sourceLabel: 'CRM 2 (۲ سال اخیر)',
      spreadsheetName: 'GoalEarn User Data',
      sourceUrl: 'snapshot://GoalEarn_User_Data',
      tabName: 'GoalEarn.ir',
      sheetId: '0',
      dataOrigin: 'snapshot',
      retrievedAt: '2026-11-16T00:00:00Z',
    }),
    parseCsvSource(oldCsv, {
      sourceId: 'CRM_3_OLD',
      sourceLabel: 'CRM 3 (۲ تا ۴ سال پیش)',
      spreadsheetName: 'User-flow-Goalearn',
      sourceUrl: 'snapshot://User_flow',
      tabName: 'User Flow',
      sheetId: '0',
      dataOrigin: 'snapshot',
      retrievedAt: '2026-11-16T00:00:00Z',
    }),
  ]);

  const kpis = computeKpis(normalized.records);
  assert.ok(kpis.totalRawRecords > 900, `Expected >900 raw records, got ${kpis.totalRawRecords}`);
  assert.ok(kpis.uniquePeople > 600 && kpis.uniquePeople < kpis.totalRawRecords);
  assert.ok(kpis.paidCount + kpis.partialPaidCount >= 4);

  // Task 2: CRM_2_MID row 468 & row 514 preserve rawDate and resolve MDY
  const r468 = normalized.records.find((r) => r.recordId === 'CRM_2_MID:468');
  const r514 = normalized.records.find((r) => r.recordId === 'CRM_2_MID:514');
  assert.equal(r468?.rawDate, '2/12/2026 15:13:40');
  assert.equal(r468?.normalizedDate, '2026-02-12');
  assert.equal(r468?.dateConfidence, 'inferred_source_format');
  assert.equal(r514?.rawDate, '7/12/2026 20:35:17');
  assert.equal(r514?.normalizedDate, '2026-07-12');

  // Task 3: Shifted Master_CRM rows 163/164/165 & 29/30 unify on same personKey + PERSONA_UNCLASSIFIED present
  const r163 = normalized.records.find((r) => r.recordId === 'CRM_1_NEW:163');
  const r164 = normalized.records.find((r) => r.recordId === 'CRM_1_NEW:164');
  const r165 = normalized.records.find((r) => r.recordId === 'CRM_1_NEW:165');
  assert.ok(r163 && r164 && r165);
  assert.equal(r163.personKey, r164.personKey);
  assert.equal(r164.personKey, r165.personKey);
  assert.ok(normalized.records.some((r) => r.personaId === 'PERSONA_UNCLASSIFIED'));

  const profiles = computePersonProfiles(normalized.records);
  assert.equal(profiles.length, kpis.uniquePeople);
  assert.ok(profiles.some((p) => p.isCrossPersonaDuplicate));

  const shiftedRow6 = normalized.records.find((r) => r.recordId === 'CRM_1_NEW:6');
  assert.ok(shiftedRow6, 'Expected CRM_1_NEW:6 record');
  assert.equal(
    shiftedRow6.customerStatements.some((s) => s.text.includes('مهدی اسلامی')),
    false,
    'Person name must not leak into customerStatements on shifted row'
  );

  const periods = computePeriodBreakdown(normalized.records);
  assert.ok(periods.some((p) => p.periodId === 'P1' && p.rawRecords > 100));
  assert.ok(periods.some((p) => p.periodId === 'P2' && p.rawRecords > 100));
  assert.ok(periods.some((p) => p.periodId === 'P3' && p.rawRecords > 100));

  const market = parseMarketResearchBundleText(marketText);
  assert.equal(market.indicators.length, 6);
  assert.equal(market.segments.length, 8);
  assert.equal(market.opportunities.length, 10);
  assert.equal(market.competitors.length, 9);
  assert.equal(market.customerLanguage.length, 5);
  assert.equal(market.bundleJson.current_market_context?.cpi_index_mehr_1405, 761.8);

  // Task 4: Weights 20/15/30/10/15/5/5/0 & WTP evidence quality guardrails
  const opp1 = market.opportunities[0];
  const scoredDefault = scoreOpportunityWithWeights(opp1, DEFAULT_OPPORTUNITY_WEIGHTS);
  assert.equal(scoredDefault.weightedScore, 86.5);
  assert.equal(scoredDefault.verdictCode, 'PRIORITIZE');

  const wtpAudit = evaluateOpportunityWtpAndConfidence(opp1, normalized.records, DEFAULT_OPPORTUNITY_WEIGHTS);
  assert.equal(wtpAudit.commerciallyValidated, false);
  assert.equal(wtpAudit.originalWeightedScore, 86.5);
  assert.ok(wtpAudit.evidenceAdjustedScore < wtpAudit.originalWeightedScore);

  const trackComp = buildTrackComparison(normalized.records, market);
  assert.equal(trackComp.length, 4);

  const filteredP3 = applyGlobalFilters(normalized.records, { ...DEFAULT_FILTERS, periodId: 'P3' });
  assert.ok(filteredP3.length > 0 && filteredP3.length < normalized.records.length);
});

test('leadMarketingSheet cleans names/phones/emails, merges phone-only duplicates, and writes strict 3-column CSV & text-formatted XLSX', () => {
  assert.equal(cleanStrictEmail(' <User@Example.COM>. '), 'user@example.com');
  assert.equal(cleanStrictEmail('invalid-email'), '');
  assert.equal(formatReadablePhone('+98 912 345 6789'), '09123456789');
  assert.equal(formatReadablePhone('۰۹۱۲۱۱۱۲۲۳۳'), '09121112233');
  assert.equal(cleanPersonName('سارا محمدی'), 'سارا محمدی');
  assert.equal(cleanPersonName('۲۵ تا ۳۰ سال'), '');
  assert.equal(cleanPersonName('test@example.com'), '');
  assert.equal(cleanPersonName('09123456789'), '');
  assert.equal(cleanPersonName('این یک توضیح طولانی درباره مشکل من است، لطفا کمک کنید!'), '');

  const crm2 = parseCsvSource(
    [
      'Timestamp,Email Address,Name,Phone,Status,ایمیل',
      '2/12/2026,sara@example.com,سارا,09120001122,Consultation,',
      '2/13/2026,,سارا محمدی,989120001122,Not Fit,',
      '2/14/2026,,علی رضا,09129998877,Consultation,',
      '2/15/2026,,,09127776655,Consultation,alt@example.com',
    ].join('\n'),
    {
      sourceId: 'CRM_2_MID',
      sourceLabel: 'CRM 2',
      spreadsheetName: 'Mid',
      sourceUrl: 's2',
      tabName: 'Mid',
      sheetId: '0',
      dataOrigin: 'snapshot',
      retrievedAt: '2026-11-18T00:00:00Z',
    }
  );

  // When requireEmail=true, Ali (phone-only) is omitted; Sara's phone-only row merges full name into sara@example.com; alt@example.com in alt column is captured
  const emailOnly = extractMarketingLeads([crm2], {
    requireEmail: true,
    deduplicate: true,
    excludeDisqualified: false,
  });
  assert.equal(emailOnly.stats.exportedCount, 2);
  const sara = emailOnly.leads.find((l) => l.email === 'sara@example.com');
  assert.equal(sara?.name, 'سارا محمدی');
  assert.equal(sara?.phone, '09120001122');
  assert.equal(sara?.isDisqualifiedOrCanceled, false);

  const csv = leadsToCsv(emailOnly.leads, false);
  assert.ok(csv.startsWith('\uFEFF"ایمیل","شماره تماس","نام"'));

  const xlsxBuf = leadsToXlsxBuffer(emailOnly.leads, false);
  const wb = XLSX.read(xlsxBuf, { type: 'buffer' });
  const sheet = wb.Sheets['Email_Marketing_Leads'];
  assert.ok(sheet);
  const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false });
  assert.deepEqual(rows[0], ['ایمیل', 'شماره تماس', 'نام']);
  assert.equal(sheet['B2']?.t, 's');
  assert.equal(sheet['B2']?.v, '09120001122');

  // Verify against all 3 attached real CRM CSVs
  const root = process.cwd();
  const realInputs = [
    parseCsvSource(fs.readFileSync(path.join(root, 'public/assets/aistudio/Master_CRM_415411c5'), 'utf8'), {
      sourceId: 'CRM_1_NEW',
      sourceLabel: 'CRM 1',
      spreadsheetName: 'Master',
      sourceUrl: 's1',
      tabName: 'Master',
      sheetId: '0',
      dataOrigin: 'snapshot',
      retrievedAt: '2026-11-18T00:00:00Z',
    }),
    parseCsvSource(fs.readFileSync(path.join(root, 'public/assets/aistudio/GoalEarn_User_Data-GoalEarn_de3ef18c.ir'), 'utf8'), {
      sourceId: 'CRM_2_MID',
      sourceLabel: 'CRM 2',
      spreadsheetName: 'Mid',
      sourceUrl: 's2',
      tabName: 'Mid',
      sheetId: '0',
      dataOrigin: 'snapshot',
      retrievedAt: '2026-11-18T00:00:00Z',
    }),
    parseCsvSource(fs.readFileSync(path.join(root, 'public/assets/aistudio/User-flow-Goalearn_bc82f0d1'), 'utf8'), {
      sourceId: 'CRM_3_OLD',
      sourceLabel: 'CRM 3',
      spreadsheetName: 'Old',
      sourceUrl: 's3',
      tabName: 'Old',
      sheetId: '0',
      dataOrigin: 'snapshot',
      retrievedAt: '2026-11-18T00:00:00Z',
    }),
  ];

  const realEmailRes = extractMarketingLeads(realInputs, {
    requireEmail: true,
    deduplicate: true,
    excludeDisqualified: false,
  });
  assert.equal(realEmailRes.stats.uniqueEmailLeads, 894);
  assert.equal(realEmailRes.stats.exportedCount, 894);
  assert.equal(realEmailRes.stats.withPhoneInExport, 880);
  assert.equal(realEmailRes.stats.withNameInExport, 889);

  const realAllRes = extractMarketingLeads(realInputs, {
    requireEmail: false,
    deduplicate: true,
    excludeDisqualified: false,
  });
  assert.equal(
    realAllRes.stats.exportedCount,
    realAllRes.stats.uniqueEmailLeads + realAllRes.stats.uniquePhoneOnlyLeads
  );
  assert.equal(realAllRes.leads.some((l) => l.name.includes('@') || l.name.length > 48), false);
});

test('intlContentIntelligence excludes Iran-domestic records, scrubs PII/URLs, fixes UK regex, and exports Markdown + 6-tab XLSX', () => {
  // Quote sanitization strips Drive URLs, emails, and canned survey answers
  assert.equal(
    sanitizeContentQuote('https://drive.google.com/file/d/abc123/view?usp=drive_link'),
    ''
  );
  assert.equal(
    sanitizeContentQuote('بیش از نیمی از چالش ها را به روش خودم و به تنهایی حل میکنم'),
    ''
  );
  const cleaned = sanitizeContentQuote(
    'سلام برای مهاجرت به آلمان با ایمیل user@example.com و رزومه https://drive.google.com/open?id=123 سوال دارم'
  );
  assert.equal(cleaned.includes('user@example.com'), false);
  assert.equal(cleaned.includes('drive.google.com'), false);
  assert.ok(cleaned.includes('مهاجرت به آلمان'));

  const root = process.cwd();
  const normalized = normalizeAllSources([
    parseCsvSource(fs.readFileSync(path.join(root, 'public/assets/aistudio/Master_CRM_415411c5'), 'utf8'), {
      sourceId: 'CRM_1_NEW',
      sourceLabel: 'CRM 1',
      spreadsheetName: 'Master',
      sourceUrl: 's1',
      tabName: 'Master',
      sheetId: '0',
      dataOrigin: 'snapshot',
      retrievedAt: '2026-12-06T00:00:00Z',
    }),
    parseCsvSource(fs.readFileSync(path.join(root, 'public/assets/aistudio/GoalEarn_User_Data-GoalEarn_de3ef18c.ir'), 'utf8'), {
      sourceId: 'CRM_2_MID',
      sourceLabel: 'CRM 2',
      spreadsheetName: 'Mid',
      sourceUrl: 's2',
      tabName: 'Mid',
      sheetId: '0',
      dataOrigin: 'snapshot',
      retrievedAt: '2026-12-06T00:00:00Z',
    }),
    parseCsvSource(fs.readFileSync(path.join(root, 'public/assets/aistudio/User-flow-Goalearn_bc82f0d1'), 'utf8'), {
      sourceId: 'CRM_3_OLD',
      sourceLabel: 'CRM 3',
      spreadsheetName: 'Old',
      sourceUrl: 's3',
      tabName: 'Old',
      sheetId: '0',
      dataOrigin: 'snapshot',
      retrievedAt: '2026-12-06T00:00:00Z',
    }),
  ]);

  const pack = buildIntlContentIntelligencePack(normalized.records, 'strict_international');
  assert.equal(pack.meta.brand, 'goalearnint.com');
  assert.equal(pack.meta.piiStatus, 'anonymized_zero_pii');
  assert.ok(pack.meta.excludedIranDomesticRecords >= 100);
  assert.ok(pack.meta.analyzedRecords >= 350 && pack.meta.analyzedRecords < 500);
  // Zero Iran-domestic persona in the pack
  assert.equal(
    pack.personas.some((p) => p.personaId === 'PERSONA_DOMESTIC_CAREER_SWITCHER'),
    false
  );
  // Zero Iran-domestic need tag in the needs list
  assert.equal(
    pack.needs.some((n) => n.need === 'یافتن شغل و استخدام تخصصی در ایران'),
    false
  );
  // Zero Drive URLs or raw emails in verbatim questions
  assert.equal(
    pack.verbatimQuestions.some((q) => /drive\.google\.com|@[a-z0-9.-]+\.[a-z]{2,}/i.test(q.text)),
    false
  );
  // UK destination should NOT be inflated by Persian word "انگلیسی"
  const uk = pack.destinations.find((d) => d.regionId === 'DEST_UK');
  assert.ok(!uk || uk.mentionCount < 15, `Expected UK mentions < 15, got ${uk?.mentionCount}`);

  // Markdown export checks
  const md = intlContentPackToMarkdown(pack);
  assert.ok(md.includes('goalearnint.com'));
  assert.ok(md.includes('ماتریس چالش‌ها، دردها و قلاب‌های تولید محتوا'));
  assert.equal(/@[a-z0-9.-]+\.[a-z]{2,}/i.test(md), false);

  // CSV export checks
  const csv = intlContentPackToCsv(pack);
  assert.ok(csv.startsWith('\uFEFF"نوع رکورد"'));

  // 6-tab XLSX export checks (Google Sheets ready)
  const xlsxBuf = intlContentPackToXlsxBuffer(pack);
  const wb = XLSX.read(xlsxBuf, { type: 'buffer' });
  assert.deepEqual(wb.SheetNames, [
    '1_Summary_Markets',
    '2_Personas_Segments',
    '3_Pain_Points_Hooks',
    '4_Customer_FAQ_Bank',
    '5_Verbatim_Voice',
    '6_Content_Pillars',
  ]);
});


