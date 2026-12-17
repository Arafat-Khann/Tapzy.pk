import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { SignalArcs } from "@/components/icons";
import { PurchaseEvent } from "@/components/PurchaseEvent";
import { DELIVERY_TIME, rs } from "@/lib/catalog";
import { confirmation } from "@/lib/confirmation";
import { getOrderByToken, type Receipt } from "@/lib/orders";
import { ADVANCE_PAYMENT, SITE, whatsappLink } from "@/lib/site";
import { OrderOffer } from "./OrderOffer";

export const metadata: Metadata = { title: "Order received", robots: { index: false } };

export default async function OrderReceivedPage() {
  const token = (await cookies()).get("tapzypk_order")?.value;
  let order: Receipt | null = null;
  if (token) {
    try {
      order = await getOrderByToken(token);
    } catch {
      console.error("Order confirmation could not be loaded");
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

  const { headline, payment, showTransfer, checkPayment, showDelivery, toSend } = confirmation(order);
  const contact = whatsappLink(`Assalam o Alaikum ${SITE.name}, my order number is ${order.order_number}.`);

  return (
    <div className="wrap received receipt">
      <div className="receipt__details">
        <SignalArcs className="received__arcs" />
        <h1>{order.order_status === "pending" && `Thank you, ${order.customer_name.split(/\s+/)[0]}. `}{headline}</h1>
        <p className="lead">
          Your order number is <strong>{order.order_number}</strong>.
          {order.order_status === "pending" && ` We’ll contact you on ${order.phone} to confirm it.`}
        </p>

        {order.email && order.order_status === "pending" && <p>Check your inbox for your order confirmation.</p>}
        {order.offer_status && (
          <OrderOffer key={order.order_number} orderNumber={order.order_number} status={order.offer_status} />
        )}
        {showTransfer && (
          <section className="received__box" aria-labelledby="pay-title">
            <h2 id="pay-title">Advance payment of {rs(order.total_amount)}</h2>
            <p>If you haven’t paid yet, send the total to either account below. If you’ve already paid, please don’t pay again.</p>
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

        {(toSend.length > 0 || checkPayment) && (
          <section className="received__box" aria-labelledby="next-title">
            <h2 id="next-title">Next step</h2>
            {checkPayment && <p>We couldn’t verify your payment. Contact us before trying again.</p>}
            {toSend.length > 0 && <p>Send us {new Intl.ListFormat("en-GB").format(toSend)} on WhatsApp if you haven’t already.</p>}
            <a className="button" href={contact} target="_blank" rel="noopener noreferrer">
              Send on WhatsApp
            </a>
          </section>
        )}
      </div>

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
          {order.discount_amount > 0 && (
            <div className="coupon-saving"><dt>Coupon (15% off)</dt><dd>−{rs(order.discount_amount)}</dd></div>
          )}
          <div>
            <dt>Payment</dt>
            <dd>{payment}</dd>
          </div>
          <div className="summary__total">
            <dt>Total</dt>
            <dd>{rs(order.total_amount)}</dd>
          </div>
        </dl>
        {showDelivery && <p>
          Delivering to {order.complete_address}, {order.city}. Delivery takes {DELIVERY_TIME}.
        </p>}
      </section>
      <Link href="/" className="link">
        Back to the shop
      </Link>
      {order.order_status !== "cancelled" && order.payment_status !== "failed" && (
        <PurchaseEvent orderNumber={order.order_number} total={order.total_amount} skus={order.items?.map((item) => item.sku) ?? []} />
      )}
    </div>
  );
}
