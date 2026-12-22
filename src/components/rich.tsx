import { Fragment } from "react";

/** Texto con **negritas**. Lo que va entre «comillas» (nombres y botones) también sale en negrita. */
export function Rich({ text, strong = "font-bold text-fg" }: { text: string; strong?: string }) {
  return (
    <>
      {text.split(/(\*\*.+?\*\*|«[^»]+»)/g).map((part, i) =>
        i % 2 ? (
          <strong key={i} className={strong}>
            {part.startsWith("**") ? part.slice(2, -2) : part}
          </strong>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
