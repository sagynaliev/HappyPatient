import { Icon } from "./Icons";
import "../styles/patientAppointments.css";

export type VisitCostData = {consultationKzt:number|null;totalKzt:number|null;bookedAt?:string;lines?:Array<{kind:'consultation'|'treatment';label:string;amountKzt:number|null}>};

const formatFee = (value: number|null) => value===null?"Price unavailable":`${new Intl.NumberFormat("en-US").format(value)} KZT`;

/** The receipt shown under "View details" in My appointments. Admins see the same component with sample data. */
export function VisitPriceReceipt({ cost }: { cost: VisitCostData }) {
  const bookedOn = cost.bookedAt ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Almaty" }).format(new Date(cost.bookedAt)) : "";
  const treatments = (cost.lines ?? []).filter((line) => line.kind === "treatment");
  return <>
    {/* A receipt: each charge on its own line, the total, and when the price was fixed. */}
    <div className="pa-receipt">
      <p className="pa-receipt-eyebrow">Visit price</p>
      <dl className="pa-price-list">
        <div><dt>Consultation fee</dt><dd>{formatFee(cost.consultationKzt)}</dd></div>
        {treatments.map((line, index) => <div key={`${line.label}-${index}`}><dt>{line.label}<small>Treatment</small></dt><dd>{formatFee(line.amountKzt)}</dd></div>)}
        <div className="pa-price-total"><dt>Visit total</dt><dd>{formatFee(cost.totalKzt)}</dd></div>
      </dl>
      {bookedOn && <p className="pa-receipt-band"><Icon name="check" size={16} /> <span>Price fixed when you booked on {bookedOn}</span></p>}
    </div>

  </>;
}

