const paths = {
  external: "M6 18 18 6M7 6h11v11",
  exit: "M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5",
  orders: "m12 2 9 5v10l-9 5-9-5V7l9-5Zm-9 5 9 5 9-5m-9 5v10M7.5 4.5l9 5",
  clock: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 6.5V12l3.5 2",
  card: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm-2 5h20M6 15h4",
  check: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM8 12l3 3 5-6",
  refresh: "M20 10a8.3 8.3 0 0 0-14-4L3 9m0-6v6h6m-5 5a8.3 8.3 0 0 0 14 4l3-3m0 6v-6h-6",
  search: "M17.5 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 5.5 6 6",
  down: "m6 9 6 6 6-6",
  next: "m9 6 6 6-6 6",
  previous: "m15 6-6 6 6 6",
  copy: "M9 9h12v12H9zM15 5V3H3v12h2",
  sort: "M7 3v18M3 7l4-4 4 4M17 3v18m-4-4 4 4 4-4",
};

export function AdminIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8">
      <path d={paths[name]} />
    </svg>
  );
}
