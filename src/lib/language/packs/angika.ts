import { makePack } from "./makePack";

export const angikaPack = makePack("angika", "Angika", "experimental_authored_text_cues", [
  ["pension_delay", "हमर पेंशन तीन महीना स नै आयल", "Initial complaint", "Spelling and regional forms require community review."], ["pension_delay", "पेंशन नै मिलै छै"],
  ["yes", "हाँ"], ["yes", "हँ"], ["no", "नै"], ["no", "नइ"], ["unknown", "हमरा नै पता"], ["uncertain", "शायद"],
  ["payment_stopped", "पेंशन बंद हो गेलै"], ["partial_payment", "पूरा पइसा नै मिललै"],
  ["status_checked", "पेमेंट के स्टेटस देखलियै", "Status-check question"], ["status_not_checked", "स्टेटस नै देखलियै"],
  ["status_unknown", "हमरा नै पता स्टेटस देखलियै कि नै"], ["payment_pending", "भुगतान लंबित देखाइ छै"],
  ["payment_paid", "भुगतान सफल देखाइ छै"], ["payment_failed", "पेमेंट असफल देखाइ छै"],
  ["payment_rejected", "पेमेंट रिजेक्ट हो गेलै"], ["bank_problem", "बैंक डीबीटी में दिक्कत छै"],
  ["life_verification_problem", "जीवन प्रमाण में दिक्कत छै"], ["unresolved_grievance", "शिकायत के समाधान नै भेलै"],
  ["mobile_no", "मोबाइल चलाय नै आबै छै", "Digital capability question"], ["mobile_yes", "हम मोबाइल स कऽ लेबै"],
  ["mobile_unsure", "मोबाइल स कइसे करी, नै बुझै छी"], ["helper_yes", "हमर बेटा मदद कऽ देतै", "Trusted helper question"],
  ["helper_no", "हमरा मदद करै वाला केऊ नै छै"], ["preference_official", "सरकारी मदद चाही"],
  ["preference_declined", "हमरा मदद नै चाही"], ["preference_self", "हम खुद कऽ लेबै"],
  ["portal_consent", "हाँ सरकारी पोर्टल खोलू", "Guided portal consent"], ["portal_refusal", "अखन पोर्टल नै खोलू"],
  ["progress_done", "ई काम पूरा भेलै"], ["correction", "तीन नै, चार महीना भेलै", "Fact correction", "The later duration is a candidate correction and needs confirmation."],
  ["repeat", "फेर स कहू"], ["back", "पाछू वाला सवाल पर जाउ"], ["stop", "बातचीत रोकू"], ["restart", "नया मामला शुरू करू"],
]);
