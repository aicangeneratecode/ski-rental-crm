import { fixedDiscountFor } from "@/lib/bookings/pricing";
import clauses from "@/lib/agreements/template.json";
import {
  agreementDate,
  rentalCalendarDays,
  type AgreementBooking,
  type AgreementFields,
} from "@/lib/agreements/types";

interface Props {
  booking: AgreementBooking;
  fields: AgreementFields;
}

const money = (value: number) =>
  new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 }).format(value);

export default function AgreementDocument({ booking, fields }: Props) {
  const discountLabel = booking.discountPercent && !booking.discountDays && !fixedDiscountFor(booking)
    ? `${booking.discountPercent}%`
    : booking.discountAmount > 0
      ? `${money(booking.discountAmount)} RSD`
      : "—";
  const rows = Array.from(
    { length: Math.max(15, booking.items.length) },
    (_, index) => booking.items[index] ?? null,
  );

  return (
    <article className="agreement-document" lang="en">
      <section className="agreement-page agreement-cover">
        <h1>Accession Agreement</h1>
        <h2>Agreement No. <span className="agreement-number-line" /></h2>
        <p className="agreement-center">
          on joining the Rental Agreement for Sports Equipment (rental rules) by
          Individual Entrepreneur Grigori Sapozhnikov PR FORTISBP
        </p>
        <div className="agreement-meta">
          <span>City of Belgrade</span>
          <span>{agreementDate(fields.date)}</span>
        </div>
        <div className="agreement-identity">
          <p>The &quot;Lessor,&quot; acting on the basis of the Charter, on one side, and</p>
          <div className="agreement-write"><span>Full name</span></div>
          <div className="agreement-passport">
            <div className="agreement-write"><span>Passport No.</span></div>
            <div className="agreement-write"><span>Date of issue</span></div>
          </div>
          <div className="agreement-write"><span>Issued by</span></div>
        </div>
        <p>
          referred to hereinafter as the{" "}
          &quot;Lessee,&quot; on the other side, collectively referred to as
          the &quot;Parties,&quot; have entered into this agreement on the
          following terms:
        </p>
        {clauses.map((clause) => (
          <p key={clause}>{clause}</p>
        ))}
      </section>
      <section className="agreement-page agreement-appendix">
        <h2>
          Appendix No. 1 to the Accession Agreement to the Rental Agreement for
          Sports Equipment
        </h2>
        <h1>ACT</h1>
        <h2>Acceptance and Transfer of Sports Equipment</h2>
        <p>
          1. The Lessor has provided for use, and the Lessee has accepted the
          following property (hereinafter referred to as the
          &quot;equipment&quot;) at its book value:
        </p>
        <table className="agreement-equipment-table">
          <colgroup>
            <col className="agreement-equipment-name" />
            <col className="agreement-equipment-rate" />
            <col className="agreement-equipment-quantity" />
            <col className="agreement-equipment-discount" />
            <col className="agreement-equipment-discount-value" />
          </colgroup>
          <thead>
            <tr>
              <th>Equipment/Service</th>
              <th>Price per Unit/Day</th>
              <th>Quantity</th>
              <th>Discount:</th>
              <th className="agreement-discount-value">{discountLabel}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item, index) => (
              <tr key={item?.id ?? `empty-${index}`}>
                <td>
                  {item ? (
                    <span className="agreement-equipment-item">
                      <span>{item.name}</span>
                      {item.size?.trim() && !/^(универсальн\w*|universal|one size|os|uni)$/i.test(item.size.trim()) ? (
                        <small>{item.size}</small>
                      ) : null}
                    </span>
                  ) : "\u00a0"}
                </td>
                <td>{item ? money(item.dailyRate) : "\u00a0"}</td>
                <td>{item ? item.quantity ?? 1 : "\u00a0"}</td>
                <td>{"\u00a0"}</td>
                <td>{"\u00a0"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          1. The equipment is provided for the period from{" "}
          <strong>{agreementDate(booking.startDate)}</strong> to{" "}
          <strong>{agreementDate(booking.endDate)}</strong>.
        </p>
        <p>
          2. Equipment is provided for{" "}
          <strong>
            {rentalCalendarDays(booking.startDate, booking.endDate)}
          </strong>{" "}
          days.
        </p>
        <p>
          3. The rental cost of the equipment is:{" "}
          <strong>{money(booking.total)}</strong> dinars.
        </p>
        <p>
          4. The equipment has been thoroughly inspected and accepted by the
          Lessee in terms of quality and quantity.
        </p>
        <p>5. The Parties have no mutual comments or claims.</p>
        <p>
          6. This Act is drawn up in two copies, one for each of the Parties.
        </p>
        <div className="agreement-signatures">
          <p>7. Signatures of the parties:</p>
          <table className="agreement-signature-table">
            <tbody>
              <tr>
                <td>
                  <strong className="agreement-signature-heading">Lessor:</strong>
                  <p>
                    Individual Entrepreneur Grigori Sapozhnikov PR
                    <br />
                    FORTISBP
                    <br />
                    TIN: 114122964
                  </p>
                  <p>
                    Legal Address: Iva Lola Ribara 234, Backa Palanka,
                    <br />
                    Serbia
                  </p>
                  <div className="agreement-signature-line" />
                  <span>(signature)</span>
                  <p className="agreement-seal">Official Seal</p>
                </td>
                <td>
                  <strong className="agreement-signature-heading">Lessee:</strong>
                  <p className="agreement-lessee-name">Full Name:</p>
                  <div className="agreement-lessee-fields">
                    <div />
                    <div />
                    <div />
                    <div />
                  </div>
                  <div className="agreement-signature-line agreement-lessee-signature" />
                  <span>(signature)</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </article>
  );
}
