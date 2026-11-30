import { makePack } from "./makePack";

export const magahiPack = makePack("magahi", "Magahi", "experimental_authored_text_cues", [
  ["pension_delay", "हमर पेंशन तीन महीना से नय आयल", "Initial complaint", "These are unreviewed cues, not a description of every Magahi variety."], ["pension_delay", "पेंशन नय मिल रहल"],
  ["yes", "हाँ"], ["yes", "हँ"], ["no", "नय"], ["no", "नइ"], ["unknown", "हमरा नय पता"], ["uncertain", "शायद"],
  ["payment_stopped", "पेंशन बंद हो गेल"], ["partial_payment", "पूरा पइसा नय मिलल"],
  ["status_checked", "पेमेंट के स्टेटस देखनी", "Status-check question"], ["status_not_checked", "स्टेटस नय देखनी"],
  ["status_unknown", "हमरा नय पता स्टेटस देखनी कि नय"], ["payment_pending", "भुगतान लंबित दिख रहल"],
  ["payment_paid", "भुगतान सफल दिख रहल"], ["payment_failed", "पेमेंट फेल दिख रहल"],
  ["payment_rejected", "पेमेंट रिजेक्ट हो गेल"], ["bank_problem", "बैंक में डीबीटी के दिक्कत हई"],
  ["life_verification_problem", "जीवन प्रमाण में दिक्कत हई"], ["unresolved_grievance", "शिकायत के हल नय भेल"],
  ["mobile_no", "मोबाइल चलावे नय आवे", "Digital capability question"], ["mobile_yes", "हम मोबाइल से कर लेब"],
  ["mobile_unsure", "मोबाइल से कैसे करी, नय पता"], ["helper_yes", "हमर बेटा मदद कर देतई", "Trusted helper question"],
  ["helper_no", "हमरा मदद करे वाला केऊ नय हई"], ["preference_official", "सरकारी मदद चाही"],
  ["preference_declined", "हमरा मदद नय चाही"], ["preference_self", "हम खुद कर लेब"],
  ["portal_consent", "हाँ सरकारी पोर्टल खोलऽ", "Guided portal consent"], ["portal_refusal", "अभी पोर्टल नय खोलऽ"],
  ["progress_done", "ई काम पूरा हो गेल"], ["correction", "तीन महीना नय, चार महीना", "Fact correction", "The later duration is a candidate correction and needs confirmation."],
  ["repeat", "फेर से बतावऽ"], ["back", "पिछला सवाल पर लौटऽ"], ["stop", "बात रोकऽ"], ["restart", "नया मामला शुरू करऽ"],
]);
