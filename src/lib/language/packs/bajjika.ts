import { makePack } from "./makePack";

export const bajjikaPack = makePack("bajjika", "Bajjika", "experimental_authored_text_cues", [
  ["pension_delay", "हमर पेंशन तीन महीना से नै अइल", "Initial complaint", "These internally authored cues need Bajjika speaker review."], ["pension_delay", "पेंशन नै मिल रहल"],
  ["yes", "हाँ"], ["yes", "हँ"], ["no", "नै"], ["no", "नय"], ["unknown", "हमरा नै पता"], ["uncertain", "शायद"],
  ["payment_stopped", "पेंशन बंद हो गेल"], ["partial_payment", "पूरा पइसा नै मिलल"],
  ["status_checked", "पेमेंट के स्टेटस देखनी", "Status-check question"], ["status_not_checked", "स्टेटस नै देखनी"],
  ["status_unknown", "हमरा नै पता स्टेटस देखनी कि नै"], ["payment_pending", "भुगतान लंबित देखाइत"],
  ["payment_paid", "भुगतान सफल देखाइत"], ["payment_failed", "पेमेंट फेल देखाइत"],
  ["payment_rejected", "पेमेंट रिजेक्ट हो गेल"], ["bank_problem", "बैंक में डीबीटी के दिक्कत"],
  ["life_verification_problem", "जीवन प्रमाण में दिक्कत"], ["unresolved_grievance", "शिकायत के हल नै भेल"],
  ["mobile_no", "मोबाइल चलावे नै अबैत", "Digital capability question"], ["mobile_yes", "हम मोबाइल से कऽ लेब"],
  ["mobile_unsure", "मोबाइल से कइसे करी, नै बुझाइ"], ["helper_yes", "हमर बेटा मदद कर सकत", "Trusted helper question"],
  ["helper_no", "हमरा मदद करे वाला केओ नै"], ["preference_official", "सरकारी मदद चाही"],
  ["preference_declined", "हमरा मदद नै चाही"], ["preference_self", "हम खुद करब"],
  ["portal_consent", "हाँ सरकारी पोर्टल खोलू", "Guided portal consent"], ["portal_refusal", "अभी पोर्टल नै खोलू"],
  ["progress_done", "ई कदम पूरा भेल"], ["correction", "तीन नै, चार महीना", "Fact correction", "The later duration is a candidate correction and needs confirmation."],
  ["repeat", "फेर से कहू"], ["back", "पिछला सवाल पर लौटू"], ["stop", "बात रोकू"], ["restart", "नया मामला शुरू करू"],
]);
