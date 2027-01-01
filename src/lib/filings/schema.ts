import { z } from "zod";

const base = { id: z.string().min(1), filed: z.string().min(1) };
const noYear = { ...base, financial_year: z.null() };
const yearly = { ...base, financial_year: z.string().regex(/^\d{4}-\d{2}$/) };
const amount = z.number().finite();
const count = z.number().int().nonnegative();

// strictObject: an unexpected field fails loudly instead of being dropped.
export const rawFilingSchema = z.discriminatedUnion("form", [
  z.strictObject({ ...noYear, form: z.literal("Incorporation"), directors: z.array(z.string()), capital_inr: count }),
  z.strictObject({ ...yearly, form: z.literal("Accounts"), unit: z.enum(["rupees", "lakhs", "crores"]), revenue: amount.nonnegative(), profit: amount, note: z.string().optional() }),
  z.strictObject({ ...yearly, form: z.literal("Annual return"), shareholders: count }),
  z.strictObject({ ...noYear, form: z.literal("Share allotment"), shares: count.positive(), raised_inr: count }),
  z.strictObject({ ...noYear, form: z.literal("Loan registered"), lender: z.string(), amount_inr: count }),
  z.strictObject({ ...noYear, form: z.literal("Loan repaid"), lender: z.string(), amount_inr: count }),
  z.strictObject({ ...noYear, form: z.literal("Director left"), name: z.string() }),
  z.strictObject({ ...noYear, form: z.literal("Director joined"), name: z.string() }),
]);

export const datasetSchema = z.strictObject({
  note: z.string(),
  company: z.string().min(1),
  filings: z.array(rawFilingSchema),
});

export type RawFiling = z.infer<typeof rawFilingSchema>;
