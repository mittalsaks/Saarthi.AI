/**
 * Pure-logic tests for the RAG assistant - no database, no network.
 * (Gemini is replaced by a fake fetch, tools by fakes.)
 */
process.env.GEMINI_API_KEY = 'test_key_not_real';

const { normalize, cosine } = require('../src/services/embeddingService');
const rag = require('../src/services/ragService');

describe('embedding helpers', () => {
  it('normalize returns a unit-length vector', () => {
    const v = normalize([3, 4]);
    expect(Math.hypot(...v)).toBeCloseTo(1, 6);
  });

  it('cosine is 1 for identical, 0 for orthogonal, 0 for length mismatch', () => {
    expect(cosine([1, 2, 3], [1, 2, 3])).toBeCloseTo(1, 6);
    expect(cosine([1, 0], [0, 1])).toBeCloseTo(0, 6);
    expect(cosine([1, 0], [1, 0, 0])).toBe(0);
  });
});

describe('chunk text builders', () => {
  it('renders an entry with date, type, category, amount and note', () => {
    const text = rag.entryToText({
      date: '2026-11-12T10:00:00.000Z',
      type: 'sale',
      category: 'grocery',
      amount: 90,
      description: '2 kg sugar',
    });
    expect(text).toBe('2026-11-12 | Sale | Category: grocery | Rs 90 | Note: 2 kg sugar');
  });

  it('renders an udhaar credit and a payment with the customer name', () => {
    const credit = rag.udhaarTxnToText({ date: '2026-11-01', type: 'credit', amount: 500 }, 'Ramesh');
    const pay = rag.udhaarTxnToText({ date: '2026-11-05', type: 'payment', amount: 200, note: 'cash' }, 'Ramesh');
    expect(credit).toContain('Udhaar given');
    expect(credit).toContain('Customer: Ramesh');
    expect(pay).toContain('payment received');
    expect(pay).toContain('Note: cash');
  });
});

describe('retrieval fallback', () => {
  it('topKByCosine ranks the closest vector first and respects k', () => {
    const chunks = [
      { text: 'far', embedding: [0, 1] },
      { text: 'near', embedding: [1, 0.1] },
      { text: 'mid', embedding: [1, 1] },
    ];
    const top = rag.topKByCosine([1, 0], chunks, 2);
    expect(top.map((c) => c.text)).toEqual(['near', 'mid']);
  });
});

describe('date parsing for tools', () => {
  it('accepts YYYY-MM-DD and makes the end date exclusive next day', () => {
    const s = rag.parseDateInput('2026-11-01');
    const e = rag.parseDateInput('2026-11-01', true);
    expect(e - s).toBe(24 * 60 * 60 * 1000);
  });

  it('rejects anything else', () => {
    expect(rag.parseDateInput('01/11/2026')).toBeNull();
    expect(rag.parseDateInput('yesterday')).toBeNull();
    expect(rag.parseDateInput(undefined)).toBeNull();
  });

  it('the totals tool rejects a bad or oversized range without touching the DB', async () => {
    expect((await rag.toolGetSalesExpenseTotals('t', { startDate: 'x', endDate: 'y' })).error).toBeTruthy();
    expect((await rag.toolGetSalesExpenseTotals('t', { startDate: '2020-01-01', endDate: '2026-01-01' })).error).toMatch(/too long/);
  });
});

describe('prompt building', () => {
  it('numbers the records and includes the question', () => {
    const p = rag.buildUserPrompt('kitna udhaar?', [{ text: 'A' }, { text: 'B' }]);
    expect(p).toContain('[1] A');
    expect(p).toContain('[2] B');
    expect(p).toContain('QUESTION: kitna udhaar?');
  });

  it('says so when nothing was retrieved', () => {
    expect(rag.buildUserPrompt('q', [])).toContain('no matching records');
  });
});

function fakeResponse(body, ok = true, status = 200) {
  return { ok, status, json: async () => body, text: async () => JSON.stringify(body) };
}

describe('generateWithTools (function-calling loop)', () => {
  it('returns plain text answers directly', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(
      fakeResponse({ candidates: [{ content: { parts: [{ text: 'Namaste' }] } }] })
    );
    const out = await rag.generateWithTools({ question: 'hi', records: [], tenantId: 't1', fetchImpl, tools: {} });
    expect(out.answer).toBe('Namaste');
    expect(out.toolsUsed).toEqual([]);
  });

  it('runs a tool, feeds the result back, then returns the final text', async () => {
    const tool = jest.fn().mockResolvedValue({ balanceOwed: 1250 });
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce(
        fakeResponse({
          candidates: [
            { content: { role: 'model', parts: [{ functionCall: { name: 'get_udhaar_balances', args: { customerName: 'Ramesh' } } }] } },
          ],
        })
      )
      .mockResolvedValueOnce(fakeResponse({ candidates: [{ content: { parts: [{ text: 'Ramesh owes Rs 1250' }] } }] }));

    const out = await rag.generateWithTools({
      question: 'Ramesh ka udhaar?',
      records: [],
      tenantId: 'tenant-abc',
      fetchImpl,
      tools: { get_udhaar_balances: tool },
    });

    expect(tool).toHaveBeenCalledWith('tenant-abc', { customerName: 'Ramesh' });
    expect(out.answer).toBe('Ramesh owes Rs 1250');
    expect(out.toolsUsed).toEqual(['get_udhaar_balances']);

    // second request must contain the tool result for the model
    const secondBody = JSON.parse(fetchImpl.mock.calls[1][1].body);
    const last = secondBody.contents[secondBody.contents.length - 1];
    expect(last.parts[0].functionResponse.response.result).toEqual({ balanceOwed: 1250 });
  });

  it('survives a failing or unknown tool by reporting an error to the model', async () => {
    const bad = jest.fn().mockRejectedValue(new Error('db down'));
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce(
        fakeResponse({
          candidates: [{ content: { parts: [{ functionCall: { name: 'get_stock_status', args: {} } }, { functionCall: { name: 'nope', args: {} } }] } }],
        })
      )
      .mockResolvedValueOnce(fakeResponse({ candidates: [{ content: { parts: [{ text: 'Could not check' }] } }] }));

    const out = await rag.generateWithTools({ question: 'q', records: [], tenantId: 't', fetchImpl, tools: { get_stock_status: bad } });
    expect(out.answer).toBe('Could not check');
    const body = JSON.parse(fetchImpl.mock.calls[1][1].body);
    const results = body.contents[body.contents.length - 1].parts.map((p) => p.functionResponse.response.result);
    expect(results[0]).toEqual({ error: 'Tool failed' });
    expect(results[1].error).toMatch(/Unknown tool/);
  });

  it('stops after the maximum number of tool rounds', async () => {
    const loop = fakeResponse({ candidates: [{ content: { parts: [{ functionCall: { name: 'get_stock_status', args: {} } }] } }] });
    const fetchImpl = jest.fn().mockResolvedValue(loop);
    await expect(
      rag.generateWithTools({ question: 'q', records: [], tenantId: 't', fetchImpl, tools: { get_stock_status: async () => ({}) } })
    ).rejects.toThrow(/without producing an answer/);
    expect(fetchImpl).toHaveBeenCalledTimes(4);
  });

  it('throws on Gemini HTTP errors', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(fakeResponse({ error: 'x' }, false, 429));
    await expect(rag.generateWithTools({ question: 'q', records: [], tenantId: 't', fetchImpl, tools: {} })).rejects.toThrow(/429/);
  });
});
