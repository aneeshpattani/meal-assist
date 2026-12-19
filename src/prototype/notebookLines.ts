export type NotebookLine = {
  id: string;
  weekday: string;
  raw: string;
  why: string;
};

export const NOTEBOOK_LINES: NotebookLine[] = [
  {
    id: "n01",
    weekday: "Monday",
    raw: "Dosa chutney, rice cheera curry fish fry, chicken soup",
    why: "Classic 3-segment day. Spaces inside lunch, commas between meals.",
  },
  {
    id: "n02",
    weekday: "Wednesday",
    raw: "Putt potato stew, rice sambar carrot beans upperi fish fry, chickpea avocado salad palak kebab",
    why: "Dense lunch: rice + sambar + upperi shorthand + fish fry.",
  },
  {
    id: "n03",
    weekday: "Thursday",
    raw: "Daliya Upma,rice sambar carrot beans upperi fish fry, aloo paratha",
    why: "Missing space after comma — still 3 meals.",
  },
  {
    id: "n04",
    weekday: "Saturday",
    raw: "Order brikoven, rice palak raita carrot aloo upperi koot curry",
    why: "Exception breakfast (`Order brikoven`) plus unmatched `upperi` / `koot curry`.",
  },
  {
    id: "n05",
    weekday: "Sunday",
    raw: "Eggs, chicken salad, fasting",
    why: "Dinner exception: fasting.",
  },
  {
    id: "n06",
    weekday: "Sunday",
    raw: "Eggs, lunch out, fasting",
    why: "Two exceptions: lunch out + fasting.",
  },
  {
    id: "n07",
    weekday: "Wednesday",
    raw: "Upma, rice velleri kaipaka curry beetroot kebab herbed chicken, chappathi cherupayar curry",
    why: "The multi-dish lunch from the brief. `velleri` / `chappathi` are alias tests.",
  },
  {
    id: "n08",
    weekday: "Wednesday",
    raw: "Poha, rice velleri kaipaka curry beetroot kebab herbed chicken, chappathi cherupayar curry",
    why: "Same lunch pattern with Poha breakfast.",
  },
  {
    id: "n09",
    weekday: "Monday",
    raw: "Elanji, rice velleri kootan gobi manchurian upperi, chappathi chicken",
    why: "Shorthand `velleri kootan`, `upperi`, `chappathi`.",
  },
  {
    id: "n10",
    weekday: "Friday",
    raw: "chemmeen curry noolputt, velleri kootaan rice red cheera carrot beans upperi, aaloo gobi roti",
    why: "Malayalam breakfast (`noolputt`) + `upperi` + spelling `aaloo`.",
  },
  {
    id: "n11",
    weekday: "Saturday",
    raw: "Elanji, croissanwich paneer tikka, aloo gobi chappathi",
    why: "Unmatched `chappathi` after a catalog `Aloo Gobi`.",
  },
  {
    id: "n12",
    weekday: "Thursday",
    raw: "Eggs, mutton donne biriyani, methi paratha yogurt",
    why: "`biriyani` spelling vs catalog Biryani.",
  },
  {
    id: "n13",
    weekday: "Sunday",
    raw: "Avocado toast, putt leftover currys, momos",
    why: "Leftover phrasing inside lunch, not a whole-meal exception.",
  },
  {
    id: "n14",
    weekday: "Sunday",
    raw: "Pesto toast pumpkin avocado, rice cucumber mor curry + chicken cutlet, order",
    why: "Bare `order` dinner exception; `+` inside lunch.",
  },
  {
    id: "n15",
    weekday: "Friday",
    raw: "Guac doritos + sweet potato + egg, rice curry kebab upperi, pad thai",
    why: "Plus-delimited breakfast; unmatched `curry kebab upperi`; unknown `pad thai`.",
  },
  {
    id: "n16",
    weekday: "Thursday",
    raw: "Chor curry upperi, kebab",
    why: "Only two segments; `upperi` / `kebab` unmatched shorthands.",
  },
  {
    id: "n17",
    weekday: "Sunday",
    raw: "Chor cheera curry mushroom cabbage varav",
    why: "No commas — a single notebook line for the whole day.",
  },
  {
    id: "n18",
    weekday: "Tuesday",
    raw: "Sweet potato pancakes eggs, velleri kootaan rice red cheera herb chicken, oatmeal",
    why: "`velleri kootaan` + `herb chicken` vs Herbed Chicken.",
  },
  {
    id: "n19",
    weekday: "Monday",
    raw: "Upma, egg fried rice, beetroot kebab hummus",
    why: "Cleaner 3-meal line; hummus sits beside a kebab.",
  },
  {
    id: "n20",
    weekday: "Friday",
    raw: "Daliya upma eggs, summer roll, momos",
    why: "Short day; `Daliya upma` vs catalog Daliya Upma.",
  },
];
