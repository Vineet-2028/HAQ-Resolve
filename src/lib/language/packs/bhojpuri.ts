import { makePack } from "./makePack";

export const bhojpuriPack = makePack("bhojpuri", "Bhojpuri", "experimental_authored_text_cues", [
  ["pension_delay", "हमार पेंशन तीन महीना से नइखे आइल", "Initial complaint", "Spelling and morphology vary by region and speaker."], ["pension_delay", "पेंशन नइखे मिलत"],
  ["yes", "हँ"], ["yes", "हाँ"], ["no", "ना"], ["no", "नइखे"], ["unknown", "हमरा नइखे मालूम"], ["uncertain", "शायद"],
  ["payment_stopped", "पेंशन बंद हो गइल"], ["partial_payment", "पूरा पइसा नइखे मिलल"],
  ["status_checked", "पेमेंट के स्टेटस देखनी", "Status-check question"], ["status_not_checked", "स्टेटस नइखी देखले"],
  ["status_unknown", "हमरा मालूम नइखे स्टेटस देखनी कि ना"], ["payment_pending", "भुगतान बाकी देखावत बा"],
  ["payment_paid", "भुगतान सफल देखावत बा"], ["payment_failed", "पेमेंट फेल देखावत बा"],
  ["payment_rejected", "पेमेंट रिजेक्ट हो गइल"], ["bank_problem", "बैंक में डीबीटी के दिक्कत बा"],
  ["life_verification_problem", "जीवन प्रमाण में दिक्कत बा"], ["unresolved_grievance", "शिकायत के सुनवाई नइखे भइल"],
  ["mobile_no", "मोबाइल चलावे ना आवेला", "Digital capability question"], ["mobile_yes", "हम मोबाइल से कर लेब"],
  ["mobile_unsure", "हमरा मोबाइल पर करे के ठीक से मालूम नइखे"], ["helper_yes", "हमार बेटा मदद कर सकेला", "Trusted helper question"],
  ["helper_no", "हमरा केहू मदद करे वाला नइखे"], ["preference_official", "हम सरकारी मदद चाहतानी"],
  ["preference_declined", "हमरा मदद नइखे चाहीं"], ["preference_self", "हम खुद करब"],
  ["portal_consent", "हाँ सरकारी पोर्टल खोलीं", "Guided portal consent"], ["portal_refusal", "अभी पोर्टल मत खोलीं"],
  ["progress_done", "ई काम पूरा हो गइल"], ["correction", "तीन महीना ना, चार महीना भइल", "Fact correction", "The later duration is a candidate correction and needs confirmation."],
  ["repeat", "फेर से बताईं"], ["back", "पिछला सवाल पर चलीं"], ["stop", "बात रोक दीं"], ["restart", "नया मामला शुरू करीं"],
]);
