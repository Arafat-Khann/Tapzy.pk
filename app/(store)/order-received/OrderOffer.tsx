"use client";

import { useActionState } from "react";
import { CheckIcon } from "@/components/icons";
import { requestOffer } from "./actions";

type State = "available" | Awaited<ReturnType<typeof requestOffer>>;

export function OrderOffer({ orderNumber, status }: {
  orderNumber: string;
  status: "available" | "requested";
}) {
  const [state, submit, pending] = useActionState<State, FormData>(requestOffer.bind(null, orderNumber), status);
  return (
    <div className="receipt-offer" aria-live="polite">
      {state === "requested" ? (
        <p className="receipt-offer__saved">
          <CheckIcon /> We’ll email your offer after delivery.
        </p>
      ) : state === "unavailable" ? (
        <p>This offer is no longer available on this receipt.</p>
      ) : (
        <form action={submit}>
          <div>
            <h2>A surprise for your next order</h2>
            <p id="offer-detail">One email after delivery.</p>
          </div>
          <button className="button button--small button--quiet" disabled={pending} aria-describedby="offer-detail">
            {pending ? "Saving…" : "Email me the offer"}
          </button>
          {state === "error" && !pending && (
            <p className="field__error" role="alert">We couldn’t confirm your request. Please try again.</p>
          )}
        </form>
      )}
    </div>
  );
}
