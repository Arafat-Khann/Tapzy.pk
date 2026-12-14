import { RESULTS } from "@/lib/results";
import { ArrowIcon, StarIcon } from "./icons";

export function Results() {
  return (
    <section className="results" aria-labelledby="results-title">
      <div className="wrap">
        <h2 id="results-title">Google reviews at three Islamabad businesses, before and after 30 days with the card</h2>
        <ul className="results__list">
          {RESULTS.map((shop) => (
            <li key={shop.name}>
              <p className="results__name">
                <strong>{shop.name}</strong> {shop.kind}
              </p>
              <p className="results__count">
                <span className="results__before">{shop.before}</span>
                <ArrowIcon className="results__to" />
                <span className="sr-only"> to </span>
                <span>{shop.after}</span>
                <small>reviews</small>
              </p>
              <p className="results__rating">
                <StarIcon /> {shop.from ? `${shop.from} to ${shop.to} rating` : `${shop.to} rating, starting from no reviews`}
              </p>
            </li>
          ))}
        </ul>
        <p className="results__note">Your results depend on how many customers you serve and how often you ask.</p>
      </div>
    </section>
  );
}
