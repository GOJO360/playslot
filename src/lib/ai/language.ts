export type Language = "en" | "ur" | "roman";
export function detect(text: string): Language {
  if (/\p{Script=Arabic}/u.test(text)) return "ur";
  return /\b(kal|aaj|aj|parson|mein|main|mai|mujhe|mujhay|chahiye|chaiye|khelna|khelni|baje|bajay|bjy|shaam|sham|subah|raat|kaunsa|kahan|hai|hain|ghanta|ghante|ghantay|rupay|rupees?\s+tak|aik|kareeb|qareeb|se\s+\d+\s+tak|ke liye|karna|karo|dikhao|milay|milega|aur|wala|wali)\b/i.test(text.replace(/main (road|boulevard|canal|market|gate|branch|office|entrance|hall|street)/ig,"")) ? "roman" : "en";
}
export function translator(language: Language) {
  return (en: string, roman: string, ur: string) => language === "ur" ? ur : language === "roman" ? roman : en;
}
export function questionText(language: Language, field: string, english: string) {
  const t = translator(language);
  const prompts: Record<string,string> = {
    sport: t(english,"Kaunsa khel khelna hai?","آپ کون سا کھیل کھیلنا چاہتے ہیں؟"),
    area: t(english,"Kis ilaqay mein dhoondun?","کس علاقے میں تلاش کروں؟"),
    date: t(english,"Kis din khelna hai?","آپ کس دن کھیلنا چاہتے ہیں؟"),
    time: t(english,"Har khilari kab se kab tak free hai? Subah ya shaam bhi batayein.","ہر کھلاڑی کب سے کب تک فارغ ہے؟ صبح یا شام بھی بتائیں۔"),
    duration: t(english,"Kitni dair khelna hai?","آپ کتنی دیر کھیلنا چاہتے ہیں؟"),
    budget: t(english,"Kul budget kitne rupay hai?","کل بجٹ کتنے روپے ہے؟")
  };
  return prompts[field] ?? english;
}
