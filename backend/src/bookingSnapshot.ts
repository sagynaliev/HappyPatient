import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { calculateVisitCost, PricingRule, resolvePricingRule } from './pricing';

type Place = { office?:string|null; city?:string|null; clinicName?:string|null; streetAddress?:string|null; officeNumber?:string|null };
export const placeSnapshot = (doctor: Place): Prisma.InputJsonObject => ({ office:doctor.office??null, city:doctor.city??null, clinicName:doctor.clinicName??null, streetAddress:doctor.streetAddress??null, officeNumber:doctor.officeNumber??null });
export function visitPlaceSnapshot(value: Prisma.JsonValue|null|undefined, fallback: Place): Place {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Place : fallback;
}
export async function bookingSnapshot(doctor: Place & {id:string;categoryId:string;consultationFee:number|null}, type:string, at = new Date(), db: Pick<typeof prisma,'pricingRule'> = prisma) {
  const rules = await db.pricingRule.findMany({where:{kind:'visit',active:true,effectiveFrom:{lte:at},OR:[{effectiveTo:null},{effectiveTo:{gt:at}}]}});
  const rule = resolvePricingRule((rules??[]) as PricingRule[],'visit',at,doctor.id,doctor.categoryId,type);
  return {bookedAt:at,consultationPriceKzt:calculateVisitCost(doctor.consultationFee,rule).consultationKzt,consultationRuleId:rule?.id??null,place:placeSnapshot(doctor)};
}
export const clearBookingSnapshot = {bookedAt:null,consultationPriceKzt:null,consultationRuleId:null,place:Prisma.DbNull};
