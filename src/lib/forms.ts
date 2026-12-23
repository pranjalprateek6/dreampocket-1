import { z } from 'zod';
import { formatPaise, parseRupees } from '@shared/money';
import { amountPaise } from '@shared/schemas';

/** A text field holding rupees that validates to whole paise. */
const typedRupees = z.string().transform((text, ctx) => {
  if (text.trim() === '') {
    ctx.addIssue({ code: 'custom', message: 'Enter an amount.' });
    return z.NEVER;
  }
  const paise = parseRupees(text);
  if (paise === null) {
    ctx.addIssue({ code: 'custom', message: 'Enter an amount like 1,500 or 99.50.' });
    return z.NEVER;
  }
  return paise;
});
export const rupeeField = typedRupees.pipe(amountPaise);
/** Administrator fields where ₹0 is a valid choice. */
export const rupeeOrZeroField = typedRupees;

/** A rupee field with an upper limit explained in the message. */
export const rupeeFieldUpTo = (maxPaise: number, message: (max: string) => string) =>
  rupeeField.refine((v) => v <= maxPaise, message(formatPaise(maxPaise)));

/** Paise as the plain text a person would type back in. */
export const paiseToInput = (paise: number) => (paise % 100 ? (paise / 100).toFixed(2) : String(paise / 100));

/** A percentage such as 2.5, kept as whole basis points (250). */
export const percentField = z.string().transform((text, ctx) => {
  const clean = text.trim().replace(/%$/, '');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(clean)) {
    ctx.addIssue({ code: 'custom', message: 'Enter a percentage like 5 or 2.5.' });
    return z.NEVER;
  }
  return Math.round(Number(clean) * 100);
});
export const bpsToInput = (bps: number) => String(bps / 100);

const digits = (text: string) => text.trim().replace(/,/g, '');
/** A whole number typed into a text field. Leave it empty for "no limit" with `optionalWholeField`. */
export const wholeField = z.string().transform((text, ctx) => {
  if (!/^\d{1,9}$/.test(digits(text))) {
    ctx.addIssue({ code: 'custom', message: 'Enter a whole number.' });
    return z.NEVER;
  }
  return Number(digits(text));
});
export const optionalWholeField = z.string().transform((text, ctx) => {
  if (digits(text) === '') return null;
  if (!/^\d{1,9}$/.test(digits(text))) {
    ctx.addIssue({ code: 'custom', message: 'Enter a whole number, or leave this empty for no limit.' });
    return z.NEVER;
  }
  return Number(digits(text));
});
