export interface BillingConfig {
  gstEnabled: boolean;
  gstRate: number;
  gstInclusive: boolean;
  serviceChargeEnabled: boolean;
  serviceChargeRate: number;
  otherChargeLabel: string;
  otherChargeAmount: number;
}

export interface BillBreakdown {
  subtotalInr: number;
  gstEnabled: boolean;
  gstRate: number;
  gstInclusive: boolean;
  gstAmountInr: number;
  serviceChargeRate: number;
  serviceChargeInr: number;
  otherChargeLabel: string;
  otherChargeInr: number;
  grandTotalInr: number;
  baseBeforeTaxInr: number;
}

export function roundInr(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatInr(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(roundInr(num)) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function calculateBill(subtotalRaw: number, config: BillingConfig): BillBreakdown {
  const subtotalInr = Math.max(0, roundInr(subtotalRaw));
  const gstRate = config.gstEnabled ? Math.max(0, Number(config.gstRate) || 0) : 0;
  const serviceChargeRate = config.serviceChargeEnabled
    ? Math.max(0, Number(config.serviceChargeRate) || 0)
    : 0;
  const otherChargeInr =
    config.otherChargeAmount > 0 && config.otherChargeLabel.trim().length > 0
      ? roundInr(config.otherChargeAmount)
      : 0;

  let baseBeforeTaxInr = subtotalInr;
  let gstAmountInr = 0;

  if (config.gstEnabled && gstRate > 0) {
    if (config.gstInclusive) {
      baseBeforeTaxInr = roundInr(subtotalInr / (1 + gstRate / 100));
      gstAmountInr = roundInr(subtotalInr - baseBeforeTaxInr);
    } else {
      gstAmountInr = roundInr((subtotalInr * gstRate) / 100);
    }
  }

  const serviceChargeInr =
    config.serviceChargeEnabled && serviceChargeRate > 0
      ? roundInr((subtotalInr * serviceChargeRate) / 100)
      : 0;

  const grandTotalInr = config.gstInclusive
    ? roundInr(subtotalInr + serviceChargeInr + otherChargeInr)
    : roundInr(subtotalInr + gstAmountInr + serviceChargeInr + otherChargeInr);

  return {
    subtotalInr,
    gstEnabled: config.gstEnabled,
    gstRate,
    gstInclusive: config.gstInclusive,
    gstAmountInr,
    serviceChargeRate,
    serviceChargeInr,
    otherChargeLabel: otherChargeInr > 0 ? config.otherChargeLabel.trim() : '',
    otherChargeInr,
    grandTotalInr,
    baseBeforeTaxInr,
  };
}
