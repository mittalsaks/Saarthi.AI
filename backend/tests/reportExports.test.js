const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { createApp } = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { buildReport, toFlatEntriesCSV } = require('../src/services/reportService');
const {
  getAgingBucket,
  findOldestUnpaidCredit,
  computeCustomerAging,
  toUdhaarAgingCSV,
} = require('../src/services/udhaarAgingService');
const {
  flagEntries,
  toFlaggedEntriesCSV,
} = require('../src/services/flaggedEntriesService');
const Entry = require('../src/models/Entry');
const UdhaarCustomer = require('../src/models/UdhaarCustomer');
const UdhaarTransaction = require('../src/models/UdhaarTransaction');

describe('Power BI Flat CSV Reports', () => {
  describe('toFlatEntriesCSV (Pure Function)', () => {
    test('produces single header row and plain numeric amount column', () => {
      const report = buildReport(
        [
          { type: 'sale', amount: 3000, category: 'Groceries, Special', description: 'Bought "apples"', date: '2026-06-01' },
          { type: 'expense', amount: 150.5, category: 'Rent', description: 'Shop rent', date: '2026-06-02' },
        ],
        '2026-06-01',
        '2026-06-02'
      );

      const csv = toFlatEntriesCSV(report);
      const lines = csv.split('\n');

      // Exactly 3 lines: 1 header + 2 data rows
      expect(lines.length).toBe(3);
      expect(lines[0]).toBe('date,type,category,amount,description');

      // No currency symbols or thousand separators
      expect(csv).not.toContain('₹');
      expect(lines[1]).toContain('2026-06-01,sale,"Groceries, Special",3000.00,"Bought ""apples"""');
      expect(lines[2]).toContain('2026-06-02,expense,Rent,150.50,Shop rent');
    });

    test('handles empty entries list with only the header row', () => {
      const report = buildReport([], '2026-06-01', '2026-06-02');
      const csv = toFlatEntriesCSV(report);
      expect(csv).toBe('date,type,category,amount,description');
    });
  });

  describe('udhaarAgingService (Pure Logic)', () => {
    test('getAgingBucket assigns correct buckets', () => {
      expect(getAgingBucket(0)).toBe('0-30');
      expect(getAgingBucket(30)).toBe('0-30');
      expect(getAgingBucket(31)).toBe('31-60');
      expect(getAgingBucket(60)).toBe('31-60');
      expect(getAgingBucket(61)).toBe('61-90');
      expect(getAgingBucket(90)).toBe('61-90');
      expect(getAgingBucket(91)).toBe('90+');
      expect(getAgingBucket(150)).toBe('90+');
    });

    test('findOldestUnpaidCredit locates oldest credit not covered by FIFO payments', () => {
      const txs = [
        { type: 'credit', amount: 500, date: new Date('2026-01-01') },
        { type: 'credit', amount: 300, date: new Date('2026-02-01') },
        { type: 'payment', amount: 500, date: new Date('2026-02-15') },
      ];

      // Payment covers the 500 Jan 1 credit, so oldest unpaid credit is Feb 1
      const oldest = findOldestUnpaidCredit(txs);
      expect(oldest.amount).toBe(300);
      expect(oldest.date.toISOString().slice(0, 10)).toBe('2026-02-01');
    });

    test('findOldestUnpaidCredit identifies partially unpaid older credit', () => {
      const txs = [
        { type: 'credit', amount: 500, date: new Date('2026-01-01') },
        { type: 'credit', amount: 300, date: new Date('2026-02-01') },
        { type: 'payment', amount: 200, date: new Date('2026-02-15') },
      ];

      // Payment only covers 200 of Jan 1 credit, so Jan 1 is still oldest unpaid
      const oldest = findOldestUnpaidCredit(txs);
      expect(oldest.amount).toBe(500);
      expect(oldest.date.toISOString().slice(0, 10)).toBe('2026-01-01');
    });

    test('computeCustomerAging skips customers with balance <= 0', () => {
      const customer = { _id: 'cust-1', name: 'Ramesh', phone: '9999999999' };
      const settledTxs = [
        { type: 'credit', amount: 500, date: new Date('2026-01-01') },
        { type: 'payment', amount: 500, date: new Date('2026-01-15') },
      ];
      expect(computeCustomerAging(customer, settledTxs)).toBeNull();

      const overpaidTxs = [
        { type: 'credit', amount: 500, date: new Date('2026-01-01') },
        { type: 'payment', amount: 600, date: new Date('2026-01-15') },
      ];
      expect(computeCustomerAging(customer, overpaidTxs)).toBeNull();
    });

    test('computeCustomerAging buckets correctly based on asOfDate', () => {
      const customer = { _id: 'cust-2', name: 'Suresh', phone: '9888888888' };
      const txs = [{ type: 'credit', amount: 1000, date: new Date('2026-05-01T00:00:00Z') }];

      // 45 days later -> 31-60 bucket
      const asOf45 = new Date('2026-06-15T00:00:00Z');
      const result = computeCustomerAging(customer, txs, asOf45);

      expect(result).toEqual({
        customerId: 'cust-2',
        customerName: 'Suresh',
        phone: '9888888888',
        balanceOwed: 1000,
        oldestUnpaidDate: '2026-05-01',
        daysOutstanding: 45,
        agingBucket: '31-60',
      });
    });

    test('toUdhaarAgingCSV outputs flat format without currency symbol', () => {
      const records = [
        {
          customerId: 'c1',
          customerName: 'Kumar, A.',
          phone: '9876543210',
          balanceOwed: 2500,
          oldestUnpaidDate: '2026-04-01',
          daysOutstanding: 75,
          agingBucket: '61-90',
        },
      ];

      const csv = toUdhaarAgingCSV(records);
      const lines = csv.split('\n');
      expect(lines.length).toBe(2);
      expect(lines[0]).toBe('customerId,customerName,phone,balanceOwed,oldestUnpaidDate,daysOutstanding,agingBucket');
      expect(lines[1]).toBe('c1,"Kumar, A.",9876543210,2500.00,2026-04-01,75,61-90');
      expect(csv).not.toContain('₹');
    });
  });

  describe('flaggedEntriesService (Pure Logic)', () => {
    test('flags weekend entries', () => {
      // 2026-06-06 is Saturday. Use 20 entries so top 5% cutoff only selects the single 1000 amount
      const entries = [
        { type: 'sale', amount: 1000, category: 'general', description: 'Top sale', date: new Date('2026-06-08T00:00:00Z') },
        { type: 'sale', amount: 100, category: 'general', description: 'Weekend sale', date: new Date('2026-06-06T00:00:00Z') },
        ...Array.from({ length: 18 }, (_, i) => ({
          type: 'sale',
          amount: 50,
          category: 'general',
          description: `Weekday ${i}`,
          date: new Date('2026-06-08T00:00:00Z'),
        })),
      ];

      const flagged = flagEntries(entries);
      const weekendOnly = flagged.filter((e) => e.flagReason === 'weekend');
      expect(weekendOnly.length).toBe(1);
      expect(weekendOnly[0].date).toBe('2026-06-06');
    });

    test('flags round amounts >= 500', () => {
      const entries = [
        { type: 'sale', amount: 500, category: 'general', description: 'Round 500', date: new Date('2026-06-08T00:00:00Z') },
        { type: 'sale', amount: 1000, category: 'general', description: 'Round 1000', date: new Date('2026-06-08T00:00:00Z') },
        { type: 'sale', amount: 400, category: 'general', description: 'Round 400 (too small)', date: new Date('2026-06-08T00:00:00Z') },
        { type: 'sale', amount: 550, category: 'general', description: 'Not round', date: new Date('2026-06-08T00:00:00Z') },
      ];

      // Note: in this 4-entry set, top 5% is Math.ceil(4 * 0.05) = 1 entry (1000)
      const flagged = flagEntries(entries);
      const reasonsByAmount = Object.fromEntries(flagged.map((e) => [e.amount, e.flagReason]));

      expect(reasonsByAmount[500]).toBe('round-amount');
      expect(reasonsByAmount[1000]).toContain('round-amount');
      expect(reasonsByAmount[400]).toBeUndefined();
      expect(reasonsByAmount[550]).toBeUndefined();
    });

    test('combines multiple flags with pipe delimiter', () => {
      // 2026-06-07 is Sunday, amount 2000 is round and highest in set
      const entries = [
        { type: 'sale', amount: 2000, category: 'general', description: 'Big weekend', date: new Date('2026-06-07T00:00:00Z') },
        { type: 'sale', amount: 100, category: 'general', description: 'Small Monday', date: new Date('2026-06-08T00:00:00Z') },
      ];

      const flagged = flagEntries(entries);
      expect(flagged.length).toBe(1);
      // Contains weekend, round-amount, and top-5-percent separated by |
      expect(flagged[0].flagReason).toBe('weekend|round-amount|top-5-percent');
      expect(flagged[0].flagReason).not.toContain(',');
    });

    test('toFlaggedEntriesCSV renders flat structure', () => {
      const flagged = [
        {
          date: '2026-06-07',
          type: 'sale',
          category: 'Grocery',
          amount: 500,
          description: 'Round and weekend',
          flagReason: 'weekend|round-amount',
        },
      ];

      const csv = toFlaggedEntriesCSV(flagged);
      const lines = csv.split('\n');
      expect(lines.length).toBe(2);
      expect(lines[0]).toBe('date,type,category,amount,description,flagReason');
      expect(lines[1]).toBe('2026-06-07,sale,Grocery,500.00,Round and weekend,weekend|round-amount');
      expect(csv).not.toContain('₹');
    });
  });

  describe('HTTP API Endpoints (Integration)', () => {
    let mongoServer;
    let app;
    let token;
    let tenantId;
    let userId;

    beforeAll(async () => {
      mongoServer = await MongoMemoryServer.create();
      await connectDB(mongoServer.getUri());
      app = createApp();
    });

    afterAll(async () => {
      await disconnectDB();
      await mongoServer.stop();
    });

    afterEach(async () => {
      const collections = mongoose.connection.collections;
      for (const key of Object.keys(collections)) {
        await collections[key].deleteMany({});
      }
    });

    beforeEach(async () => {
      const res = await request(app).post('/api/auth/register').send({
        shopName: 'Export Test Shop',
        ownerName: 'Export Owner',
        email: `export-${Date.now()}@example.com`,
        password: 'Password123!',
      });
      token = res.body.token;
      tenantId = res.body.tenant.id || res.body.tenant._id;
      userId = res.body.user.id || res.body.user._id;
    });

    describe('GET /api/reports/entries-flat', () => {
      it('requires authentication', async () => {
        const res = await request(app).get('/api/reports/entries-flat?startDate=2026-06-01&endDate=2026-06-05');
        expect(res.status).toBe(401);
      });

      it('rejects invalid date range with 400', async () => {
        const res = await request(app)
          .get('/api/reports/entries-flat?startDate=invalid&endDate=2026-06-05')
          .set('Authorization', `Bearer ${token}`);
        expect(res.status).toBe(400);
      });

      it('returns UTF-8 BOM, text/csv headers, and flat data rows', async () => {
        await Entry.create([
          {
            tenantId,
            createdBy: userId,
            type: 'sale',
            amount: 1500,
            category: 'Groceries',
            description: 'Item 1',
            date: new Date('2026-06-02T10:00:00Z'),
          },
          {
            tenantId,
            createdBy: userId,
            type: 'expense',
            amount: 300,
            category: 'Electricity',
            description: 'Bill',
            date: new Date('2026-06-03T10:00:00Z'),
          },
        ]);

        const res = await request(app)
          .get('/api/reports/entries-flat?format=csv&startDate=2026-06-01&endDate=2026-06-05')
          .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toContain('text/csv');
        expect(res.headers['content-disposition']).toContain('attachment; filename="saarthi-entries-flat-');

        // UTF-8 BOM check
        expect(res.text.charCodeAt(0)).toBe(0xfeff);

        const rawCsv = res.text.slice(1);
        const lines = rawCsv.split('\n');
        expect(lines[0]).toBe('date,type,category,amount,description');
        expect(lines.length).toBe(3);
        expect(lines[1]).toContain('2026-06-02,sale,Groceries,1500.00,Item 1');
        expect(lines[2]).toContain('2026-06-03,expense,Electricity,300.00,Bill');
        expect(rawCsv).not.toContain('₹');
      });
    });

    describe('GET /api/reports/udhaar-aging', () => {
      it('requires authentication', async () => {
        const res = await request(app).get('/api/reports/udhaar-aging?format=csv');
        expect(res.status).toBe(401);
      });

      it('exports aging report for customers with unpaid balance, skipping settled ones', async () => {
        const customerOwing = await UdhaarCustomer.create({
          tenantId,
          createdBy: userId,
          name: 'Mohan Lal',
          phone: '9811111111',
        });

        const customerSettled = await UdhaarCustomer.create({
          tenantId,
          createdBy: userId,
          name: 'Rohan Lal',
          phone: '9822222222',
        });

        // Customer 1: Owes 1200
        await UdhaarTransaction.create({
          tenantId,
          customerId: customerOwing._id,
          createdBy: userId,
          type: 'credit',
          amount: 1200,
          date: new Date('2026-05-01T00:00:00Z'),
        });

        // Customer 2: Owes 0 (Credit 500, Payment 500)
        await UdhaarTransaction.create([
          {
            tenantId,
            customerId: customerSettled._id,
            createdBy: userId,
            type: 'credit',
            amount: 500,
            date: new Date('2026-05-01T00:00:00Z'),
          },
          {
            tenantId,
            customerId: customerSettled._id,
            createdBy: userId,
            type: 'payment',
            amount: 500,
            date: new Date('2026-05-05T00:00:00Z'),
          },
        ]);

        const res = await request(app)
          .get('/api/reports/udhaar-aging?format=csv')
          .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toContain('text/csv');
        expect(res.text.charCodeAt(0)).toBe(0xfeff);

        const rawCsv = res.text.slice(1);
        const lines = rawCsv.split('\n');
        expect(lines[0]).toBe('customerId,customerName,phone,balanceOwed,oldestUnpaidDate,daysOutstanding,agingBucket');
        expect(lines.length).toBe(2); // header + Mohan Lal only
        expect(lines[1]).toContain('Mohan Lal');
        expect(lines[1]).toContain('1200.00');
        expect(rawCsv).not.toContain('Rohan Lal');
        expect(rawCsv).not.toContain('₹');
      });
    });

    describe('GET /api/reports/flagged-entries', () => {
      it('requires authentication', async () => {
        const res = await request(app).get('/api/reports/flagged-entries?startDate=2026-06-01&endDate=2026-06-10');
        expect(res.status).toBe(401);
      });

      it('exports only flagged entries with pipe-delimited reasons', async () => {
        await Entry.create([
          {
            // Sunday (weekend), 1000 (round), top 5%
            tenantId,
            createdBy: userId,
            type: 'sale',
            amount: 1000,
            category: 'Electronics',
            description: 'Phone',
            date: new Date('2026-06-07T10:00:00Z'),
          },
          {
            // Monday, normal 45.50 (unflagged)
            tenantId,
            createdBy: userId,
            type: 'expense',
            amount: 45.5,
            category: 'Snacks',
            description: 'Tea',
            date: new Date('2026-06-08T10:00:00Z'),
          },
        ]);

        const res = await request(app)
          .get('/api/reports/flagged-entries?format=csv&startDate=2026-06-01&endDate=2026-06-10')
          .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toContain('text/csv');
        expect(res.text.charCodeAt(0)).toBe(0xfeff);

        const rawCsv = res.text.slice(1);
        const lines = rawCsv.split('\n');
        expect(lines[0]).toBe('date,type,category,amount,description,flagReason');
        expect(lines.length).toBe(2); // header + 1 flagged entry only
        expect(lines[1]).toContain('2026-06-07,sale,Electronics,1000.00,Phone,weekend|round-amount|top-5-percent');
        expect(rawCsv).not.toContain('Snacks');
        expect(rawCsv).not.toContain('₹');
      });
    });
  });
});
