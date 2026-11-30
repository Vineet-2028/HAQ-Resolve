import { makePack } from "./makePack";

export const hinglishPack = makePack("hinglish", "Hinglish (Hindi-English code-switching)", "legacy_hindi_hinglish_plus_authored_cues", [
  ["pension_delay", "meri pension teen mahine se nahi aayi", "Initial complaint"], ["pension_delay", "pension nahi mil rahi"],
  ["yes", "haan"], ["yes", "ji haan"], ["no", "nahi"], ["no", "nahin"], ["unknown", "pata nahi"], ["uncertain", "shayad"],
  ["payment_stopped", "pension band ho gayi"], ["partial_payment", "poora payment nahi aaya"],
  ["status_checked", "payment status check kiya", "Status-check question"], ["status_not_checked", "status nahi dekha"],
  ["status_unknown", "pata nahi status check kiya tha ya nahi"], ["payment_pending", "status pending dikha"],
  ["payment_paid", "payment successful dikha"], ["payment_failed", "payment fail dikh raha"],
  ["payment_rejected", "payment reject hua"], ["bank_problem", "bank mein DBT issue hai"],
  ["life_verification_problem", "life certificate mein problem hai"], ["unresolved_grievance", "complaint resolve nahi hua"],
  ["mobile_no", "mobile chalana nahi aata", "Digital capability question"], ["mobile_yes", "main mobile se kar lunga"],
  ["mobile_unsure", "mobile ka sure nahi hoon"], ["helper_yes", "mera beta help kar sakta hai", "Trusted helper question"],
  ["helper_no", "koi helper nahi hai"], ["preference_official", "mujhe official help chahiye"],
  ["preference_declined", "mujhe help nahi chahiye"], ["preference_self", "main khud try karunga"],
  ["portal_consent", "haan portal open karo", "Guided portal consent"], ["portal_refusal", "abhi portal mat kholo"],
  ["progress_done", "step complete ho gaya"], ["correction", "teen nahi chaar mahine", "Fact correction", "The first number is rejected; use the later value only after confirmation."],
  ["repeat", "question repeat kijiye"], ["back", "previous question par wapas"], ["stop", "conversation stop kijiye"], ["restart", "start a new case"],
]);
