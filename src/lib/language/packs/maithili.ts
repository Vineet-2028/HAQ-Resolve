import { makePack } from "./makePack";

export const maithiliPack = makePack("maithili", "Maithili", "experimental_authored_text_cues", [
  ["pension_delay", "हमर पेंशन तीन मास सँ नहि आएल", "Initial complaint", "Written choices vary; Hindi-register wording is possible."], ["pension_delay", "पेंशन नहि भेटैत अछि"],
  ["yes", "हँ"], ["yes", "अहाँ"], ["no", "नहि"], ["no", "नै"], ["unknown", "हमरा नहि बुझल"], ["uncertain", "संभवतः"],
  ["payment_stopped", "पेंशन बंद भऽ गेल"], ["partial_payment", "पूरा पइसा नहि भेटल"],
  ["status_checked", "पेमेंट स्टेटस देखलहुँ", "Status-check question"], ["status_not_checked", "स्टेटस नहि देखलहुँ"],
  ["status_unknown", "हमरा नहि बुझल अछि स्टेटस देखलहुँ कि नहि"], ["payment_pending", "भुगतान लंबित देखाइत अछि"],
  ["payment_paid", "भुगतान सफल देखाइत अछि"], ["payment_failed", "पेमेंट असफल देखाइत अछि"],
  ["payment_rejected", "पेमेंट अस्वीकृत देखाइत अछि"], ["bank_problem", "बैंक डीबीटी में समस्या अछि"],
  ["life_verification_problem", "जीवन प्रमाण में समस्या अछि"], ["unresolved_grievance", "शिकायतक समाधान नहि भेल"],
  ["mobile_no", "मोबाइल चलाबय नहि अबैत अछि", "Digital capability question"], ["mobile_yes", "हम मोबाइल सँ कऽ सकैत छी"],
  ["mobile_unsure", "मोबाइल पर करबाक बारे में निश्चित नहि छी"], ["helper_yes", "हमर बेटा मदद कऽ सकैत अछि", "Trusted helper question"],
  ["helper_no", "हमरा मदद करय वाला केओ नहि अछि"], ["preference_official", "सरकारी सहायता चाही"],
  ["preference_declined", "हमरा सहायता नहि चाही"], ["preference_self", "हम अपने कऽ लेब"],
  ["portal_consent", "हाँ सरकारी पोर्टल खोलू", "Guided portal consent"], ["portal_refusal", "अखन पोर्टल नहि खोलू"],
  ["progress_done", "ई कदम पूरा भेल"], ["correction", "तीन नहि, चारि मास भेल", "Fact correction", "The later duration is a candidate correction and needs confirmation."],
  ["repeat", "प्रश्न फेर कहू"], ["back", "पाछाँक प्रश्न पर जाउ"], ["stop", "बातचीत रोकू"], ["restart", "नव मामला शुरू करू"],
]);
