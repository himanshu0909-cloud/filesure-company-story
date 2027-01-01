export const accounts = (id: string, fy: string, revenue: number, extra: Record<string, unknown> = {}) => ({
  id, form: "Accounts", filed: `${Number(fy.slice(0, 4)) + 1}-10-01`, financial_year: fy,
  unit: "lakhs", revenue, profit: 1, ...extra,
});
export const event = (id: string, form: string, filed: string, extra: Record<string, unknown>) =>
  ({ id, form, filed, financial_year: null, ...extra });
export const dataset = (...filings: unknown[]) => ({ note: "test", company: "Test Co", filings });
