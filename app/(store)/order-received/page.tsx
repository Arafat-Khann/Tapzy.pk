import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { SignalArcs } from "@/components/icons";
import { PurchaseEvent } from "@/components/PurchaseEvent";
import { DELIVERY_TIME, rs } from "@/lib/catalog";
import { getOrderByToken, type Order } from "@/lib/orders";
import { ADVANCE_PAYMENT, SITE, whatsappLink } from "@/lib/site";

export const metadata: Metadata = { title: "Order received", robots: { index: false } };

export default async function OrderReceivedPage() {
  const token = (await cookies()).get("tapzypk_order")?.value;
  let order: Order | null = null;
  if (token) {
    try {
      order = await getOrderByToken(token);
    } catch (error) {
      console.error("Order confirmation could not be loaded", error);
    }
  }

  if (!order) {
    return (
      <div className="wrap received">
        <h1>We can&apos;t show your order here</h1>
        <p className="lead">If you just placed an order, message us on WhatsApp with your name and number and we&apos;ll check it for you.</p>
        <a className="button" href={whatsappLink(`Assalam o Alaikum ${SITE.name}, please check my order.`)} target="_blank" rel="noopener noreferrer">
          Message us on WhatsApp
        </a>
      </div>
    );
  }

  const advance = order.payment_method === "bank_transfer";
  const needsSetup = Object.keys(order.setup ?? {}).length === 0;
  const isCustom = order.items?.some((item) => item.sku.startsWith("custom-"));
  const toSend = [isCustom && "your logo and colours", needsSetup && "your business name or profile link", advance && "your payment screenshot"].filter(Boolean);

  return (
    <div className="wrap received">
      <SignalArcs className="received__arcs" />
      <h1>Thank you, {order.customer_name.split(/\s+/)[0]}. We have your order.</h1>
      <p className="lead">
        Your order number is <strong>{order.order_number}</strong>. We&apos;ll contact you on {order.phone} to confirm it.
      </p>

      {advance && (
        <section className="received__box" aria-labelledby="pay-title">
          <h2 id="pay-title">Send {rs(order.total_amount)} to either account</h2>
          <dl>
            {ADVANCE_PAYMENT.map((account) => (
              <div key={account.method}>
                <dt>{account.method}</dt>
                <dd>
                  <strong>{account.number}</strong> {account.holder}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {toSend.length > 0 && (
        <section className="received__box" aria-labelledby="next-title">
          <h2 id="next-title">Next step</h2>
          <p>
            Send us {new Intl.ListFormat("en-GB").format(toSend as string[])} on WhatsApp so we can start on your card.
          </p>
          <a className="button" href={whatsappLink(`Assalam o Alaikum ${SITE.name}, my order number is ${order.order_number}.`)} target="_blank" rel="noopener noreferrer">
            Send on WhatsApp
          </a>
        </section>
      )}

      <section className="received__box" aria-labelledby="order-title">
        <h2 id="order-title">Your order</h2>
        <dl>
          {order.items?.map((item) => (
            <div key={item.sku}>
              <dt>
                {item.qty} × {item.name} ({item.pack})
              </dt>
              <dd>{rs(item.total)}</dd>
            </div>
          ))}
          <div>
            <dt>Delivery</dt>
            <dd>{order.delivery_fee ? rs(order.delivery_fee) : "Free"}</dd>
          </div>
          <div className="summary__total">
            <dt>{advance ? "Total" : "Pay on delivery"}</dt>
            <dd>{rs(order.total_amount)}</dd>
          </div>
        </dl>
        <p>
          Delivering to {order.complete_address}, {order.city}. Delivery takes {DELIVERY_TIME}.
        </p>
      </section>
      <Link href="/" className="link">
        Back to the shop
      </Link>
      <PurchaseEvent orderNumber={order.order_number} total={order.total_amount} skus={order.items?.map((item) => item.sku) ?? []} />
    </div>
  );
}
