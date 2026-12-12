import { ArrowIcon, StarIcon } from "./icons";

const RESULTS = [
  { name: "Beef Fry", kind: "Restaurant", before: 28, after: 140, from: "3.8", to: "4.8" },
  { name: "Autaak Cafe", kind: "Coffee shop", before: 10, after: 42, from: "4.0", to: "4.5" },
  { name: "Optics Hub", kind: "Optician", before: 0, after: 30, from: null, to: "5.0" },
];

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
