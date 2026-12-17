# Design notes

The interface reuses the token system from [Payments Lab](https://github.com/ericx00/payments-lab): one 4 px spacing scale, a 1.25 type scale in rem, and a palette whose every text pairing meets WCAG 2.2 AA in light and dark mode (the contrast table is in that repository's `docs/design.md`).

- **Touch targets** are at least 44 px, including the example links and the low-risk checkbox.
- **Risk is always a word** (High, Medium, Low) plus a number. Colour only supports it.
- **The form** has a visible label, a hint tied to the input with `aria-describedby`, an error announced with `role="alert"`, and a button that shows a spinner and a busy label together.
- **Results** move focus to their heading so screen-reader and keyboard users land on them, and the summary sits in an `aria-live` region.
- **Tables** use row headers and a hidden caption, and scroll sideways on phones instead of squashing.
- **International names** show the Unicode form a victim would see, with the punycode form underneath.
- **Motion** is limited to the busy spinner, which stops under `prefers-reduced-motion`.
