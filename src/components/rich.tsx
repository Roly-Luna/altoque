import { Fragment } from "react";

/** Texto con **negritas**: resalta lo importante sin escribir JSX. */
export function Rich({ text, strong = "font-bold text-fg" }: { text: string; strong?: string }) {
  return (
    <>
      {text.split("**").map((part, i) =>
        i % 2 ? (
          <strong key={i} className={strong}>
            {part}
          </strong>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
